-- Khatm circles: read the whole Qur'an together in Ramadan, a juz a day for
-- 30 days from a start day the owner picks. A khatm circle has a plan and a
-- start day instead of a surah. Members tick each juz they've read, kept in
-- circle_reads with part 1 to 30 (part 0 stays the weekly portion), and
-- everyone sees only how many have read each juz and how many have finished
-- all 30. As with every circle count, a person is their install id and
-- nothing else, and any count below 2 is sent as 0, so no one is singled out.
-- The day and today's juz are worked out on the device from start_day.

-- ---- The plan ----
ALTER TABLE public.circles
  ADD COLUMN plan TEXT CHECK (plan = 'khatm30'),
  ADD COLUMN start_day DATE
    CHECK (start_day BETWEEN DATE '2024-01-01' AND DATE '2100-12-31');
ALTER TABLE public.circles ALTER COLUMN surah DROP NOT NULL;
-- A surah circle has a surah and no start day; a khatm circle has a start day
-- and no surah or verses. Every circle made before this is a surah circle.
ALTER TABLE public.circles
  ADD CONSTRAINT circles_plan_shape CHECK (
    (plan IS NULL AND surah IS NOT NULL AND start_day IS NULL)
    OR (
      plan = 'khatm30'
      AND surah IS NULL
      AND verse IS NULL
      AND verse_end IS NULL
      AND start_day IS NOT NULL
    )
  );

-- A circle stays the kind it was made as, so juz ticks never sit under a
-- surah circle, or a week's ticks under a khatm one.
CREATE OR REPLACE FUNCTION public.circles_lock_plan()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.plan IS DISTINCT FROM OLD.plan THEN
    RAISE EXCEPTION 'circle plan cannot change' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.circles_lock_plan() FROM PUBLIC;

CREATE TRIGGER circles_lock_plan BEFORE UPDATE OF plan ON public.circles
  FOR EACH ROW EXECUTE FUNCTION public.circles_lock_plan();

-- A khatm circle reads no surah, so it has no surah history.
CREATE OR REPLACE FUNCTION public.circles_track_surah()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.surah IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.circle_surah_history (circle_code, surah, started_at)
    VALUES (NEW.code, NEW.surah, clock_timestamp());
  ELSIF NEW.surah IS DISTINCT FROM OLD.surah THEN
    UPDATE public.circle_surah_history
      SET ended_at = clock_timestamp()
      WHERE circle_code = NEW.code AND ended_at IS NULL;
    INSERT INTO public.circle_surah_history (circle_code, surah, started_at)
    VALUES (NEW.code, NEW.surah, clock_timestamp());
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.circles_track_surah() FROM PUBLIC;

-- get_circle gains plan and start_day. The return type changes, so drop and
-- recreate; older apps ignore the extra columns.
DROP FUNCTION IF EXISTS public.get_circle(TEXT);
CREATE FUNCTION public.get_circle(p_code TEXT)
RETURNS TABLE (
  code TEXT,
  name TEXT,
  surah INT,
  verse INT,
  verse_end INT,
  plan TEXT,
  start_day DATE,
  updated_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.code, c.name, c.surah, c.verse, c.verse_end, c.plan, c.start_day,
    c.updated_at
  FROM public.circles c
  WHERE c.code = p_code
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_circle(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_circle(TEXT) TO anonymous, authenticated;

-- ---- Juz counts ----
-- For each juz, how many current members (seen in the last 30 days, as
-- circle_member_count counts them) have read it, with any count below 2 sent
-- as 0; which juz this install has ticked; and how many current members have
-- ticked all 30, also 0 below 2. One row for a khatm circle, none for any
-- other code.
CREATE OR REPLACE FUNCTION public.circle_juz_counts(p_code TEXT, p_install_id UUID)
RETURNS TABLE (counts INT[], mine BOOLEAN[], finished INT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH circle AS (
    SELECT c.code
    FROM public.circles c
    WHERE c.code = p_code AND c.plan = 'khatm30'
  ),
  counted AS (
    SELECT r.install_id, r.part
    FROM public.circle_reads r
    JOIN public.circle_members m
      ON m.circle_code = r.circle_code
      AND m.install_id = r.install_id
      AND m.last_seen >= current_date - 29
    WHERE r.circle_code = p_code AND r.part BETWEEN 1 AND 30
  ),
  per_juz AS (
    SELECT j.n, count(k.install_id)::INT AS read_count
    FROM generate_series(1, 30) AS j(n)
    LEFT JOIN counted k ON k.part = j.n
    GROUP BY j.n
  ),
  own AS (
    SELECT r.part
    FROM public.circle_reads r
    WHERE r.circle_code = p_code
      AND r.install_id = p_install_id
      AND r.part BETWEEN 1 AND 30
  ),
  whole AS (
    SELECT count(*)::INT AS n
    FROM (
      SELECT k.install_id
      FROM counted k
      GROUP BY k.install_id
      HAVING count(DISTINCT k.part) = 30
    ) all_thirty
  )
  SELECT
    array_agg(CASE WHEN p.read_count >= 2 THEN p.read_count ELSE 0 END ORDER BY p.n),
    array_agg(p.n IN (SELECT o.part FROM own o) ORDER BY p.n),
    (SELECT CASE WHEN w.n >= 2 THEN w.n ELSE 0 END FROM whole w)
  FROM circle, per_juz p
  GROUP BY circle.code;
$$;
REVOKE ALL ON FUNCTION public.circle_juz_counts(TEXT, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.circle_juz_counts(TEXT, UUID) TO anonymous, authenticated;

-- Tick (p_read true) or untick this install's read of one juz. Acts only on a
-- khatm circle, for juz 1 to 30, with a tick or untick given; anything else
-- changes nothing. Every juz is open at any time, so a missed day waits.
-- Says "still here" as circle_touch does, so the tick counts. Returns the
-- counts as circle_juz_counts does.
CREATE OR REPLACE FUNCTION public.circle_mark_juz(
  p_code TEXT,
  p_install_id UUID,
  p_juz INT,
  p_read BOOLEAN
)
RETURNS TABLE (counts INT[], mine BOOLEAN[], finished INT)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  khatm BOOLEAN;
BEGIN
  SELECT true INTO khatm
  FROM public.circles c
  WHERE c.code = p_code AND c.plan = 'khatm30'
  FOR SHARE;

  IF khatm
    AND p_install_id IS NOT NULL
    AND p_read IS NOT NULL
    AND p_juz BETWEEN 1 AND 30 THEN
    INSERT INTO public.circle_members (install_id, circle_code, last_seen)
    VALUES (p_install_id, p_code, current_date)
    ON CONFLICT (install_id, circle_code)
    DO UPDATE SET last_seen = EXCLUDED.last_seen;
    IF p_read THEN
      INSERT INTO public.circle_reads (install_id, circle_code, part)
      VALUES (p_install_id, p_code, p_juz::SMALLINT)
      ON CONFLICT (install_id, circle_code, part) DO NOTHING;
    ELSE
      DELETE FROM public.circle_reads r
      WHERE r.circle_code = p_code
        AND r.install_id = p_install_id
        AND r.part = p_juz;
    END IF;
  END IF;

  RETURN QUERY SELECT * FROM public.circle_juz_counts(p_code, p_install_id);
END;
$$;
REVOKE ALL ON FUNCTION public.circle_mark_juz(TEXT, UUID, INT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.circle_mark_juz(TEXT, UUID, INT, BOOLEAN) TO anonymous, authenticated;
