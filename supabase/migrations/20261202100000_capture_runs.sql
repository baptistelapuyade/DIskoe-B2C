-- DISKOE B2C Alpha, Welle 2, Slice 1: data base of the flyer and text capture
-- (Figma EVT-00a to EVT-00k).
--
-- A capture run is one reading of the material an organizer handed in: up to
-- three flyer images and/or a text. It belongs to the organizer and a profile,
-- not to an event: the event draft is only created when the organizer takes
-- the result over (a later slice links the two).
--
-- What is kept apart (AGENTS.md, "Arbeitsweise"):
--   * the original sources: capture_run_flyers (files in the private bucket,
--     as media_assets) and capture_runs.source_text,
--   * the extracted suggestions: capture_runs.result (never confirmed values),
--   * the editing state of the event draft: event_revisions, untouched here,
--   * the confirmation: it stays with the existing "Passt so" steps.
-- Nothing in this migration writes an event, a revision or a public path.
--
-- Access:
--   * Owners can read their own runs. Nobody can insert, update or delete a
--     run directly; the functions below are the only way in.
--   * The reading itself (a background worker with the service role) claims a
--     run, then finishes it with a result or an error. Only service_role can
--     execute those two functions.
--   * The founder has no read access: the text may hold personal data.
--
-- Retention (Founder, 01.12.2026): flyers and text are kept until the event
-- is published or discarded, at most 30 days after the last change.
-- purge_capture_runs() implements this and returns the storage paths of the
-- originals whose files should now go; a scheduled job calls it later.

create type public.capture_status as enum (
  'queued', 'running', 'done', 'empty', 'failed'
);

create table public.capture_runs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  -- Set once the organizer took the result over into an event draft. When the
  -- event is deleted (discarded draft) the run keeps event_linked_at and is
  -- purged at the next run of the job.
  event_id uuid references public.events (id) on delete set null,
  event_linked_at timestamptz,
  status public.capture_status not null default 'queued',
  source_text text,
  result jsonb,
  model text,
  error_code text,
  attempts smallint not null default 0,
  claimed_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint capture_runs_text_length check (
    source_text is null
    or (btrim(source_text) <> '' and char_length(source_text) <= 20000)
  ),
  constraint capture_runs_result_matches_status check (
    (status = 'done') = (result is not null)
    and (result is null or jsonb_typeof(result) = 'object')
  ),
  constraint capture_runs_error_matches_status check (
    (status = 'failed') = (error_code is not null)
  ),
  constraint capture_runs_error_code check (
    error_code is null or error_code in (
      'provider_unavailable', 'provider_error', 'unreadable',
      'timeout', 'too_many_attempts'
    )
  ),
  constraint capture_runs_finished_matches_status check (
    (status in ('done', 'empty', 'failed')) = (finished_at is not null)
  ),
  constraint capture_runs_attempts check (attempts between 0 and 3),
  constraint capture_runs_event_link check (
    event_id is null or event_linked_at is not null
  )
);

create index capture_runs_owner_idx on public.capture_runs (owner_id, created_at desc);
create index capture_runs_event_idx on public.capture_runs (event_id)
  where event_id is not null;
create index capture_runs_updated_idx on public.capture_runs (updated_at);

create trigger capture_runs_touch_updated_at
  before update on public.capture_runs
  for each row execute function app_private.touch_updated_at();

create table public.capture_run_flyers (
  run_id uuid not null references public.capture_runs (id) on delete cascade,
  position smallint not null,
  asset_id uuid not null references public.media_assets (id),
  primary key (run_id, position),
  constraint capture_run_flyers_position check (position between 1 and 3),
  constraint capture_run_flyers_asset_once unique (run_id, asset_id)
);
create index capture_run_flyers_asset_idx on public.capture_run_flyers (asset_id);

-- ---------------------------------------------------------------------------
-- Row level security and grants
-- ---------------------------------------------------------------------------
alter table public.capture_runs enable row level security;
alter table public.capture_run_flyers enable row level security;

revoke all on public.capture_runs from public, anon, authenticated;
revoke all on public.capture_run_flyers from public, anon, authenticated;
-- Column grants, like every other table: no table-level privilege for clients.
grant select (id, owner_id, profile_id, event_id, event_linked_at, status,
              source_text, result, model, error_code, attempts, claimed_at,
              finished_at, created_at, updated_at)
  on public.capture_runs to authenticated;
grant select (run_id, position, asset_id)
  on public.capture_run_flyers to authenticated;

create policy capture_runs_select_own on public.capture_runs
  for select to authenticated
  using (owner_id = auth.uid());

create policy capture_run_flyers_select_own on public.capture_run_flyers
  for select to authenticated
  using (exists (
    select 1 from public.capture_runs r
     where r.id = capture_run_flyers.run_id and r.owner_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- Every change of the linked event draft counts as a change of the material
-- (retention: at most 30 days after the last change).
-- ---------------------------------------------------------------------------
create function app_private.touch_capture_run_for_event()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.capture_runs
     set updated_at = now()
   where event_id = new.event_id;
  return null;
end;
$$;

create trigger event_revisions_touch_capture
  after insert or update on public.event_revisions
  for each row execute function app_private.touch_capture_run_for_event();

-- ---------------------------------------------------------------------------
-- Owner functions
-- ---------------------------------------------------------------------------

-- Starts a reading. The caller must own the profile and the uploaded files.
-- Input problems raise 22023 with a DETAIL the app maps to a text:
--   no_input, too_many_images, asset_invalid, text_too_long.
create function public.create_capture_run(
  p_profile_id uuid,
  p_asset_ids uuid[],
  p_text text
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_text text := nullif(btrim(coalesce(p_text, '')), '');
  v_count integer := coalesce(cardinality(p_asset_ids), 0);
  v_owned integer;
  v_run uuid;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  if not exists (select 1 from public.profiles p
                  where p.id = p_profile_id and p.owner_id = v_uid) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  if v_count = 0 and v_text is null then
    raise exception 'nothing to read' using errcode = '22023', detail = 'no_input';
  end if;
  if v_count > 3 then
    raise exception 'too many images' using errcode = '22023',
      detail = 'too_many_images';
  end if;
  if v_text is not null and char_length(v_text) > 20000 then
    raise exception 'text too long' using errcode = '22023',
      detail = 'text_too_long';
  end if;

  if v_count > 0 then
    if exists (select 1 from unnest(p_asset_ids) a where a is null)
       or (select count(distinct a) from unnest(p_asset_ids) a) <> v_count then
      raise exception 'invalid image list' using errcode = '22023',
        detail = 'asset_invalid';
    end if;
    select count(*) into v_owned
      from public.media_assets m
     where m.id = any (p_asset_ids) and m.uploader_id = v_uid;
    if v_owned <> v_count then
      raise exception 'invalid image list' using errcode = '22023',
        detail = 'asset_invalid';
    end if;
  end if;

  insert into public.capture_runs (owner_id, profile_id, source_text)
  values (v_uid, p_profile_id, v_text)
  returning id into v_run;

  insert into public.capture_run_flyers (run_id, position, asset_id)
  select v_run, t.ord::smallint, t.asset_id
    from unnest(p_asset_ids) with ordinality as t(asset_id, ord);

  return v_run;
end;
$$;

-- Throws a run away (the organizer changes the material or leaves it).
-- Returns the storage paths of originals nobody uses any more.
create function public.discard_capture_run(p_run_id uuid)
returns text[]
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_run public.capture_runs;
  v_assets uuid[];
  v_paths text[];
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  select * into v_run from public.capture_runs where id = p_run_id for update;
  if not found or v_run.owner_id <> v_uid then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select coalesce(array_agg(f.asset_id), '{}') into v_assets
    from public.capture_run_flyers f where f.run_id = p_run_id;

  delete from public.capture_runs where id = p_run_id;

  with gone as (
    delete from public.media_assets a
     where a.id = any (v_assets)
       and not exists (select 1 from public.media_uses u where u.asset_id = a.id)
       and not exists (select 1 from public.capture_run_flyers f
                        where f.asset_id = a.id)
    returning a.private_object_path
  )
  select coalesce(array_agg(private_object_path), '{}') into v_paths from gone;

  return v_paths;
end;
$$;

-- Ties a finished run to the event draft that was created from it. Once only;
-- the run and the event must belong to the same profile and its owner.
create function public.link_capture_run_event(
  p_run_id uuid,
  p_event_id uuid
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_run public.capture_runs;
  v_event public.events;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  select * into v_run from public.capture_runs where id = p_run_id for update;
  select * into v_event from public.events where id = p_event_id;
  if v_run.id is null or v_event.id is null
     or v_run.owner_id <> v_uid
     or v_event.organizer_id <> v_run.profile_id then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_run.event_linked_at is not null then
    raise exception 'run is already linked' using errcode = 'DK003';
  end if;
  if v_run.status not in ('done', 'empty') then
    raise exception 'run is not finished' using errcode = 'DK003';
  end if;

  update public.capture_runs
     set event_id = p_event_id, event_linked_at = now()
   where id = p_run_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Worker functions (service role only)
-- ---------------------------------------------------------------------------

-- Takes a run for reading. Returns the run, or null if there is nothing to
-- do: unknown, finished, or another worker is on it (a claim goes stale after
-- ten minutes). A third failed attempt ends the run with "too_many_attempts".
create function public.claim_capture_run(p_run_id uuid)
returns public.capture_runs
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_run public.capture_runs;
begin
  select * into v_run from public.capture_runs where id = p_run_id for update;
  if not found then
    return null;
  end if;
  if not (v_run.status = 'queued'
          or (v_run.status = 'running'
              and v_run.claimed_at < now() - interval '10 minutes')) then
    return null;
  end if;

  if v_run.attempts >= 3 then
    update public.capture_runs
       set status = 'failed', error_code = 'too_many_attempts',
           finished_at = now()
     where id = p_run_id;
    return null;
  end if;

  update public.capture_runs
     set status = 'running', attempts = attempts + 1, claimed_at = now()
   where id = p_run_id
  returning * into v_run;
  return v_run;
end;
$$;

-- Ends a run that is running. Returns false if it is not (for example the
-- organizer threw it away meanwhile); the worker then drops its result.
create function public.finish_capture_run(
  p_run_id uuid,
  p_status public.capture_status,
  p_result jsonb,
  p_model text,
  p_error_code text
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_rows integer;
begin
  if p_status not in ('done', 'empty', 'failed') then
    raise exception 'invalid final status' using errcode = '22023';
  end if;

  update public.capture_runs
     set status = p_status,
         result = case when p_status = 'done' then p_result end,
         model = p_model,
         error_code = case when p_status = 'failed' then p_error_code end,
         finished_at = now()
   where id = p_run_id and status = 'running';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;

-- Deletes runs that may go and returns the storage paths of originals nobody
-- uses any more. A run goes when
--   * its event was published or discarded (the flyer stays only where the
--     organizer chose it as event image: that is a media_use), or
--   * the last change is older than 30 days.
create function public.purge_capture_runs()
returns text[]
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_runs uuid[];
  v_assets uuid[];
  v_paths text[];
begin
  select coalesce(array_agg(r.id), '{}') into v_runs
    from public.capture_runs r
    left join public.events e on e.id = r.event_id
   where r.updated_at < now() - interval '30 days'
      or (r.event_linked_at is not null
          and (r.event_id is null or e.published_revision_id is not null));

  select coalesce(array_agg(distinct f.asset_id), '{}') into v_assets
    from public.capture_run_flyers f where f.run_id = any (v_runs);

  delete from public.capture_runs where id = any (v_runs);

  with gone as (
    delete from public.media_assets a
     where a.id = any (v_assets)
       and not exists (select 1 from public.media_uses u where u.asset_id = a.id)
       and not exists (select 1 from public.capture_run_flyers f
                        where f.asset_id = a.id)
    returning a.private_object_path
  )
  select coalesce(array_agg(private_object_path), '{}') into v_paths from gone;

  return v_paths;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function grants: nothing by default
-- ---------------------------------------------------------------------------
revoke all on function public.create_capture_run(uuid, uuid[], text)
  from public, anon, authenticated;
revoke all on function public.discard_capture_run(uuid)
  from public, anon, authenticated;
revoke all on function public.link_capture_run_event(uuid, uuid)
  from public, anon, authenticated;
revoke all on function public.claim_capture_run(uuid)
  from public, anon, authenticated;
revoke all on function public.finish_capture_run(uuid, public.capture_status, jsonb, text, text)
  from public, anon, authenticated;
revoke all on function public.purge_capture_runs()
  from public, anon, authenticated;
revoke all on function app_private.touch_capture_run_for_event()
  from public, anon, authenticated;

grant execute on function public.create_capture_run(uuid, uuid[], text)
  to authenticated;
grant execute on function public.discard_capture_run(uuid) to authenticated;
grant execute on function public.link_capture_run_event(uuid, uuid)
  to authenticated;
grant execute on function public.claim_capture_run(uuid) to service_role;
grant execute on function public.finish_capture_run(uuid, public.capture_status, jsonb, text, text)
  to service_role;
grant execute on function public.purge_capture_runs() to service_role;
