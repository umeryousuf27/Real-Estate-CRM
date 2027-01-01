-- App object-store (JSONB), used by src/server/infrastructure/pg-store.ts.
--
-- The application layer already enforces every invariant (Zod validation, agency tenancy, lead visibility,
-- the phone-uniqueness check), so persistence is a plain keyed object store that mirrors the in-memory
-- adapter: one row per domain object, the object itself in `data`. This keeps the adapter small and the
-- app unchanged while the product is on custom (scrypt + cookie) auth.
--
-- The relational tables in 0001–0004 were designed for Supabase Auth + RLS and are NOT used by this adapter.
-- To move to Supabase Auth later, build a relational adapter against those tables and drop these three.

create table if not exists public.app_rows (
  table_name text not null,
  id text not null,
  agency_id text,
  data jsonb not null,
  primary key (table_name, id)
);
create index if not exists app_rows_agency_idx on public.app_rows (table_name, agency_id);
create index if not exists app_rows_email_idx on public.app_rows ((data->>'email')) where table_name = 'users';

-- Undo snapshots (2-minute TTL). Before-images of every row a transaction touched, so the whole change
-- can be restored. A table, not in-memory, so undo works across serverless instances.
create table if not exists public.app_undo (
  undo_id text primary key,
  agency_id text not null,
  expires bigint not null,
  before jsonb not null
);

-- One-time tokens for email sign-in links and password resets.
create table if not exists public.app_tokens (
  token text primary key,
  kind text not null,
  user_id text not null,
  expires bigint not null
);
