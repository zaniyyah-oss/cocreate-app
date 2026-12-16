ALTER TABLE public.saved_prayers ADD COLUMN categories text[] NOT NULL DEFAULT '{}'::text[];
CREATE INDEX saved_prayers_categories_idx ON public.saved_prayers USING gin(categories);
COMMENT ON COLUMN public.saved_prayers.categories IS 'Personal topic labels for filtering saved prayers; independent of day prayer wording.';