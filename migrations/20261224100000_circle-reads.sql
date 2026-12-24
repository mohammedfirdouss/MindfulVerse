-- Circles: "I've read this week's verses". A member ticks that they've read
-- the circle's current portion, and everyone in the circle sees only how many
-- have. Like the member count, a person is their install id and nothing else:
-- no account, no name, and no client can read the rows, only the count below.
--
-- One row per install and circle, so a phone counts once. The row means "read
-- the portion the circle is on now": moving the circle to other verses (or
-- another surah) deletes the circle's rows, so the count starts again. Only
-- current members are counted (seen in the last 30 days, the same rule as
-- circle_member_count), so the count never runs past the member count.

CREATE TABLE public.circle_reads (
  install_id UUID NOT NULL,
  circle_code TEXT NOT NULL REFERENCES public.circles(code) ON DELETE CASCADE,
  -- 0 is the weekly portion; 1 to 30 are kept for juz in a khatm circle.
  part SMALLINT NOT NULL DEFAULT 0 CHECK (part BETWEEN 0 AND 30),
  read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (install_id, circle_code, part)
);
CREATE INDEX circle_reads_code ON public.circle_reads (circle_code);
ALTER TABLE public.circle_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.circle_reads FROM anonymous, authenticated, PUBLIC;

-- A new portion starts with no ticks. A rename, or saving the same verses
-- again, keeps them.
CREATE OR REPLACE FUNCTION public.circles_reset_reads()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.surah IS DISTINCT FROM OLD.surah
    OR NEW.verse IS DISTINCT FROM OLD.verse
    OR NEW.verse_end IS DISTINCT FROM OLD.verse_end THEN
    DELETE FROM public.circle_reads WHERE circle_code = NEW.code AND part = 0;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.circles_reset_reads() FROM PUBLIC;

CREATE TRIGGER circles_reset_reads AFTER UPDATE OF surah, verse, verse_end
  ON public.circles
  FOR EACH ROW EXECUTE FUNCTION public.circles_reset_reads();

-- How many members have read the portion the circle is on now, whether this
-- install is one of them, and which portion that is, so an app showing older
-- verses never shows the new count against them. A whole-surah circle has no
-- portion (verse is null) and its count is always 0. No row for a code that
-- isn't a circle.
CREATE OR REPLACE FUNCTION public.circle_read_count(p_code TEXT, p_install_id UUID)
RETURNS TABLE (read_count INT, mine BOOLEAN, surah INT, verse INT, verse_end INT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    count(m.install_id)::INT,
    coalesce(bool_or(m.install_id = p_install_id), false),
    c.surah, c.verse, c.verse_end
  FROM public.circles c
  LEFT JOIN public.circle_reads r ON r.circle_code = c.code AND r.part = 0
  LEFT JOIN public.circle_members m
    ON m.circle_code = r.circle_code
    AND m.install_id = r.install_id
    AND m.last_seen >= current_date - 29
  WHERE c.code = p_code
  GROUP BY c.code, c.surah, c.verse, c.verse_end;
$$;
REVOKE ALL ON FUNCTION public.circle_read_count(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.circle_read_count(TEXT, UUID) TO anonymous, authenticated;

-- Tick (p_read true) or untick this install's read of the circle's current
-- portion. The app sends the portion it is showing; if the owner has moved on
-- since, nothing changes, so a tick never lands on verses the person didn't
-- see. Ticking also says "still here", as circle_touch does, so a tick always
-- counts. Returns the count as circle_read_count does.
CREATE OR REPLACE FUNCTION public.circle_mark_read(
  p_code TEXT,
  p_install_id UUID,
  p_surah INT,
  p_verse INT,
  p_verse_end INT,
  p_read BOOLEAN
)
RETURNS TABLE (read_count INT, mine BOOLEAN, surah INT, verse INT, verse_end INT)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_portion BOOLEAN;
BEGIN
  SELECT true INTO current_portion
  FROM public.circles c
  WHERE c.code = p_code
    AND c.verse IS NOT NULL
    AND c.surah = p_surah
    AND c.verse = p_verse
    AND c.verse_end IS NOT DISTINCT FROM p_verse_end
  FOR SHARE;

  IF current_portion AND p_install_id IS NOT NULL AND p_read IS NOT NULL THEN
    IF p_read THEN
      INSERT INTO public.circle_members (install_id, circle_code, last_seen)
      VALUES (p_install_id, p_code, current_date)
      ON CONFLICT (install_id, circle_code)
      DO UPDATE SET last_seen = EXCLUDED.last_seen;
      INSERT INTO public.circle_reads (install_id, circle_code)
      VALUES (p_install_id, p_code)
      ON CONFLICT (install_id, circle_code, part) DO NOTHING;
    ELSE
      DELETE FROM public.circle_reads r
      WHERE r.circle_code = p_code AND r.install_id = p_install_id AND r.part = 0;
    END IF;
  END IF;

  RETURN QUERY SELECT * FROM public.circle_read_count(p_code, p_install_id);
END;
$$;
REVOKE ALL ON FUNCTION public.circle_mark_read(TEXT, UUID, INT, INT, INT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.circle_mark_read(TEXT, UUID, INT, INT, INT, BOOLEAN) TO anonymous, authenticated;

-- Leaving a circle takes this install's tick with it. Same signature, so
-- CREATE OR REPLACE keeps the existing privileges; restated so the file
-- stands on its own.
CREATE OR REPLACE FUNCTION public.circle_leave(p_code TEXT, p_install_id UUID)
RETURNS VOID
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.circle_reads
  WHERE circle_code = p_code AND install_id = p_install_id;
  DELETE FROM public.circle_members
  WHERE circle_code = p_code AND install_id = p_install_id;
$$;
REVOKE ALL ON FUNCTION public.circle_leave(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.circle_leave(TEXT, UUID) TO anonymous, authenticated;
