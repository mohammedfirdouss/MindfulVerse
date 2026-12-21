-- The launch test counts testers, who have accounts, but most active_days rows
-- are one-off visitors. Record whether the app was signed in when it sent the
-- row. The server sets it from the request's role, so the apps send nothing
-- new, older versions are counted too, and a client can't choose the value.
-- It is a yes or no, never who. Rows from before this stay NULL (unknown),
-- and rows written by the owner (a backup restore) keep what they carry.

ALTER TABLE public.active_days ADD COLUMN IF NOT EXISTS signed_in BOOLEAN;

CREATE OR REPLACE FUNCTION public.active_days_signed_in()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('anonymous', 'authenticated') THEN
    NEW.signed_in := current_user = 'authenticated';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.active_days_signed_in()
  FROM PUBLIC, anonymous, authenticated;

DROP TRIGGER IF EXISTS active_days_signed_in ON public.active_days;
CREATE TRIGGER active_days_signed_in
  BEFORE INSERT ON public.active_days
  FOR EACH ROW EXECUTE FUNCTION public.active_days_signed_in();
