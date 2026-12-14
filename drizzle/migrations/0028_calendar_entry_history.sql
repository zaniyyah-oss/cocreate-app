ALTER TABLE public.devotional_entries ADD COLUMN IF NOT EXISTS is_starred boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.calendar_entry_days()
RETURNS TABLE(entry_date date,id uuid,template_id uuid,title text,preview text,search_text text,has_where boolean,has_prayer boolean,photo_paths text[],is_starred boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
WITH source AS (
 SELECT e.*, regexp_replace(concat_ws(' ',e.entry_title,e.entry_subtitle,e.where_text,e.reflect_text,e.scripture_reference,e.scripture_text,e.further_reading_text,e.pray_text,e.apply_text,e.todo_text,e.todo_items::text,e.pray_items::text),'<[^>]*>',' ','g') AS full_text,
 regexp_replace(coalesce(nullif(e.where_text,''),e.reflect_text,''),'<[^>]*>',' ','g') AS where_plain,
 ARRAY(SELECT DISTINCT m[1] FROM regexp_matches(concat_ws(' ',e.where_text,e.reflect_text,e.pray_text,e.apply_text,e.scripture_text,e.further_reading_text,e.todo_text),'([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g-[0-9a-f-]{36}\.jpg)','g') m) AS paths
 FROM public.devotional_entries e WHERE e.user_id=auth.uid()
), filled AS (
 SELECT * FROM source WHERE trim(regexp_replace(concat_ws(' ',entry_title,entry_subtitle,where_text,reflect_text,scripture_text,further_reading_text,pray_text,apply_text,todo_text),'<[^>]*>|&nbsp;',' ','g'))<>'' OR cardinality(paths)>0 OR jsonb_array_length(coalesce(todo_items,'[]'::jsonb))>0 OR jsonb_array_length(coalesce(pray_items,'[]'::jsonb))>0
), days AS (
 SELECT s.entry_date,(array_agg(s.id ORDER BY s.created_at,s.id))[1] AS id,(array_agg(s.template_id ORDER BY s.created_at,s.id))[1] AS template_id,
 coalesce((array_agg(nullif(trim(s.entry_title),'' ) ORDER BY s.created_at,s.id) FILTER(WHERE nullif(trim(s.entry_title),'') IS NOT NULL))[1],'Your workspace entry') AS title,
 left(coalesce((array_agg(nullif(trim(s.where_plain),'') ORDER BY s.created_at,s.id) FILTER(WHERE trim(s.where_plain)<>''))[1],(array_agg(s.full_text ORDER BY s.created_at,s.id))[1]),400) AS preview,
 string_agg(s.full_text,' ' ORDER BY s.created_at,s.id) AS search_text,
 bool_or(trim(s.where_plain)<>'' OR cardinality(s.paths)>0) AS has_where,
 bool_or(trim(regexp_replace(coalesce(s.pray_text,''),'<[^>]*>',' ','g'))<>'' OR jsonb_array_length(coalesce(s.pray_items,'[]'::jsonb))>0) AS has_prayer,
 bool_or(s.is_starred) AS is_starred
 FROM filled s GROUP BY s.entry_date
)
SELECT d.entry_date,d.id,d.template_id,d.title,d.preview,d.search_text,d.has_where,d.has_prayer,
 ARRAY(SELECT DISTINCT p FROM filled f CROSS JOIN LATERAL unnest(f.paths) p WHERE f.entry_date=d.entry_date),d.is_starred FROM days d;
$$;
REVOKE ALL ON FUNCTION public.calendar_entry_days() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.calendar_entry_days() TO authenticated;
CREATE OR REPLACE FUNCTION public.calendar_entry_months() RETURNS TABLE(month text,entries bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$ SELECT to_char(entry_date,'YYYY-MM'),count(*) FROM public.calendar_entry_days() GROUP BY 1 ORDER BY 1 DESC $$;
REVOKE ALL ON FUNCTION public.calendar_entry_months() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.calendar_entry_months() TO authenticated;
CREATE INDEX IF NOT EXISTS devotional_entries_calendar_owner_date ON public.devotional_entries(user_id,entry_date DESC,id);
COMMENT ON FUNCTION public.calendar_entry_days() IS 'Owner-scoped Calendar day summaries: written fields, prayer points, tasks or gallery photos count as an entry; multiple rows on a date are one day.';