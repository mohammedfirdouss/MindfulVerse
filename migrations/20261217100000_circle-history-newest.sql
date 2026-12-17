-- circle_history returned a circle's first 50 surahs, so a longer history lost
-- its newest ones. Keep the newest 50, still oldest first as the apps expect.
CREATE OR REPLACE FUNCTION public.circle_history(p_code TEXT)
RETURNS TABLE (surah INT, started_at TIMESTAMPTZ, ended_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT newest.surah, newest.started_at, newest.ended_at
  FROM (
    SELECT h.surah, h.started_at, h.ended_at
    FROM public.circle_surah_history h
    WHERE h.circle_code = p_code
    ORDER BY h.started_at DESC
    LIMIT 50
  ) newest
  ORDER BY newest.started_at;
$$;
-- CREATE OR REPLACE keeps the existing privileges; restated so the file
-- stands on its own.
REVOKE ALL ON FUNCTION public.circle_history(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.circle_history(TEXT) TO anonymous, authenticated;
