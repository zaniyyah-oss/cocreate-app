CREATE TABLE public.saved_prayers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 500),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 20000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX saved_prayers_user_created_idx ON public.saved_prayers (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_prayers TO authenticated;
GRANT ALL ON public.saved_prayers TO service_role;
ALTER TABLE public.saved_prayers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read their saved prayers" ON public.saved_prayers FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Owners add their saved prayers" ON public.saved_prayers FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owners edit their saved prayers" ON public.saved_prayers FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owners remove their saved prayers" ON public.saved_prayers FOR DELETE TO authenticated USING (auth.uid() = user_id);