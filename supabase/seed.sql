-- Demo data: the same agency, projects, team, 24 leads, follow-ups, meetings and note as
-- src/server/infrastructure/seed.ts. Times are relative to now(), on Asia/Karachi days, like seed.ts.
-- Test values only: no real people or phone numbers.
--
-- Ids are deterministic: pg_temp.uid(prefix, n) = '<prefix>0000000-0000-4000-8000-<n padded to 12>'.
--   a  agency-pruvia                    -> a0000000-0000-4000-8000-000000000001
--   b  user-owner, -kamran, -zainab, -usman, -mehwish -> b...000000000001 .. 05 (in that order)
--   c  proj-cc3, proj-apv, proj-aaa     -> c...000000000001 .. 03
--   d  lead-N                           -> d...0000000000NN (N = 1..24, the same number)
--   e  follow-ups, in seed.ts creation order -> e...01 .. 15
--   f  meetings, in seed.ts creation order   -> f...01 .. 09
--   1  the note                         -> 10000000-0000-4000-8000-000000000001
-- Activities get random ids (nothing refers to them).
--
-- Auth users: profiles.id references auth.users, so this file adds bare auth.users rows for the five demo
-- emails, with NO password. Set passwords afterwards; see supabase/README.md ("Demo users").

begin; -- one transaction: the paired follow-up/meeting foreign keys are checked at commit

create function pg_temp.uid(prefix text, n int) returns uuid
language sql immutable as $$ select (prefix || '0000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid $$;

-- seed.ts at(days, "hh:mm"): hh:mm Pakistan time on the day `days` from today (Pakistan has no DST).
create function pg_temp.at(days int, hhmm text) returns timestamptz
language sql stable as $$ select (((now() at time zone 'Asia/Karachi')::date + days) + hhmm::time) at time zone 'Asia/Karachi' $$;

insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
                        created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', pg_temp.uid('b', n), 'authenticated', 'authenticated', email, now(),
       '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', ''
from (values (1, 'owner@pruvia.test'), (2, 'kamran@pruvia.test'), (3, 'zainab@pruvia.test'),
             (4, 'usman@pruvia.test'), (5, 'mehwish@pruvia.test')) u(n, email)
on conflict (id) do nothing;

insert into public.agencies (id, name, phone, created_at)
values (pg_temp.uid('a', 1), 'Pruvia Properties', '923005550100', pg_temp.at(-30, '09:00'));

insert into public.profiles (id, agency_id, name, email, role)
select pg_temp.uid('b', n), pg_temp.uid('a', 1), name, email, role::public.user_role
from (values (1, 'Pruvia Owner', 'owner@pruvia.test', 'owner'),
             (2, 'Kamran', 'kamran@pruvia.test', 'agent'),
             (3, 'Zainab', 'zainab@pruvia.test', 'agent'),
             (4, 'Usman', 'usman@pruvia.test', 'agent'),
             (5, 'Mehwish', 'mehwish@pruvia.test', 'agent')) p(n, name, email, role);

insert into public.projects (id, agency_id, name)
values (pg_temp.uid('c', 1), pg_temp.uid('a', 1), 'Chapal Courtyard 3'),
       (pg_temp.uid('c', 2), pg_temp.uid('a', 1), 'Arabian Park View'),
       (pg_temp.uid('c', 3), pg_temp.uid('a', 1), 'Double A Avenue');

-- Columns as in seed.ts LEADS: number, name, phone, project (c/a/d), stage index (0 new … 3 visit_scheduled,
-- 4 closed_won, 5 closed_lost), temperature, visited, source, agent, minutes since last activity. Type, size,
-- purpose and budget follow seed.ts's num % 4, num % 5 and num % 3 rules; stages reached are stamped like seed.ts.
insert into public.leads (id, agency_id, name, phone, project_id, stage, temperature, visited, source,
                          assigned_to, property_type, size_value, size_unit, purpose, budget_min_lakh, budget_max_lakh,
                          stage_reached_at, created_at, last_activity_at)
select pg_temp.uid('d', l.n),
       pg_temp.uid('a', 1),
       l.name,
       '92' || substr(replace(l.phone, ' ', ''), 2),
       pg_temp.uid('c', case l.proj when 'c' then 1 when 'a' then 2 else 3 end),
       (enum_range(null::public.lead_stage))[l.s + 1],
       l.temp::public.lead_temperature,
       l.v,
       l.source::public.lead_source,
       a.id,
       (array['plot', 'house', 'apartment', 'commercial']::public.property_type[])[l.n % 4 + 1],
       (array[120, 5, 240, 10, 80])[l.n % 5 + 1],
       (array['sq_yd', 'marla', 'sq_yd', 'marla', 'sq_yd']::public.size_unit[])[l.n % 5 + 1],
       (case when l.n % 3 = 0 then 'investment' else 'living' end)::public.lead_purpose,
       (array[60, 80, 120, 45, 150])[l.n % 5 + 1],
       (array[90, 120, 180, 70, 250])[l.n % 5 + 1],
       r.reached,
       (r.reached ->> 'new')::timestamptz,
       now() - l.mins * interval '1 minute'
from (values
  (1, 'Ayesha Khan', '0300 555 0142', 'c', 2, 'warm', false, 'meta_ad', 'Kamran', 12),
  (2, 'Bilal Ahmed', '0321 555 0187', 'a', 3, 'warm', true, 'whatsapp', 'Zainab', 40),
  (3, 'Hina Raza', '0333 555 0119', 'd', 3, 'warm', false, 'referral', 'Kamran', 95),
  (4, 'Sana Tariq', '0345 555 0163', 'd', 4, 'hot', true, 'meta_ad', 'Usman', 130),
  (5, 'Omar Siddiqui', '0301 555 0128', 'c', 1, 'cold', false, 'meta_ad', 'Mehwish', 220),
  (6, 'Farhan Ali', '0312 555 0171', 'a', 0, 'cold', false, 'whatsapp', 'Zainab', 25),
  (7, 'Nadia Sheikh', '0300 555 0195', 'c', 4, 'hot', true, 'walk_in', 'Usman', 2880),
  (8, 'Imran Qureshi', '0322 555 0134', 'd', 0, 'warm', false, 'meta_ad', 'Kamran', 8),
  (9, 'Rabia Hassan', '0334 555 0156', 'c', 1, 'warm', false, 'referral', 'Mehwish', 300),
  (10, 'Danish Malik', '0302 555 0177', 'a', 2, 'hot', false, 'meta_ad', 'Usman', 60),
  (11, 'Mahnoor Iqbal', '0315 555 0102', 'c', 0, 'cold', false, 'meta_ad', 'Zainab', 15),
  (12, 'Asad Butt', '0346 555 0149', 'd', 2, 'warm', false, 'whatsapp', 'Kamran', 480),
  (13, 'Zara Ahmed', '0300 555 0181', 'a', 3, 'hot', false, 'meta_ad', 'Mehwish', 70),
  (14, 'Kashif Mirza', '0323 555 0124', 'c', 1, 'cold', false, 'walk_in', 'Usman', 1500),
  (15, 'Sobia Nawaz', '0333 555 0166', 'd', 5, 'hot', true, 'referral', 'Zainab', 200),
  (16, 'Waqar Hussain', '0301 555 0138', 'a', 0, 'warm', false, 'meta_ad', 'Kamran', 5),
  (17, 'Fatima Zaidi', '0312 555 0193', 'c', 2, 'warm', false, 'whatsapp', 'Mehwish', 150),
  (18, 'Usama Rehman', '0345 555 0115', 'd', 1, 'cold', false, 'meta_ad', 'Usman', 4320),
  (19, 'Amna Siddiqui', '0321 555 0159', 'a', 4, 'hot', true, 'referral', 'Zainab', 10080),
  (20, 'Hamza Sheikh', '0334 555 0172', 'c', 3, 'warm', false, 'meta_ad', 'Kamran', 35),
  (21, 'Mariam Javed', '0302 555 0145', 'd', 0, 'cold', false, 'whatsapp', 'Mehwish', 50),
  (22, 'Saad Akhtar', '0315 555 0188', 'a', 1, 'warm', false, 'meta_ad', 'Usman', 600),
  (23, 'Iqra Shah', '0346 555 0131', 'c', 2, 'cold', false, 'walk_in', 'Zainab', 1440),
  (24, 'Yasir Khan', '0300 555 0107', 'd', 3, 'warm', true, 'meta_ad', 'Kamran', 90)
) l(n, name, phone, proj, s, temp, v, source, agent, mins)
join public.profiles a on a.agency_id = pg_temp.uid('a', 1) and a.name = l.agent
cross join lateral (
  -- Active stages 0..min(s,3) stamped in order; closed_won/closed_lost (s 4/5) added as the terminal only.
  select jsonb_object_agg(stg, ts) as reached from (
    select (enum_range(null::public.lead_stage))[i + 1] as stg,
           pg_temp.at(-(3 * (least(l.s, 3) - i) + 1 + case when i = 0 then 2 else 0 end), (10 + i) || ':00') as ts
    from generate_series(0, least(l.s, 3)) i
    union all
    select (enum_range(null::public.lead_stage))[l.s + 1], pg_temp.at(-1, '15:00')
    where l.s >= 4
  ) x
) r;

-- Each lead's "created" and "Moved to …" activity, by its agent, at the time each stage was reached.
insert into public.activities (agency_id, lead_id, kind, text, sub, by_user_id, created_at)
select l.agency_id, l.id, 'created',
       'Lead created from ' || case l.source when 'meta_ad' then 'Meta ad' when 'whatsapp' then 'WhatsApp'
                                             when 'referral' then 'Referral' else 'Walk-in' end,
       'Assigned to ' || p.name, l.assigned_to, l.created_at
from public.leads l join public.profiles p on p.id = l.assigned_to;

insert into public.activities (agency_id, lead_id, kind, text, by_user_id, created_at)
select l.agency_id, l.id, 'stage',
       'Moved to ' || (array['New', 'Contacted', 'Interested', 'Visit scheduled', 'Closed won', 'Closed lost'])
                      [array_position(enum_range(null::public.lead_stage), e.stage::public.lead_stage)],
       l.assigned_to, e.reached::timestamptz
from public.leads l cross join lateral jsonb_each_text(l.stage_reached_at) e(stage, reached)
where e.stage <> 'new';

-- Meetings 1-4 are paired with follow-ups 4, 7, 11 and 12; 5-9 are past and done (they made those leads hot).
insert into public.meetings (id, agency_id, lead_id, type, place, project_id, starts_at, duration_min, done_at,
                             follow_up_id, created_by)
select pg_temp.uid('f', m.n), l.agency_id, l.id, m.type::public.meeting_type,
       (case m.type when 'visit' then 'site' else 'office' end)::public.meeting_place,
       l.project_id, m.starts_at, m.dur,
       case when m.done then m.starts_at + m.dur * interval '1 minute' end,
       pg_temp.uid('e', m.fu), pg_temp.uid('b', 1)
from (values
  (1, 3, 'visit', now() + interval '130 minutes', 60, false, 4),
  (2, 20, 'visit', pg_temp.at(1, '11:00'), 60, false, 7),
  (3, 17, 'visit', pg_temp.at(3, '12:00'), 60, false, 11),
  (4, 22, 'meeting', pg_temp.at(4, '15:00'), 60, false, 12),
  (5, 2, 'visit', pg_temp.at(-4, '11:00'), 60, true, null),
  (6, 4, 'visit', pg_temp.at(-3, '16:00'), 60, true, null),
  (7, 24, 'visit', pg_temp.at(-2, '14:00'), 90, true, null),
  (8, 15, 'meeting', pg_temp.at(-1, '12:00'), 60, true, null),
  (9, 7, 'meeting', pg_temp.at(0, '11:00'), 60, true, null)
) m(n, lead, type, starts_at, dur, done, fu)
join public.leads l on l.id = pg_temp.uid('d', m.lead);

insert into public.follow_ups (id, agency_id, lead_id, type, note, due_at, done_at, outcome, done_note, meeting_id, created_by)
select pg_temp.uid('e', f.n), pg_temp.uid('a', 1), pg_temp.uid('d', f.lead), f.type::public.follow_up_type, f.note,
       f.due_at, f.done_at, f.outcome::public.follow_up_outcome, f.done_note, pg_temp.uid('f', f.meeting), pg_temp.uid('b', 1)
from (values
  -- Overdue and later today
  (1, 4, 'call', 'Call after site visit', now() - interval '120 minutes', null::timestamptz, null, null, null::int),
  (2, 2, 'whatsapp', 'Send payment plan after visit', now() - interval '60 minutes', null, null, null, null),
  (3, 1, 'call', 'Confirm visit time', now() - interval '25 minutes', null, null, null, null),
  (4, 3, 'visit', 'Site visit at Double A Avenue', now() + interval '130 minutes', null, null, null, 1),
  (5, 13, 'call', 'Share the floor plan', now() + interval '180 minutes', null, null, null, null),
  (6, 10, 'whatsapp', 'Send the booking form', now() + interval '270 minutes', null, null, null, null),
  -- Upcoming
  (7, 20, 'visit', 'Site visit at Chapal Courtyard 3', pg_temp.at(1, '11:00'), null, null, null, 2),
  (8, 15, 'call', 'Talk through the payment plan', pg_temp.at(1, '14:00'), null, null, null, null),
  (9, 9, 'whatsapp', 'Send the location pin', pg_temp.at(1, '17:00'), null, null, null, null),
  (10, 12, 'call', 'Check budget and timeline', pg_temp.at(3, '10:30'), null, null, null, null),
  (11, 17, 'visit', 'Site visit at Chapal Courtyard 3', pg_temp.at(3, '12:00'), null, null, null, 3),
  (12, 22, 'meeting', 'Office meeting with the family', pg_temp.at(4, '15:00'), null, null, null, 4),
  -- Done today (and one done two days ago)
  (13, 8, 'call', 'First call', now() - interval '240 minutes', now() - interval '236 minutes', 'no_answer', null, null),
  (14, 16, 'whatsapp', 'Send the project brochure', now() - interval '200 minutes', now() - interval '195 minutes',
   'interested_call_back', 'Wants a 5 marla plot', null),
  (15, 4, 'whatsapp', 'Send the corner plot options', pg_temp.at(-2, '12:00'), pg_temp.at(-2, '12:05'),
   'interested_call_back', null, null)
) f(n, lead, type, note, due_at, done_at, outcome, done_note, meeting);

insert into public.activities (agency_id, lead_id, kind, text, by_user_id, created_at)
select agency_id, lead_id, 'visit_done', 'Site visit done, now hot', pg_temp.uid('b', 1), done_at
from public.meetings where id in (pg_temp.uid('f', 5), pg_temp.uid('f', 6), pg_temp.uid('f', 7));

insert into public.notes (id, agency_id, lead_id, body, by_user_id, created_at)
values (pg_temp.uid('1', 1), pg_temp.uid('a', 1), pg_temp.uid('d', 4),
        'Wants a corner plot. Her husband decides on the payment plan, so include him on the next call.',
        pg_temp.uid('b', 4), pg_temp.at(-3, '17:10'));

commit;
