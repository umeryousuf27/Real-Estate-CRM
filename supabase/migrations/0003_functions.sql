-- Sign-up: the agency and its owner profile in one transaction (application/auth.ts createAgencyWithOwner).
--
-- Call it with the new user's session, right after supabase.auth.signUp():
--   const { data: agencyId, error } = await supabase.rpc("create_agency_with_owner", { agency_name, phone });
-- phone must already be normalized to 92XXXXXXXXXX (domain normalizePhone); the check constraint rejects anything else.
-- If anything fails, nothing is written. Agents never call this; owners add them (Settings).
create function public.create_agency_with_owner(agency_name text, phone text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  owner_email text;
  new_agency uuid;
begin
  if uid is null then
    raise exception 'Sign in before creating an agency' using errcode = '28000';
  end if;
  if exists (select 1 from public.profiles p where p.id = uid) then
    raise exception 'That account already belongs to an agency' using errcode = '23505';
  end if;
  select u.email into owner_email from auth.users u where u.id = uid;

  insert into public.agencies (name, phone)
  values (btrim(create_agency_with_owner.agency_name), create_agency_with_owner.phone)
  returning id into new_agency;

  -- Like the in-memory use case, the owner is named after the agency until they change it.
  insert into public.profiles (id, agency_id, name, email, phone, role)
  values (uid, new_agency, btrim(create_agency_with_owner.agency_name), lower(owner_email), create_agency_with_owner.phone, 'owner');

  return new_agency;
end
$$;

revoke execute on function public.create_agency_with_owner(text, text) from public, anon;
grant execute on function public.create_agency_with_owner(text, text) to authenticated;

-- No activity-log trigger, on purpose. Every use case already writes its activity row inside the same
-- transaction as the change, with text the domain formats in Karachi time ("Site visit booked for Sat 26 Dec,
-- 11:00 am") and the acting user. A trigger would log each change twice, or the use cases would have to stop
-- logging and the SQL would have to copy the domain's wording. Revisit only if something starts writing
-- leads without going through the use cases (an import script, a webhook); then log from that code path too.
