-- Welle 2, Slice 2: what the reading service needs besides the functions of
-- 20261202100000_capture_runs.sql.
--
--   * release_capture_run: a reading that failed for a reason that can pass
--     (limit reached, outage, timeout) goes back to the queue instead of being
--     marked failed. claim_capture_run still ends a run after three attempts.
--   * app_private.call_capture_worker: calls the Edge Function `capture-worker`
--     over pg_net, with URL and secret from Supabase Vault. Does nothing when
--     pg_net or the two Vault secrets are missing (local test database, or
--     before the founder has entered the secrets).
--   * Two pg_cron jobs when pg_cron exists: every minute "sweep" (runs nobody
--     started or that stalled) and daily "purge" (retention of the material).
--
-- The Vault secrets are `capture_worker_url` and `capture_worker_secret`
-- (names only; the values are entered in the Supabase dashboard, never in git;
-- see docs/runbooks/capture-extraction.md).

-- ---------------------------------------------------------------------------
-- 1. Back to the queue
-- ---------------------------------------------------------------------------
create function public.release_capture_run(p_run_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_rows integer;
begin
  update public.capture_runs
     set status = 'queued', claimed_at = null
   where id = p_run_id and status = 'running';
  get diagnostics v_rows = row_count;
  return v_rows = 1;
end;
$$;

revoke all on function public.release_capture_run(uuid)
  from public, anon, authenticated;
grant execute on function public.release_capture_run(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 2. Calling the Edge Function
-- ---------------------------------------------------------------------------
create function app_private.call_capture_worker(p_action text)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_url text;
  v_secret text;
begin
  if p_action not in ('sweep', 'purge') then
    raise exception 'unknown action' using errcode = '22023';
  end if;

  -- Without pg_net or Vault there is nothing to call.
  if not exists (
       select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'net' and p.proname = 'http_post')
     or not exists (
       select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'vault' and c.relname = 'decrypted_secrets') then
    return;
  end if;

  -- Nothing to sweep: no call, no invocation of the function.
  if p_action = 'sweep' and not exists (
       select 1 from public.capture_runs r
        where (r.status = 'queued' and r.updated_at < now() - interval '20 seconds')
           or (r.status = 'running' and r.claimed_at < now() - interval '10 minutes')) then
    return;
  end if;

  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
    into v_url using 'capture_worker_url';
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1'
    into v_secret using 'capture_worker_secret';
  if v_url is null or v_secret is null then
    return;
  end if;

  execute 'select net.http_post(url := $1, headers := $2, body := $3, timeout_milliseconds := 5000)'
    using v_url,
          jsonb_build_object('Content-Type', 'application/json',
                             'x-worker-secret', v_secret),
          jsonb_build_object('action', p_action);
end;
$$;

revoke all on function app_private.call_capture_worker(text)
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Schedules (hosted Supabase only)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;

  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;

    perform cron.unschedule(jobid)
       from cron.job where jobname in ('capture-sweep', 'capture-purge');
    perform cron.schedule('capture-sweep', '* * * * *',
      $cmd$select app_private.call_capture_worker('sweep')$cmd$);
    perform cron.schedule('capture-purge', '15 3 * * *',
      $cmd$select app_private.call_capture_worker('purge')$cmd$);
  end if;
end;
$$;
