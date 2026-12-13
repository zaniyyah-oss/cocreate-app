CREATE POLICY "Users read own note photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'note-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users upload own note photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'note-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users delete own note photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'note-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE OR REPLACE FUNCTION public.note_photo_paths_in_use(_paths text[])
RETURNS text[]
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT coalesce(array_agg(p), '{}'::text[])
  FROM unnest(_paths) AS p
  WHERE length(p) >= 40 AND (
    EXISTS (SELECT 1 FROM public.workspace_items t WHERE t.user_id = (select auth.uid()) AND to_jsonb(t)::text LIKE '%' || p || '%')
    OR EXISTS (SELECT 1 FROM public.devotional_entries t WHERE t.user_id = (select auth.uid()) AND to_jsonb(t)::text LIKE '%' || p || '%')
    OR EXISTS (SELECT 1 FROM public.word_studies t WHERE t.user_id = (select auth.uid()) AND to_jsonb(t)::text LIKE '%' || p || '%')
  );
$$;
REVOKE EXECUTE ON FUNCTION public.note_photo_paths_in_use(text[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.note_photo_paths_in_use(text[]) TO authenticated, service_role;