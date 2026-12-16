ALTER POLICY "Owners read their saved prayers" ON public.saved_prayers USING ((select auth.uid()) = user_id);
ALTER POLICY "Owners add their saved prayers" ON public.saved_prayers WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Owners edit their saved prayers" ON public.saved_prayers USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Owners remove their saved prayers" ON public.saved_prayers USING ((select auth.uid()) = user_id);