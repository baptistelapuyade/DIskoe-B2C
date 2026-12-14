-- "Das ist nicht mein Projekt" (Figma ORG-102a to c).
--
-- A person who signed in with the invited address and sees the prepared profile
-- (assignment status 'claimed') can say that it is not their project. The
-- answer is stored, not mailed:
--   * the assignment gets the status 'declined';
--   * the profile goes back to the founder who prepared it, so the account of
--     the person is not linked to it (text of ORG-102a) and the person keeps
--     the sign-in without a profile;
--   * the action is logged in publication_audit.
-- Deleting the draft stays a manual step of the founder (decided 11.11.2026);
-- the founder reads the answer in the list of assignments.
--
-- SQLSTATEs: 28000 not authenticated, 42501 not allowed, DK003 invalid state.

-- ---------------------------------------------------------------------------
-- 1. Audit vocabulary
-- ---------------------------------------------------------------------------
alter table public.publication_audit
  drop constraint publication_audit_action_check,
  add constraint publication_audit_action_check check (action in
    ('provision_owner', 'approve_first', 'publish', 'reschedule', 'cancel',
     'withdraw', 'submit_for_review', 'request_changes', 'postpone',
     'discard_draft', 'reopen', 'assign_profile', 'claim_profile',
     'accept_profile', 'decline_profile'));

-- ---------------------------------------------------------------------------
-- 2. Status 'declined'
-- ---------------------------------------------------------------------------
alter table public.profile_assignments
  drop constraint profile_assignments_status_check,
  add constraint profile_assignments_status_check check (status in
    ('pending', 'claimed', 'accepted', 'declined')),
  add column declined_at timestamptz,
  add constraint profile_assignments_declined_check
    check ((status = 'declined') = (declined_at is not null));

-- The founder reads the date next to the other dates; still no token hash and
-- no account ids.
grant select (declined_at) on public.profile_assignments to authenticated;

-- ---------------------------------------------------------------------------
-- 3. The person answers "not my project"
-- ---------------------------------------------------------------------------
-- Returns the draft name for the confirmation page (the person no longer
-- reads the profile afterwards). Calling it again after it worked (double
-- click, second tab) returns the same name and changes nothing.
create function public.decline_prepared_profile(p_profile_id uuid)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_assignment public.profile_assignments;
  v_name text;
  v_has_assignment boolean;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  -- Same lock order as accept_prepared_profile: profile, then assignment.
  select * into v_profile from public.profiles
   where id = p_profile_id for update;
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into v_assignment from public.profile_assignments
   where profile_id = p_profile_id for update;
  v_has_assignment := found;

  select nullif(btrim(r.name), '') into v_name
    from public.profile_revisions r
   where r.id = v_profile.draft_revision_id;

  -- Already answered by this person: nothing to do.
  if v_has_assignment and v_assignment.status = 'declined'
     and v_assignment.claimed_by is not distinct from v_uid then
    return coalesce(v_name, '');
  end if;

  -- Not found and not owned look identical on purpose.
  if v_profile.owner_id <> v_uid then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if not v_has_assignment or v_assignment.status <> 'claimed'
     or v_assignment.claimed_by is distinct from v_uid then
    raise exception 'nothing to decline' using errcode = 'DK003';
  end if;

  -- The profile goes back to the founder who prepared it.
  update public.profiles
     set owner_id = v_assignment.assigned_by
   where id = p_profile_id;

  update public.profile_assignments
     set status = 'declined', declined_at = now()
   where id = v_assignment.id;

  insert into public.publication_audit
    (actor_id, entity_type, entity_id, revision_id, action)
  values (v_uid, 'profile', p_profile_id, v_profile.draft_revision_id,
          'decline_profile');

  return coalesce(v_name, '');
end;
$$;

revoke all on function public.decline_prepared_profile(uuid)
  from public, anon, authenticated;
-- The function checks its caller itself.
grant execute on function public.decline_prepared_profile(uuid)
  to authenticated;
