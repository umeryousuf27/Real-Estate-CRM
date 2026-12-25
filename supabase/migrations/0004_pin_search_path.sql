-- Pin the trigger function's search_path (Supabase advisor lint 0011). now() lives in pg_catalog, which is always searched.
alter function private.set_updated_at() set search_path = '';
