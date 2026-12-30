ALTER TABLE public.workspace_items_grey_backup_20261230 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.workspace_items_grey_backup_20261230 FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.workspace_items_grey_backup_20261230 TO service_role;
COMMENT ON TABLE public.workspace_items_grey_backup_20261230 IS 'Restore copy from the 2026-12-30 grey text recolor. Private: no app access.';