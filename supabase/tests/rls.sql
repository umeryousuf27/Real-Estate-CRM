-- RLS checks. Run with `supabase test db` (pgTAP). Self-contained: it builds its own two agencies and rolls back,
-- so it doesn't depend on seed.sql.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

-- Agency A: owner, agents A1 and A2, one lead each for A1 and A2. Agency B: an owner with one lead.
-- User C has signed up but has no agency yet.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a0', 'owner-a@rls.test'),
  ('00000000-0000-0000-0000-0000000000a1', 'agent-a1@rls.test'),
  ('00000000-0000-0000-0000-0000000000a2', 'agent-a2@rls.test'),
  ('00000000-0000-0000-0000-0000000000b0', 'owner-b@rls.test'),
  ('00000000-0000-0000-0000-0000000000c0', 'new-owner-c@rls.test');
insert into public.agencies (id, name, phone) values
  ('0000000a-0000-0000-0000-000000000000', 'Agency A', '923001110000'),
  ('0000000b-0000-0000-0000-000000000000', 'Agency B', '923002220000');
insert into public.profiles (id, agency_id, name, email, role) values
  ('00000000-0000-0000-0000-0000000000a0', '0000000a-0000-0000-0000-000000000000', 'Owner A', 'owner-a@rls.test', 'owner'),
  ('00000000-0000-0000-0000-0000000000a1', '0000000a-0000-0000-0000-000000000000', 'Agent A1', 'agent-a1@rls.test', 'agent'),
  ('00000000-0000-0000-0000-0000000000a2', '0000000a-0000-0000-0000-000000000000', 'Agent A2', 'agent-a2@rls.test', 'agent'),
  ('00000000-0000-0000-0000-0000000000b0', '0000000b-0000-0000-0000-000000000000', 'Owner B', 'owner-b@rls.test', 'owner');
insert into public.projects (id, agency_id, name) values
  ('0000000a-0000-0000-0000-00000000000f', '0000000a-0000-0000-0000-000000000000', 'Project A'),
  ('0000000b-0000-0000-0000-00000000000f', '0000000b-0000-0000-0000-000000000000', 'Project B');
insert into public.leads (id, agency_id, name, phone, project_id, assigned_to) values
  ('0000000a-0000-0000-0000-0000000000a1', '0000000a-0000-0000-0000-000000000000', 'Lead of A1', '923000000001',
   '0000000a-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-0000000000a1'),
  ('0000000a-0000-0000-0000-0000000000a2', '0000000a-0000-0000-0000-000000000000', 'Lead of A2', '923000000002',
   '0000000a-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-0000000000a2'),
  ('0000000b-0000-0000-0000-0000000000b0', '0000000b-0000-0000-0000-000000000000', 'Lead of B', '923000000001',
   '0000000b-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-0000000000b0');
insert into public.follow_ups (agency_id, lead_id, type, note, due_at, created_by) values
  ('0000000a-0000-0000-0000-000000000000', '0000000a-0000-0000-0000-0000000000a2', 'call', 'Call A2''s lead', now(),
   '00000000-0000-0000-0000-0000000000a2');
insert into public.notes (agency_id, lead_id, body, by_user_id) values
  ('0000000a-0000-0000-0000-000000000000', '0000000a-0000-0000-0000-0000000000a2', 'A2''s note',
   '00000000-0000-0000-0000-0000000000a2');

-- Everything below runs as the API's authenticated role, signed in as one user at a time.
set local role authenticated;

-- 1. Another agency's owner reads nothing of agency A.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000000b0", "role": "authenticated"}';
select is(
  (select (select count(*) from public.agencies where id = '0000000a-0000-0000-0000-000000000000')
        + (select count(*) from public.profiles where agency_id = '0000000a-0000-0000-0000-000000000000')
        + (select count(*) from public.projects where agency_id = '0000000a-0000-0000-0000-000000000000')
        + (select count(*) from public.leads where agency_id = '0000000a-0000-0000-0000-000000000000')
        + (select count(*) from public.follow_ups where agency_id = '0000000a-0000-0000-0000-000000000000')
        + (select count(*) from public.notes where agency_id = '0000000a-0000-0000-0000-000000000000')),
  0::bigint, 'another agency''s owner reads no row of agency A');
select is((select count(*) from public.leads), 1::bigint, 'that owner still reads their own lead');
select throws_ok(
  $$insert into public.leads (agency_id, name, phone, project_id, assigned_to) values ('0000000a-0000-0000-0000-000000000000',
    'Planted', '923009999999', '0000000a-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-0000000000b0')$$,
  '42501', null, 'nobody can write a lead into another agency');

-- 2. Agent A1 sees only their own lead and its children.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select is((select count(*) from public.leads where id = '0000000a-0000-0000-0000-0000000000a1'), 1::bigint, 'an agent reads their own lead');
select is((select count(*) from public.leads where id = '0000000a-0000-0000-0000-0000000000a2'), 0::bigint, 'an agent can''t read another agent''s lead');
select is((select count(*) from public.follow_ups) + (select count(*) from public.notes), 0::bigint,
  'an agent can''t read the follow-ups or notes of another agent''s lead');
update public.leads set name = 'Hijacked' where id = '0000000a-0000-0000-0000-0000000000a2';
select throws_ok(
  $$insert into public.leads (agency_id, name, phone, project_id, assigned_to) values ('0000000a-0000-0000-0000-000000000000',
    'Given away', '923008888888', '0000000a-0000-0000-0000-00000000000f', '00000000-0000-0000-0000-0000000000a2')$$,
  '42501', null, 'an agent can''t add a lead for another agent');
select throws_ok(
  $$insert into public.notes (agency_id, lead_id, body, by_user_id) values ('0000000a-0000-0000-0000-000000000000',
    '0000000a-0000-0000-0000-0000000000a2', 'Sneaky', '00000000-0000-0000-0000-0000000000a1')$$,
  '42501', null, 'an agent can''t add a note to another agent''s lead');
select throws_ok(
  $$update public.profiles set role = 'owner' where id = '00000000-0000-0000-0000-0000000000a1'$$,
  '42501', null, 'an agent can''t promote themselves');

-- 3. The owner reads the whole agency.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000000a0", "role": "authenticated"}';
select is((select count(*) from public.leads), 2::bigint, 'the owner reads every lead of the agency');
select is((select count(*) from public.follow_ups) + (select count(*) from public.notes), 2::bigint,
  'the owner reads every follow-up and note of the agency');
select is((select name from public.leads where id = '0000000a-0000-0000-0000-0000000000a2'), 'Lead of A2',
  'the other agent''s update changed nothing');

-- 4. A visited lead shows hot.
update public.leads set visited = true, temperature = 'cold' where id = '0000000a-0000-0000-0000-0000000000a1';
select is((select display_temperature from public.leads where id = '0000000a-0000-0000-0000-0000000000a1'),
  'hot'::public.lead_temperature, 'a visited lead displays hot whatever its temperature');

-- 5. Sign-up creates the agency and its owner together.
set local request.jwt.claims to '{"sub": "00000000-0000-0000-0000-0000000000c0", "role": "authenticated"}';
select lives_ok($$select public.create_agency_with_owner('Agency C', '923003330000')$$, 'a new user can create an agency');
select is((select role from public.profiles where id = '00000000-0000-0000-0000-0000000000c0'), 'owner'::public.user_role,
  'create_agency_with_owner makes the caller the owner of the new agency');

select * from finish();
rollback;
