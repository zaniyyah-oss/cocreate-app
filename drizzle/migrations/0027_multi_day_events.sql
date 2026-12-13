ALTER TABLE public.user_events ADD COLUMN end_date date;
ALTER TABLE public.user_events ADD CONSTRAINT user_events_end_date_valid CHECK (end_date IS NULL OR end_date >= event_date);
CREATE INDEX user_events_user_end_date_idx ON public.user_events (user_id, end_date);
COMMENT ON COLUMN public.user_events.end_date IS 'Inclusive final day of an event; null means the start day only.';