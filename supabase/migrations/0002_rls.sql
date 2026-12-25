-- Row-level security. Same rules as src/server/application/access.ts:
--   * a user only touches rows of the agency in their profile;
--   * owners and managers see the whole agency;
--   * agents see and change only leads assigned to them, plus those leads' follow-ups, meetings, notes and activity.
-- The app scopes every query too; this is the second wall.
--
-- "Visit done means hot" is the generated column leads.display_temperature (0001), so every reader agrees.

-- Helpers read the caller's profile. security definer so they skip profiles' own RLS (no recursion).
-- Named current_user_role, not current_role: CURRENT_ROLE is a reserved SQL keyword.
create function private.current_agency_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select agency_id from public.profiles where id = auth.uid()
$$;

create function private.current_user_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid()
$$;

revoke all on function private.current_agency_id(), private.current_user_role(), private.set_updated_at() from public;
grant usage on schema private to authenticated;
grant execute on function private.current_agency_id(), private.current_user_role() to authenticated;

-- Explicit grants, so the result doesn't depend on the project's default privileges.
-- anon gets nothing; authenticated gets plain DML (no truncate, which RLS wouldn't cover).
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
-- Users may edit their own name and phone only. Role, agency and new members change through
-- service-role code (invites, Settings) or create_agency_with_owner.
revoke update on public.profiles from authenticated;
grant update (name, phone) on public.profiles to authenticated;

alter table public.agencies enable row level security;
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.leads enable row level security;
alter table public.follow_ups enable row level security;
alter table public.meetings enable row level security;
alter table public.activities enable row level security;
alter table public.notes enable row level security;

-- (select fn()) makes Postgres evaluate the helper once per statement, not once per row.

create policy "members read their agency" on public.agencies for select to authenticated
  using (id = (select private.current_agency_id()));
create policy "owners update their agency" on public.agencies for update to authenticated
  using (id = (select private.current_agency_id()) and (select private.current_user_role()) = 'owner')
  with check (id = (select private.current_agency_id()));

create policy "members read their team" on public.profiles for select to authenticated
  using (agency_id = (select private.current_agency_id()));
create policy "users update their own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "members read projects" on public.projects for select to authenticated
  using (agency_id = (select private.current_agency_id()));
create policy "owners and managers manage projects" on public.projects for all to authenticated
  using (agency_id = (select private.current_agency_id()) and (select private.current_user_role()) in ('owner', 'manager'))
  with check (agency_id = (select private.current_agency_id()) and (select private.current_user_role()) in ('owner', 'manager'));

-- Leads: the with check also stops an agent from assigning a lead to someone else.
create policy "read visible leads" on public.leads for select to authenticated
  using (agency_id = (select private.current_agency_id())
         and ((select private.current_user_role()) <> 'agent' or assigned_to = (select auth.uid())));
create policy "add leads" on public.leads for insert to authenticated
  with check (agency_id = (select private.current_agency_id())
              and ((select private.current_user_role()) <> 'agent' or assigned_to = (select auth.uid())));
create policy "change visible leads" on public.leads for update to authenticated
  using (agency_id = (select private.current_agency_id())
         and ((select private.current_user_role()) <> 'agent' or assigned_to = (select auth.uid())))
  with check (agency_id = (select private.current_agency_id())
              and ((select private.current_user_role()) <> 'agent' or assigned_to = (select auth.uid())));
create policy "owners and managers delete leads" on public.leads for delete to authenticated
  using (agency_id = (select private.current_agency_id()) and (select private.current_user_role()) <> 'agent');

-- Child rows follow their lead: "lead_id in (select id from leads)" runs under the leads policies above.
-- follow_ups allow delete because cancelMeeting removes the paired follow-up. Meetings are cancelled,
-- never deleted; activities and notes are append-only. Undoing an insert goes through the undo function
-- the adapter adds (README), not through these policies.
create policy "follow-ups of visible leads" on public.follow_ups for all to authenticated
  using (agency_id = (select private.current_agency_id()) and lead_id in (select id from public.leads))
  with check (agency_id = (select private.current_agency_id()) and lead_id in (select id from public.leads));

create policy "read meetings of visible leads" on public.meetings for select to authenticated
  using (agency_id = (select private.current_agency_id()) and lead_id in (select id from public.leads));
create policy "book meetings for visible leads" on public.meetings for insert to authenticated
  with check (agency_id = (select private.current_agency_id()) and lead_id in (select id from public.leads));
create policy "change meetings of visible leads" on public.meetings for update to authenticated
  using (agency_id = (select private.current_agency_id()) and lead_id in (select id from public.leads))
  with check (agency_id = (select private.current_agency_id()) and lead_id in (select id from public.leads));

create policy "read activity of visible leads" on public.activities for select to authenticated
  using (agency_id = (select private.current_agency_id()) and lead_id in (select id from public.leads));
create policy "log activity on visible leads" on public.activities for insert to authenticated
  with check (agency_id = (select private.current_agency_id()) and lead_id in (select id from public.leads));

create policy "read notes of visible leads" on public.notes for select to authenticated
  using (agency_id = (select private.current_agency_id()) and lead_id in (select id from public.leads));
create policy "add notes to visible leads" on public.notes for insert to authenticated
  with check (agency_id = (select private.current_agency_id()) and lead_id in (select id from public.leads));
