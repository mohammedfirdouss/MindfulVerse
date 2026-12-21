-- The Khatm plan (a juz a day for 30 days) syncs with the rest of progress.
-- Older app versions only write their own columns, so they leave this alone.
ALTER TABLE public.progress ADD COLUMN IF NOT EXISTS khatm JSONB;
