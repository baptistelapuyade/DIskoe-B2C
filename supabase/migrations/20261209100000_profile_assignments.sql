-- Prepared profiles: assigning a profile to an e-mail address (Figma FDB-07b/c,
-- ORG-101/102).
--
-- The founder prepares a private profile draft in his own account, like an
-- organizer. A profile shell needs an owner, so a prepared profile belongs to
-- the founder until the assigned person signs in. The assignment ties the
-- profile to an e-mail address: whoever signs in with a confirmed account on
-- exactly that address takes the profile over (claim_prepared_profile). Only
-- that one function moves ownership, and only for a pending assignment.
--
-- Nothing is derived from an invitation link. The link carries a random token
-- whose hash is stored here; it only lets invitation_preview() show the name
-- of the profile before the sign-in. It grants no rights.
--
-- Guard rails (all checked in assign_profile_to_email):
--   * only the founder, only for a profile he owns himself;
--   * no profile that was submitted, approved or published;
--   * no profile with an image or an event: those files and drafts hang on the
--     founder's account (storage paths and uploader ids), so the new owner
--     could not change them. This block prepares profile text only.
--
-- SQLSTATEs: 28000 not authenticated, 42501 not allowed, P0002 not found,
-- DK003 invalid state, 22023 invalid e-mail address.

-- ---------------------------------------------------------------------------
-- 1. Audit vocabulary
-- ---------------------------------------------------------------------------
alter table public.publication_audit
  drop constraint publication_audit_action_check,
  add constraint publication_audit_action_check check (action in
    ('provision_owner', 'approve_first', 'publish', 'reschedule', 'cancel',
     'withdraw', 'submit_for_review', 'request_changes', 'postpone',
     'discard_draft', 'reopen', 'assign_profile', 'claim_profile',
     'accept_profile'));

-- ---------------------------------------------------------------------------
-- 2. Table
-- ---------------------------------------------------------------------------
create table public.profile_assignments (
  id uuid primary key default gen_random_uuid(),
  -- One assignment per profile; a pending one can be replaced.
  profile_id uuid not null unique references public.profiles (id),
  -- Lower case, trimmed: the match with the sign-in address is exact.
  email text not null
    check (email = lower(btrim(email))
           and char_length(email) <= 254
           and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  -- pending: assigned, nobody signed in yet
  -- claimed: the person signed in and owns the profile
  -- accepted: the person chose "Profil prüfen und ergänzen"
  status text not null default 'pending'
    check (status in ('pending', 'claimed', 'accepted')),
  -- sha256 (hex) of the invitation token; null once claimed. The token itself
  -- is never stored.
  token_hash text unique check (token_hash is null or char_length(token_hash) = 64),
  token_expires_at timestamptz,
  assigned_by uuid not null references auth.users (id),
  assigned_at timestamptz not null default now(),
  claimed_by uuid references auth.users (id),
  claimed_at timestamptz,
  accepted_at timestamptz,
  check ((status = 'pending') = (claimed_at is null)),
  check ((status = 'accepted') = (accepted_at is not null)),
  check ((status = 'pending') = (token_hash is not null))
);

create index profile_assignments_email_idx
  on public.profile_assignments (email) where status = 'pending';

comment on table public.profile_assignments is
  'Prepared profile -> e-mail address. Written only by assign_profile_to_email, claim_prepared_profile and accept_prepared_profile.';

alter table public.profile_assignments enable row level security;

-- The founder reads every row; an owner reads the row of his own profile (the
-- start page needs the state). No write policy: writes go through functions.
create policy profile_assignments_select on public.profile_assignments
  for select to authenticated
  using (app_private.is_founder() or app_private.owns_profile(profile_id));

revoke all on public.profile_assignments from public, anon, authenticated;
-- Never the token hash or the account ids.
grant select (id, profile_id, email, status, assigned_at, claimed_at,
              accepted_at)
  on public.profile_assignments to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Founder assigns a profile
-- ---------------------------------------------------------------------------
-- Returns the invitation token. It exists only in this return value; the table
-- keeps the hash. A second call for a pending assignment replaces the address
-- and the token (a wrong address is corrected this way).
create function public.assign_profile_to_email(
  p_profile_id uuid,
  p_email text
)
returns text
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_profile public.profiles;
  v_existing public.profile_assignments;
  v_token text;
  v_hash text;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if not app_private.is_founder() then
    raise exception 'only a founder may assign profiles' using errcode = '42501';
  end if;
  if char_length(v_email) > 254 or v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'invalid e-mail address' using errcode = '22023';
  end if;

  select * into v_profile from public.profiles
   where id = p_profile_id for update;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;
  if v_profile.owner_id <> v_uid then
    raise exception 'only a profile that you own can be assigned'
      using errcode = '42501';
  end if;
  if v_profile.first_approved_revision_id is not null
     or v_profile.published_revision_id is not null
     or exists (select 1 from public.publication_audit a
                 where a.entity_type = 'profile' and a.entity_id = p_profile_id
                   and a.action = 'submit_for_review') then
    raise exception 'the profile was already submitted or published'
      using errcode = 'DK003';
  end if;
  if exists (select 1 from public.media_uses u where u.profile_id = p_profile_id)
     or exists (select 1 from public.events e
                 where e.organizer_id = p_profile_id) then
    raise exception 'the profile has an image or an event'
      using errcode = 'DK003';
  end if;

  select * into v_existing from public.profile_assignments
   where profile_id = p_profile_id for update;
  if found and v_existing.status <> 'pending' then
    raise exception 'the profile is already taken over' using errcode = 'DK003';
  end if;

  -- 2 x 122 random bits, no extension needed.
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_hash := encode(sha256(convert_to(v_token, 'UTF8')), 'hex');

  if found then
    update public.profile_assignments
       set email = v_email,
           token_hash = v_hash,
           token_expires_at = now() + interval '30 days',
           assigned_by = v_uid,
           assigned_at = now()
     where id = v_existing.id;
  else
    insert into public.profile_assignments
      (profile_id, email, token_hash, token_expires_at, assigned_by)
    values (p_profile_id, v_email, v_hash, now() + interval '30 days', v_uid);
  end if;

  insert into public.publication_audit
    (actor_id, entity_type, entity_id, revision_id, action)
  values (v_uid, 'profile', p_profile_id, v_profile.draft_revision_id,
          'assign_profile');

  return v_token;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. The signed-in person takes over what was assigned to the address
-- ---------------------------------------------------------------------------
-- Called after every successful sign-in; without a matching pending assignment
-- it does nothing. The address comes from auth.users, never from the client,
-- and must be confirmed (a session exists only after the code was verified).
-- Returns the number of profiles taken over.
create function public.claim_prepared_profile()
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_row record;
  v_count integer := 0;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select lower(btrim(u.email)), u.email_confirmed_at
    into v_email, v_confirmed
    from auth.users u where u.id = v_uid;
  if v_email is null or v_email = '' or v_confirmed is null then
    return 0;
  end if;

  for v_row in
    select a.id as assignment_id, a.profile_id, p.draft_revision_id
      from public.profile_assignments a
      join public.profiles p on p.id = a.profile_id
     where a.status = 'pending'
       and a.email = v_email
       and p.owner_id <> v_uid
     order by a.assigned_at
       for update of a, p
  loop
    update public.profiles set owner_id = v_uid where id = v_row.profile_id;

    update public.profile_assignments
       set status = 'claimed',
           claimed_by = v_uid,
           claimed_at = now(),
           token_hash = null,
           token_expires_at = null
     where id = v_row.assignment_id;

    insert into public.publication_audit
      (actor_id, entity_type, entity_id, revision_id, action)
    values (v_uid, 'profile', v_row.profile_id, v_row.draft_revision_id,
            'claim_profile');

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. The owner confirms "Profil prüfen und ergänzen" (ORG-102)
-- ---------------------------------------------------------------------------
create function public.accept_prepared_profile(p_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_assignment public.profile_assignments;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;

  select * into v_profile from public.profiles
   where id = p_profile_id for update;
  -- Not found and not owned look identical on purpose.
  if not found or v_profile.owner_id <> v_uid then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into v_assignment from public.profile_assignments
   where profile_id = p_profile_id for update;
  if not found or v_assignment.status <> 'claimed'
     or v_assignment.claimed_by is distinct from v_uid then
    raise exception 'nothing to accept' using errcode = 'DK003';
  end if;

  update public.profile_assignments
     set status = 'accepted', accepted_at = now()
   where id = v_assignment.id;

  insert into public.publication_audit
    (actor_id, entity_type, entity_id, revision_id, action)
  values (v_uid, 'profile', p_profile_id, v_profile.draft_revision_id,
          'accept_profile');
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Invitation page before the sign-in (ORG-101)
-- ---------------------------------------------------------------------------
-- Returns the draft name of the profile for a valid, unused, unexpired token
-- and null in every other case; the caller cannot tell the cases apart. It
-- reveals nothing else and grants nothing.
create function public.invitation_preview(p_token text)
returns text
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select nullif(btrim(r.name), '')
    from public.profile_assignments a
    join public.profiles p on p.id = a.profile_id
    join public.profile_revisions r on r.id = p.draft_revision_id
   where a.token_hash =
           encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
     and a.status = 'pending'
     and a.token_expires_at > now()
$$;

-- ---------------------------------------------------------------------------
-- 7. Function grants: nothing by default
-- ---------------------------------------------------------------------------
revoke all on function public.assign_profile_to_email(uuid, text)
  from public, anon, authenticated;
revoke all on function public.claim_prepared_profile()
  from public, anon, authenticated;
revoke all on function public.accept_prepared_profile(uuid)
  from public, anon, authenticated;
revoke all on function public.invitation_preview(text)
  from public, anon, authenticated;

-- Each function checks its caller itself.
grant execute on function public.assign_profile_to_email(uuid, text)
  to authenticated;
grant execute on function public.claim_prepared_profile() to authenticated;
grant execute on function public.accept_prepared_profile(uuid) to authenticated;
-- The invitation page is shown before there is a session.
grant execute on function public.invitation_preview(text) to anon, authenticated;
