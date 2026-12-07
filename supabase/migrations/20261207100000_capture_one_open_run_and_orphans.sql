-- Welle 2, PR 1 (input to reading), decisions of the founder from 07.12.2026:
--
--   1. At most one open run per profile. "Open" is a run that is not tied to
--      an event draft yet (event_linked_at is null), whatever its status:
--      reading, result, nothing found and failed all count, because the
--      organizer still has to deal with them (continue, retry or throw away).
--      create_capture_run refuses a second one with SQLSTATE DK003 and DETAIL
--      run_open; the partial unique index closes the race of a double click.
--   2. Uploaded flyers that never reached a run (the organizer left the input
--      screen, or the run was refused) are no longer left behind: the daily
--      purge also deletes originals that are older than 24 hours and have
--      neither a media use nor a flyer link. Event images that were uploaded
--      but never linked fall under the same rule.
--
-- No data is changed. If a run of an earlier test already makes two open runs
-- of one profile, the index fails loudly and nothing is applied.

-- ---------------------------------------------------------------------------
-- 1. One open run per profile
-- ---------------------------------------------------------------------------
create unique index capture_runs_one_open_per_profile
  on public.capture_runs (profile_id)
  where event_linked_at is null;

create or replace function public.create_capture_run(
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

  -- One open run per profile (the index makes it hold under concurrency).
  if exists (select 1 from public.capture_runs r
              where r.profile_id = p_profile_id and r.event_linked_at is null) then
    raise exception 'a run is already open' using errcode = 'DK003',
      detail = 'run_open';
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

-- ---------------------------------------------------------------------------
-- 2. Purge: also originals that nobody uses
-- ---------------------------------------------------------------------------
create or replace function public.purge_capture_runs()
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

  -- Originals of the runs that went, and originals that have been lying
  -- around for a day without any use (an abandoned upload).
  with gone as (
    delete from public.media_assets a
     where (a.id = any (v_assets) or a.created_at < now() - interval '24 hours')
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
-- 3. Try again after a failure (Figma EVT-00e, ORG-103j)
-- ---------------------------------------------------------------------------
-- Puts a failed run back in the queue with a fresh count of attempts. Only the
-- owner, and only a run that failed: a run with the result "nothing found"
-- would give the same answer again. The material stays as it is.
create function public.retry_capture_run(p_run_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_uid uuid := auth.uid();
  v_run public.capture_runs;
begin
  if v_uid is null then
    raise exception 'authentication required' using errcode = '28000';
  end if;
  select * into v_run from public.capture_runs where id = p_run_id for update;
  if not found or v_run.owner_id <> v_uid then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_run.status <> 'failed' then
    raise exception 'run did not fail' using errcode = 'DK003';
  end if;

  update public.capture_runs
     set status = 'queued', attempts = 0, error_code = null,
         claimed_at = null, finished_at = null
   where id = p_run_id;
end;
$$;

revoke all on function public.retry_capture_run(uuid)
  from public, anon, authenticated;
grant execute on function public.retry_capture_run(uuid) to authenticated;
