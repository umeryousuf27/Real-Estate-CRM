-- Pruvia CRM schema. Mirrors src/server/domain/types.ts in snake_case (mapping in supabase/README.md).
--
-- Tenancy: every table except agencies has agency_id. References between tenant rows use composite
-- foreign keys (agency_id, x_id), so a row can only point at rows of its own agency, whatever the writer does.

create schema if not exists private; -- helpers and trigger functions; not exposed through the Data API

-- Value lists, in the same order as the TypeScript arrays. The first four are the active pipeline in order;
-- closed_won / closed_lost are the two terminal outcomes (a lead is in one, never both).
create type public.lead_stage as enum ('new', 'contacted', 'interested', 'visit_scheduled', 'closed_won', 'closed_lost');
create type public.lead_temperature as enum ('hot', 'warm', 'cold');
create type public.lead_source as enum ('meta_ad', 'whatsapp', 'referral', 'walk_in');
create type public.user_role as enum ('owner', 'manager', 'agent');
create type public.property_type as enum ('plot', 'house', 'apartment', 'commercial');
create type public.size_unit as enum ('sq_yd', 'marla');
create type public.lead_purpose as enum ('living', 'investment');
create type public.follow_up_type as enum ('call', 'whatsapp', 'visit', 'meeting');
create type public.follow_up_outcome as enum ('interested_call_back', 'no_answer', 'visit_booked');
create type public.meeting_type as enum ('visit', 'meeting');
create type public.meeting_place as enum ('office', 'site');
create type public.activity_kind as enum (
  'created', 'stage', 'visit_done', 'follow_up_done', 'follow_up_booked', 'meeting_booked',
  'meeting_done', 'meeting_cancelled', 'temperature', 'note', 'updated'
);

create table public.agencies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  phone text not null check (phone ~ '^92[0-9]{10}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Domain User. One profile per Supabase Auth user: the password lives in auth.users only,
-- and email is copied here for display (auth.users stays the source of truth).
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  agency_id uuid not null references public.agencies (id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  email text not null,
  phone text check (phone ~ '^92[0-9]{10}$'),
  role public.user_role not null default 'agent',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  parent_id uuid, -- sub-project of another project in the same agency
  name text not null check (btrim(name) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, id),
  foreign key (agency_id, parent_id) references public.projects (agency_id, id),
  check (parent_id <> id)
);

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  phone text not null check (phone ~ '^92[0-9]{10}$'),
  email text,
  project_id uuid not null,
  stage public.lead_stage not null default 'new',
  temperature public.lead_temperature not null default 'warm',
  visited boolean not null default false,
  -- domain displayTemperature: a done site visit makes the lead hot, whatever temperature was set.
  display_temperature public.lead_temperature
    generated always as (case when visited then 'hot'::public.lead_temperature else temperature end) stored,
  source public.lead_source not null default 'meta_ad',
  assigned_to uuid not null,
  property_type public.property_type,
  size_value numeric check (size_value > 0),
  size_unit public.size_unit,
  purpose public.lead_purpose,
  budget_min_lakh numeric check (budget_min_lakh >= 0),
  budget_max_lakh numeric check (budget_max_lakh >= 0),
  other_requirements text,
  -- stage -> when it was first reached, e.g. {"new": "2026-12-20T10:00:00+05:00", "contacted": ...}.
  -- A column, not a history table: the domain keeps it as current state (moving back clears the stages
  -- ahead), the undo snapshot is just the row, and the activities table already logs every move.
  stage_reached_at jsonb not null default jsonb_build_object('new', now()),
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, id),
  unique (agency_id, phone), -- the duplicate check
  foreign key (agency_id, project_id) references public.projects (agency_id, id),
  foreign key (agency_id, assigned_to) references public.profiles (agency_id, id),
  check (budget_max_lakh >= budget_min_lakh),
  check ((size_value is null) = (size_unit is null)),
  constraint leads_stage_reached_at_check check (
    jsonb_typeof(stage_reached_at) = 'object'
    and stage_reached_at - array['new', 'contacted', 'interested', 'visit_scheduled', 'closed_won', 'closed_lost'] = '{}'::jsonb
    and stage_reached_at ? stage::text
  )
);

create table public.follow_ups (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  lead_id uuid not null,
  type public.follow_up_type not null,
  note text not null,
  due_at timestamptz not null,
  done_at timestamptz,
  outcome public.follow_up_outcome,
  done_note text,
  meeting_id uuid unique, -- the paired calendar meeting (visits and office meetings)
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, id, meeting_id), -- target of meetings_follow_up_pair_fkey
  foreign key (agency_id, lead_id) references public.leads (agency_id, id) on delete cascade,
  foreign key (agency_id, created_by) references public.profiles (agency_id, id),
  check (outcome is null or done_at is not null),
  check (meeting_id is null or type in ('visit', 'meeting'))
);

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  lead_id uuid not null,
  type public.meeting_type not null,
  place public.meeting_place not null,
  project_id uuid not null,
  starts_at timestamptz not null,
  duration_min integer not null check (duration_min > 0),
  done_at timestamptz,
  cancelled_at timestamptz,
  follow_up_id uuid unique, -- the follow-up that shows this meeting on the Follow-ups page
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (agency_id, id, follow_up_id), -- target of follow_ups_meeting_pair_fkey
  foreign key (agency_id, lead_id) references public.leads (agency_id, id) on delete cascade,
  foreign key (agency_id, project_id) references public.projects (agency_id, id),
  foreign key (agency_id, created_by) references public.profiles (agency_id, id),
  check (type <> 'visit' or place = 'site') -- a site visit is always at the project site
);

-- The pair: follow_ups.meeting_id = m.id requires m.follow_up_id = that follow-up, and the other way round.
-- Deferred, so both rows are written in one transaction in either order. Deleting one side clears the other's
-- pointer (cancelMeeting deletes the follow-up and keeps the cancelled meeting).
alter table public.follow_ups add constraint follow_ups_meeting_pair_fkey
  foreign key (agency_id, meeting_id, id) references public.meetings (agency_id, id, follow_up_id)
  on delete set null (meeting_id) deferrable initially deferred;
alter table public.meetings add constraint meetings_follow_up_pair_fkey
  foreign key (agency_id, follow_up_id, id) references public.follow_ups (agency_id, id, meeting_id)
  on delete set null (follow_up_id) deferrable initially deferred;

-- The app writes every activity itself, inside the same transaction as the change (see 0003).
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  lead_id uuid not null,
  kind public.activity_kind not null,
  text text not null,
  sub text,
  by_user_id uuid not null,
  created_at timestamptz not null default now(), -- domain Activity.at
  updated_at timestamptz not null default now(),
  foreign key (agency_id, lead_id) references public.leads (agency_id, id) on delete cascade,
  foreign key (agency_id, by_user_id) references public.profiles (agency_id, id)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references public.agencies (id) on delete cascade,
  lead_id uuid not null,
  body text not null check (btrim(body) <> ''),
  by_user_id uuid not null,
  created_at timestamptz not null default now(), -- domain Note.at
  updated_at timestamptz not null default now(),
  foreign key (agency_id, lead_id) references public.leads (agency_id, id) on delete cascade,
  foreign key (agency_id, by_user_id) references public.profiles (agency_id, id)
);

-- Indexes for the screens. Lookups by (agency_id, id) and (agency_id, phone) use the unique constraints.
create index leads_agency_stage_idx on public.leads (agency_id, stage);
create index leads_agency_assigned_idx on public.leads (agency_id, assigned_to, stage); -- agents' views and RLS
create index leads_agency_recent_idx on public.leads (agency_id, last_activity_at desc); -- default sort
create index follow_ups_open_due_idx on public.follow_ups (agency_id, due_at) where done_at is null;
create index follow_ups_lead_idx on public.follow_ups (lead_id);
create index meetings_agency_starts_idx on public.meetings (agency_id, starts_at) where cancelled_at is null;
create index meetings_lead_idx on public.meetings (lead_id);
create index activities_lead_idx on public.activities (lead_id, created_at desc);
create index activities_agency_recent_idx on public.activities (agency_id, created_at desc); -- dashboard
create index notes_lead_idx on public.notes (lead_id, created_at desc);

create function private.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end
$$;

create trigger set_updated_at before update on public.agencies for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.profiles for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.projects for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.leads for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.follow_ups for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.meetings for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.activities for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.notes for each row execute function private.set_updated_at();
