-- RLS, grant and invariant tests for the Alpha core schema.
--
-- Run by scripts/test-rls.sh against PostgreSQL with local-shim.sql applied.
-- Plain SQL, no pgTAP: every check calls a helper from schema "tests" that
-- aborts the whole run on the first failure (psql ON_ERROR_STOP).
--
-- Cast: F founder, A and B organizers (each with a provisioned profile),
-- V logged-in visitor without any profile, and anon.

\set ON_ERROR_STOP on
\set uid_f 'f0000000-0000-0000-0000-00000000000f'
\set uid_a 'a0000000-0000-0000-0000-00000000000a'
\set uid_b 'b0000000-0000-0000-0000-00000000000b'
\set uid_v 'c0000000-0000-0000-0000-00000000000c'
\set nobody '99999999-9999-9999-9999-999999999999'

-- Silence result sets; errors and notices still reach stderr.
\o /dev/null
\t on

-- ===========================================================================
-- Test helpers (live only in this run, never in a migration)
-- ===========================================================================
create schema tests;
create table tests.results (id serial primary key, name text not null);

create function tests.record(p_name text) returns void
language sql security definer set search_path = pg_catalog, tests
as $$ insert into tests.results (name) values (p_name) $$;

create function tests.as_superuser() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', '', false);
end $$;

create function tests.as_user(p_uid uuid) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', p_uid::text, false);
  set role authenticated;
end $$;

create function tests.as_anon() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claim.sub', '', false);
  set role anon;
end $$;

-- The statement must fail with exactly this SQLSTATE (and, if given, a
-- DETAIL containing p_detail).
create function tests.expect_error(
  p_sql text, p_state text, p_name text, p_detail text default null
) returns void language plpgsql as $$
declare
  v_state text;
  v_detail text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_detail = pg_exception_detail;
    v_state := sqlstate;
    if v_state is distinct from p_state then
      raise exception 'FAIL [%]: expected SQLSTATE %, got % (%)',
        p_name, p_state, v_state, sqlerrm;
    end if;
    if p_detail is not null and position(p_detail in coalesce(v_detail, '')) = 0 then
      raise exception 'FAIL [%]: expected detail containing %, got %',
        p_name, p_detail, v_detail;
    end if;
    perform tests.record(p_name);
    return;
  end;
  raise exception 'FAIL [%]: expected SQLSTATE % but the statement succeeded',
    p_name, p_state;
end $$;

create function tests.expect_ok(p_sql text, p_name text) returns void
language plpgsql as $$
begin
  execute p_sql;
  perform tests.record(p_name);
end $$;

create function tests.expect_affected(p_sql text, p_rows int, p_name text)
returns void language plpgsql as $$
declare v_rows int;
begin
  execute p_sql;
  get diagnostics v_rows = row_count;
  if v_rows <> p_rows then
    raise exception 'FAIL [%]: expected % affected rows, got %',
      p_name, p_rows, v_rows;
  end if;
  perform tests.record(p_name);
end $$;

create function tests.expect_count(p_sql text, p_rows bigint, p_name text)
returns void language plpgsql as $$
declare v bigint;
begin
  execute 'select count(*) from (' || p_sql || ') q' into v;
  if v <> p_rows then
    raise exception 'FAIL [%]: expected % rows, got %', p_name, p_rows, v;
  end if;
  perform tests.record(p_name);
end $$;

create function tests.expect_true(p_sql text, p_name text) returns void
language plpgsql as $$
declare v boolean;
begin
  execute p_sql into v;
  if v is distinct from true then
    raise exception 'FAIL [%]: condition is not true (%)', p_name, p_sql;
  end if;
  perform tests.record(p_name);
end $$;

-- Builds and runs an event revision INSERT as the current role. Defaults make
-- a complete, valid revision; p_over replaces or adds columns.
create function tests.ev_insert(p_event uuid, p_use uuid, p_over jsonb default '{}')
returns uuid language plpgsql as $$
declare
  v jsonb;
  v_cols text;
  v_vals text;
  v_id uuid;
begin
  v := jsonb_build_object(
    'event_id', p_event, 'created_by', auth.uid(),
    'title_state', 'provided', 'title', 'Summer Opening',
    'description_state', 'provided', 'description', 'A first night.',
    'format_state', 'provided', 'primary_format', 'opening',
    'start_state', 'provided', 'start_at', '2027-06-05 19:00:00+02',
    'place_state', 'provided', 'place_name', 'Hall 3',
    'address_line', 'Main St 1', 'postal_code', '10115', 'city', 'Berlin',
    'price_state', 'unknown', 'price_model', 'unknown',
    'access_state', 'provided', 'access_routes', '[{"kind": "walk_in"}]'::jsonb,
    'atmosphere_state', 'provided', 'atmosphere_tags', '{warm,loud}',
    -- An opening has a required block (visit mode); "unknown" is an answer.
    'modules', '{"visit_mode": {"mode": "unknown", "window_from": null, "window_to": null, "short_visit": null}, "participants": {"text": "Guest list"}}'::jsonb,
    'event_image_use_id', p_use
  ) || p_over;
  select string_agg(quote_ident(k), ', '),
         string_agg(quote_nullable(v ->> k), ', ')
    into v_cols, v_vals
    from jsonb_object_keys(v) k;
  execute format('insert into public.event_revisions (%s) values (%s) returning id',
                 v_cols, v_vals) into v_id;
  return v_id;
end $$;

-- Owner-side media helpers: asset + use + explicit confirmation.
create function tests.new_profile_image_use(p_profile uuid, p_confirm boolean default true)
returns uuid language plpgsql as $$
declare v_asset uuid; v_use uuid;
begin
  insert into public.media_assets (uploader_id, private_object_path, mime_type)
  values (auth.uid(), auth.uid()::text || '/' || gen_random_uuid() || '.jpg', 'image/jpeg')
  returning id into v_asset;
  insert into public.media_uses (asset_id, profile_id, role, alt_text)
  values (v_asset, p_profile, 'profile_image', 'Test image') returning id into v_use;
  if p_confirm then
    update public.media_uses set confirmed_at = now() where id = v_use;
  end if;
  return v_use;
end $$;

-- Confirmation without alt text must fail (called as the owner).
-- Confirms an image use with the given description (NULL or blank allowed)
-- and reports whether it was stored as NULL and got its reserved path. The
-- subtransaction is rolled back, so the helper leaves no rows behind.
create function tests.confirm_with_alt_is_null(p_profile uuid, p_alt text, p_mime text default 'image/jpeg')
returns boolean language plpgsql as $$
declare v_asset uuid; v_use uuid; v_ok boolean;
begin
  begin
    insert into public.media_assets (uploader_id, private_object_path, mime_type)
    values (auth.uid(), auth.uid()::text || '/' || gen_random_uuid() || '.jpg', p_mime)
    returning id into v_asset;
    insert into public.media_uses (asset_id, profile_id, role, alt_text)
    values (v_asset, p_profile, 'profile_image', p_alt) returning id into v_use;
    update public.media_uses set confirmed_at = now() where id = v_use;
    select alt_text is null and public_object_path is not null and confirmed_at is not null
      into v_ok from public.media_uses where id = v_use;
    raise exception 'rollback' using errcode = 'RB000';
  exception when sqlstate 'RB000' then
    return v_ok;
  end;
end $$;

create function tests.new_profile_image_use_mime(p_profile uuid, p_mime text)
returns uuid language plpgsql as $$
declare v_asset uuid; v_use uuid;
begin
  insert into public.media_assets (uploader_id, private_object_path, mime_type)
  values (auth.uid(), auth.uid()::text || '/' || gen_random_uuid() || '.bin', p_mime)
  returning id into v_asset;
  insert into public.media_uses (asset_id, profile_id, role, alt_text)
  values (v_asset, p_profile, 'profile_image', 'Test image') returning id into v_use;
  update public.media_uses set confirmed_at = now() where id = v_use;
  return v_use;
end $$;

create function tests.new_event_image_use(p_event uuid, p_confirm boolean default true)
returns uuid language plpgsql as $$
declare v_asset uuid; v_use uuid;
begin
  insert into public.media_assets (uploader_id, private_object_path, mime_type)
  values (auth.uid(), auth.uid()::text || '/' || gen_random_uuid() || '.jpg', 'image/jpeg')
  returning id into v_asset;
  insert into public.media_uses (asset_id, event_id, role, alt_text)
  values (v_asset, p_event, 'event_image', 'Test image') returning id into v_use;
  if p_confirm then
    update public.media_uses set confirmed_at = now() where id = v_use;
  end if;
  return v_use;
end $$;

-- Event image helpers (Slice 4: event images reserve a public path too).
create function tests.confirm_event_image_with_alt_is_null(p_event uuid, p_alt text)
returns boolean language plpgsql as $$
declare v_asset uuid; v_use uuid; v_ok boolean;
begin
  begin
    insert into public.media_assets (uploader_id, private_object_path, mime_type)
    values (auth.uid(), auth.uid()::text || '/' || gen_random_uuid() || '.jpg', 'image/jpeg')
    returning id into v_asset;
    insert into public.media_uses (asset_id, event_id, role, alt_text)
    values (v_asset, p_event, 'event_image', p_alt) returning id into v_use;
    update public.media_uses set confirmed_at = now() where id = v_use;
    select alt_text is null and public_object_path is not null and confirmed_at is not null
      into v_ok from public.media_uses where id = v_use;
    raise exception 'rollback' using errcode = 'RB000';
  exception when sqlstate 'RB000' then
    return v_ok;
  end;
end $$;

create function tests.new_event_image_use_mime(p_event uuid, p_mime text)
returns uuid language plpgsql as $$
declare v_asset uuid; v_use uuid;
begin
  insert into public.media_assets (uploader_id, private_object_path, mime_type)
  values (auth.uid(), auth.uid()::text || '/' || gen_random_uuid() || '.bin', p_mime)
  returning id into v_asset;
  insert into public.media_uses (asset_id, event_id, role, alt_text)
  values (v_asset, p_event, 'event_image', 'Test image') returning id into v_use;
  update public.media_uses set confirmed_at = now() where id = v_use;
  return v_use;
end $$;

grant usage on schema tests to public;
grant execute on all functions in schema tests to public;

-- ===========================================================================
-- Fixture: users and the founder role (simulates the one-time admin bootstrap)
-- ===========================================================================
insert into auth.users (id, email) values
  (:'uid_f', 'founder@example.test'),
  (:'uid_a', 'owner-a@example.test'),
  (:'uid_b', 'owner-b@example.test'),
  (:'uid_v', 'visitor@example.test');
insert into public.app_roles (user_id, is_founder) values (:'uid_f', true);

-- ===========================================================================
-- 1. Provisioning: only the founder creates profile shells
-- ===========================================================================
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.provision_profile_owner(%L, %L)', :'uid_b', 'sneaky-one'),
  '42501', 'owner cannot provision profiles');
select tests.as_user(:'uid_v');
select tests.expect_error(format('select public.provision_profile_owner(%L, %L)', :'uid_v', 'sneaky-two'),
  '42501', 'visitor cannot provision profiles');
select tests.as_anon();
select tests.expect_error(format('select public.provision_profile_owner(%L, %L)', :'uid_v', 'sneaky-three'),
  '42501', 'anon cannot execute provision_profile_owner');

select tests.as_user(:'uid_f');
select public.provision_profile_owner(:'uid_a', 'owner-a', 'Alpha Events') as pa \gset
select public.provision_profile_owner(:'uid_b', 'Owner-B') as pb \gset
select tests.expect_error(format('select public.provision_profile_owner(%L, %L)', :'uid_v', 'Admin'),
  '23514', 'reserved slug is rejected');
select tests.expect_error(format('select public.provision_profile_owner(%L, %L)', :'uid_v', 'ab'),
  '23514', 'too short slug is rejected');
select tests.expect_error(format('select public.provision_profile_owner(%L, %L)', :'uid_v', 'my_slug'),
  '23514', 'slug with invalid character is rejected');
select tests.expect_error(format('select public.provision_profile_owner(%L, %L)', :'uid_v', 'müller'),
  '23514', 'non-ASCII slug is rejected');
select tests.expect_error(format('select public.provision_profile_owner(%L, %L)', :'uid_v', ' OWNER-A '),
  '23505', 'duplicate slug is rejected after normalisation');
select tests.expect_error(format('select public.provision_profile_owner(%L, %L)', :'nobody', 'nobody-here'),
  'DK005', 'unknown target user is rejected');
select tests.expect_true(format($q$select slug = 'owner-b' from public.profiles where id = %L$q$, :'pb'),
  'slug is normalised to lower case');

-- No INSERT path for clients
select tests.as_user(:'uid_a');
select tests.expect_error(format('insert into public.profiles (owner_id, slug) values (%L, %L)', :'uid_a', 'sneaky-four'),
  '42501', 'authenticated cannot insert profiles');
select tests.as_user(:'uid_v');
select tests.expect_error(format('insert into public.profiles (owner_id, slug) values (%L, %L)', :'uid_v', 'sneaky-five'),
  '42501', 'visitor cannot insert profiles');

-- Visibility of the private shells
select tests.as_user(:'uid_a');
select tests.expect_count('select id from public.profiles', 1, 'owner A sees only the own shell');
select tests.as_user(:'uid_b');
select tests.expect_count('select id from public.profiles', 1, 'owner B sees only the own shell');
select tests.as_user(:'uid_v');
select tests.expect_count('select id from public.profiles', 0, 'visitor sees no private shell');
select tests.as_anon();
select tests.expect_count('select id from public.profiles', 0, 'anon sees no private shell');
select tests.as_user(:'uid_f');
select tests.expect_count('select id from public.profiles', 2, 'founder reads all shells');

-- Columns that must never reach clients
select tests.as_anon();
select tests.expect_error('select owner_id from public.profiles', '42501', 'anon cannot read owner_id');
select tests.expect_error('select draft_revision_id from public.profiles', '42501', 'anon cannot read draft_revision_id');
select tests.expect_error('select * from public.profiles', '42501', 'anon cannot select *');
select tests.as_user(:'uid_a');
select tests.expect_error('select owner_id from public.profiles', '42501', 'authenticated cannot read owner_id');
select tests.expect_error('select approved_by from public.profiles', '42501', 'authenticated cannot read approved_by');
select tests.expect_error('select * from public.profiles', '42501', 'authenticated cannot select *');

-- ===========================================================================
-- 2. Owner builds the profile draft
-- ===========================================================================
select tests.as_user(:'uid_a');
select draft_revision_id as r1 from public.profiles where id = :'pa' \gset
select tests.expect_true(format('select revision_no = 1 from public.profile_revisions where id = %L', :'r1'),
  'shell draft is revision 1');
select tests.expect_affected(
  format($q$update public.profile_revisions set name = 'Alpha Events', short_intro = 'Nights in Berlin.', public_contact = 'hello@example.test' where id = %L$q$, :'r1'),
  1, 'owner edits the draft revision');
select tests.expect_error(format('update public.profile_revisions set revision_no = 5 where id = %L', :'r1'),
  '42501', 'client cannot change revision_no');
select tests.expect_error(format('update public.profile_revisions set confirmed_at = now() where id = %L', :'r1'),
  '42501', 'client cannot confirm a revision');
select tests.expect_error(format('update public.profile_revisions set created_by = %L where id = %L', :'uid_b', :'r1'),
  '42501', 'client cannot rewrite created_by');
select tests.expect_error(format('update public.profiles set published_revision_id = %L where id = %L', :'r1', :'pa'),
  '42501', 'owner cannot set published_revision_id directly');
select tests.expect_error(format('update public.profiles set first_approved_revision_id = %L where id = %L', :'r1', :'pa'),
  '42501', 'owner cannot set the approval directly');
select tests.expect_error(format($q$update public.profiles set publication_state = 'published' where id = %L$q$, :'pa'),
  '42501', 'owner cannot flip publication_state');
select tests.expect_error(format('update public.profiles set owner_id = %L where id = %L', :'uid_b', :'pa'),
  '42501', 'owner cannot reassign the profile');

-- Media: only the uploader's own prefix, only for own parents
select tests.expect_error(format($q$insert into public.media_assets (uploader_id, private_object_path, mime_type) values (%L, 'other/x.jpg', 'image/jpeg')$q$, :'uid_a'),
  '42501', 'asset path must sit under the uploader prefix');
select tests.expect_error(format($q$insert into public.media_assets (uploader_id, private_object_path, mime_type) values (%L, %L, 'image/gif')$q$, :'uid_a', :'uid_a' || '/x.gif'),
  '23514', 'only jpeg, png and webp assets are accepted');
select tests.expect_error(format($q$insert into public.media_assets (uploader_id, private_object_path, mime_type, original_filename) values (%L, %L, 'image/png', '')$q$, :'uid_a', :'uid_a' || '/n1.png'),
  '23514', 'an empty original file name is refused');
select tests.expect_error(format($q$insert into public.media_assets (uploader_id, private_object_path, mime_type, original_filename) values (%L, %L, 'image/png', repeat('a', 121))$q$, :'uid_a', :'uid_a' || '/n2.png'),
  '23514', 'an original file name over 120 characters is refused');
select tests.expect_true(format('select tests.confirm_with_alt_is_null(%L, null)', :'pa'),
  'a profile image can be confirmed without a description');
select tests.expect_true(format('select tests.confirm_with_alt_is_null(%L, %L)', :'pa', '   '),
  'a blank description is stored as NULL');
select tests.new_profile_image_use(:'pa', false) as use_a \gset
select tests.expect_true(format('select public_object_path is null and confirmed_at is null from public.media_uses where id = %L', :'use_a'),
  'an unconfirmed image use has no public path');
select tests.expect_error(format('update public.media_uses set public_object_path = %L where id = %L', 'public/x.jpg', :'use_a'),
  '42501', 'client cannot write public_object_path');
select tests.expect_affected(format('update public.media_uses set confirmed_at = now() where id = %L', :'use_a'),
  1, 'owner confirms the media use');
select tests.as_superuser();
select tests.expect_true(format('select confirmed_by = %L and confirmed_at is not null from public.media_uses where id = %L', :'uid_a', :'use_a'),
  'confirmation is stamped with the confirming user');
select tests.expect_true(format($q$select public_object_path = 'profiles/' || profile_id || '/' || id || '.jpg' from public.media_uses where id = %L$q$, :'use_a'),
  'confirmation reserves the public path (a path, not a file)');
select tests.as_user(:'uid_a');
select tests.expect_affected(format('update public.media_uses set confirmed_by = %L where id = %L', :'uid_b', :'use_a'),
  1, 'attempt to rewrite confirmed_by is accepted but neutralised');
select tests.as_superuser();
select tests.expect_true(format('select confirmed_by = %L from public.media_uses where id = %L', :'uid_a', :'use_a'),
  'confirmed_by cannot be re-pointed');
select tests.as_superuser();
select asset_id as asset_a from public.media_uses where id = :'use_a' \gset
select tests.as_user(:'uid_b');
select tests.expect_error(format($q$insert into public.media_uses (asset_id, profile_id, role) values (%L, %L, 'profile_image')$q$, :'asset_a', :'pb'),
  '42501', 'B cannot attach A''s asset even knowing its id');
select tests.expect_count(format('select id from public.media_uses where id = %L', :'use_a'), 0, 'B cannot see A''s media use');
select tests.as_user(:'uid_a');
select tests.expect_affected(format('update public.profile_revisions set profile_image_use_id = %L where id = %L', :'use_a', :'r1'),
  1, 'owner links the image to the draft');

-- ===========================================================================
-- 3. Founder approval is bound to the exact revision
-- ===========================================================================
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pa', :'r1'),
  '42501', 'owner cannot approve (not a founder)');
select tests.as_superuser();
select draft_revision_id as rb1 from public.profiles where id = :'pb' \gset
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pb', :'rb1'),
  'DK002', 'approval refuses an incomplete revision (no image)', 'profile_image');

select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pa', gen_random_uuid()),
  'DK001', 'approval of a different revision is refused');
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pa', :'r1'),
  'DK003', 'approval needs the owner''s submission of exactly this revision');
select tests.as_superuser();
select tests.expect_true(format($q$select first_approved_revision_id is null and published_revision_id is null and publication_state = 'private' from public.profiles where id = %L$q$, :'pa'),
  'a refused approval changes nothing');

-- The owner submits r1 (consent to publish), then tries to swap the draft
-- before the founder decides. The approval stays bound to the submitted one.
select tests.as_user(:'uid_a');
select public.submit_profile_for_review(:'pa', :'r1', true, true);
select tests.expect_affected(
  format($q$insert into public.profile_revisions (profile_id, name, short_intro, public_contact, profile_image_use_id, created_by) values (%L, 'Unreviewed', 'Not seen by the founder', 'x@example.test', %L, %L)$q$, :'pa', :'use_a', :'uid_a'),
  1, 'owner creates a second revision');
select id as r2 from public.profile_revisions where profile_id = :'pa' and revision_no = 2 \gset
select tests.expect_true(format('select revision_no = 2 from public.profile_revisions where id = %L', :'r2'),
  'database assigns the next revision number');
select tests.expect_affected(format('update public.profiles set draft_revision_id = %L where id = %L', :'r2', :'pa'),
  1, 'owner points the draft at the unreviewed revision');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pa', :'r1'),
  'DK001', 'approval of the submitted revision is refused after a draft swap');
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pa', :'r2'),
  'DK003', 'an unsubmitted revision cannot be approved');
select tests.as_user(:'uid_a');
select tests.expect_affected(format('update public.profiles set draft_revision_id = %L where id = %L', :'r1', :'pa'),
  1, 'owner restores the submitted draft');
select tests.as_user(:'uid_f');
select public.approve_first_profile(:'pa', :'r1');
select tests.as_superuser();
select tests.expect_true(format('select first_approved_revision_id = %L and approved_by = %L and approved_at is not null from public.profiles where id = %L', :'r1', :'uid_f', :'pa'),
  'approval binds the exact revision and the founder');
select tests.expect_true(format($q$select published_revision_id = %L and publication_state = 'published' from public.profiles where id = %L$q$, :'r1', :'pa'),
  'approval publishes the same revision');
select tests.expect_true(format('select confirmed_by = %L and confirmed_at is not null from public.profile_revisions where id = %L', :'uid_a', :'r1'),
  'the submitting owner is the confirming user of the published revision');
select tests.expect_true(format($q$select count(*) = 4 from public.publication_audit where entity_id = %L and action in ('provision_owner','submit_for_review','approve_first','publish')$q$, :'pa'),
  'provisioning, submission, approval and publication are audited');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pa', :'r1'),
  'DK003', 'second approval is refused');

-- Self-approval: even a founder cannot approve a profile he owns.
select tests.as_superuser();
insert into public.app_roles (user_id, is_founder) values (:'uid_b', true);
select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pb', :'rb1'),
  '42501', 'founder cannot approve his own profile');
select tests.as_superuser();
delete from public.app_roles where user_id = :'uid_b';

-- ===========================================================================
-- 4. Publication: approved revision only, then ordinary publishing
-- ===========================================================================
select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.publish_profile(%L, %L, null, true, true)', :'pb', :'rb1'),
  'DK003', 'cannot publish without first approval');
select tests.expect_error(format('select public.publish_profile(%L, %L, null, true, true)', :'pa', :'r1'),
  '42501', 'B cannot publish A''s profile');
select tests.as_user(:'uid_v');
select tests.expect_error(format('select public.publish_profile(%L, %L, null, true, true)', :'pa', :'r1'),
  '42501', 'visitor cannot publish');
select tests.as_anon();
select tests.expect_error(format('select public.publish_profile(%L, %L, null, true, true)', :'pa', :'r1'),
  '42501', 'anon cannot execute publish_profile');

select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.publish_profile(%L, %L, null, true, true)', :'pa', gen_random_uuid()),
  'DK001', 'stale draft expectation is refused');

-- First publication is no longer an owner action: approval already did it.
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.publish_profile(%L, %L, null, true, true)', :'pa', :'r1'),
  'DK001', 'the owner cannot repeat the first publication');
select tests.expect_error(format('select public.publish_profile(%L, %L, %L, true, true)', :'pa', :'r1', gen_random_uuid()),
  'DK001', 'wrong published expectation is refused');

select tests.as_anon();
select tests.expect_count('select id from public.public_profiles', 1, 'anon sees the published profile');
select tests.expect_true($q$select name = 'Alpha Events' from public.public_profiles where slug = 'owner-a'$q$,
  'public view shows the approved revision');
select tests.expect_count(format('select id from public.profile_revisions where id = %L', :'r1'), 1,
  'anon reads the published revision directly');
select tests.expect_count(format('select id from public.profile_revisions where id = %L', :'r2'), 0,
  'anon cannot read the draft revision');
select tests.as_user(:'uid_b');
select tests.expect_count(format('select id from public.profile_revisions where id = %L', :'r2'), 0,
  'B cannot read A''s draft revision');

-- Published revisions are frozen; drafts stay editable and private.
select tests.as_user(:'uid_a');
select tests.expect_affected(format($q$update public.profile_revisions set name = 'Changed' where id = %L$q$, :'r1'),
  0, 'owner cannot edit the published revision');
select tests.expect_affected(format($q$update public.profile_revisions set name = 'Alpha Events Reloaded' where id = %L$q$, :'r2'),
  1, 'owner can still edit the draft');
select tests.as_anon();
select tests.expect_true($q$select name = 'Alpha Events' from public.public_profiles where slug = 'owner-a'$q$,
  'draft edits stay invisible to the public');
select tests.as_superuser();
select tests.expect_error(format($q$update public.profile_revisions set name = 'Changed' where id = %L$q$, :'r1'),
  '55000', 'trigger freezes the published revision even for the table owner');
select tests.expect_error(format('delete from public.profile_revisions where id = %L', :'r1'),
  '55000', 'published revision cannot be deleted');
select tests.expect_error(format('update public.profiles set first_approved_revision_id = %L where id = %L', :'r2', :'pa'),
  '55000', 'first approval cannot be re-pointed');
select tests.expect_error(format('update public.profiles set approved_by = %L where id = %L', :'uid_a', :'pa'),
  '55000', 'approver cannot be rewritten');
select tests.expect_true(format('select confirmed_by = %L and confirmed_at is not null from public.profile_revisions where id = %L', :'uid_a', :'r1'),
  'publishing stamped the owner as confirming user');

-- Later publication needs no new founder approval.
select tests.as_user(:'uid_a');
select tests.expect_affected(format('update public.profiles set draft_revision_id = %L where id = %L', :'r2', :'pa'),
  1, 'owner selects the next draft');
select tests.expect_error(format('select public.publish_profile(%L, %L, null, true, true)', :'pa', :'r2'),
  'DK001', 'stale published expectation is refused');
select public.publish_profile(:'pa', :'r2', :'r1', true, true);
select tests.as_anon();
select tests.expect_true($q$select name = 'Alpha Events Reloaded' from public.public_profiles where slug = 'owner-a'$q$,
  'second revision goes live without a new approval');
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.publish_profile(%L, %L, %L, true, true)', :'pa', :'r2', :'r2'),
  'DK003', 'publishing the live revision again is refused');

-- ===========================================================================
-- 5. Events: creation, answer states, constraints
-- ===========================================================================
select tests.as_user(:'uid_b');
select tests.expect_error(format($q$insert into public.events (organizer_id, slug) values (%L, 'foreign-event')$q$, :'pa'),
  '42501', 'B cannot create an event for A''s profile');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$insert into public.events (organizer_id, slug, publication_state) values (%L, 'preset-state', 'published')$q$, :'pa'),
  '42501', 'client cannot preset publication_state');
select tests.expect_error(format($q$insert into public.events (organizer_id, slug, state_version) values (%L, 'preset-version', 5)$q$, :'pa'),
  '42501', 'client cannot preset state_version');
select tests.expect_error(format($q$insert into public.events (organizer_id, slug) values (%L, 'Bad_Slug')$q$, :'pa'),
  '23514', 'event slug format is enforced');
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'summer-opening')$q$, :'pa'),
  1, 'owner creates an event shell');
select id as e1 from public.events where slug = 'summer-opening' \gset
select tests.new_event_image_use(:'e1') as use_e1 \gset

select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":null}'),
  '23514', 'provided price needs a model');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"fixed"}'),
  '23514', 'fixed price needs an amount');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"unknown"}'),
  '23514', 'a provided price cannot be unknown');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_model":"free"}'),
  '23514', 'unknown price state cannot carry the free model');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_amount_minor":0}'),
  '23514', 'unknown price is never 0');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"unanswered","price_model":"free"}'),
  '23514', 'unanswered price cannot carry a value');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"title":"   "}'),
  '23514', 'provided title cannot be blank');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"title_state":"unanswered"}'),
  '23514', 'unanswered title cannot carry text');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"start_at":null}'),
  '23514', 'provided start needs a value');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"end_state":"provided"}'),
  '23514', 'provided end needs a value');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"end_state":"provided","end_at":"2027-06-05 18:00:00+02"}'),
  '23514', 'end must be after start');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"timezone":"UTC"}'),
  '23514', 'timezone is fixed to Europe/Berlin');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"country_code":"de"}'),
  '23514', 'country code must be upper case ISO');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"atmosphere_tags":"{a,b,c,d}"}'),
  '23514', 'more than three atmosphere tags are refused (P04)');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"atmosphere_tags":"{}"}'),
  '23514', 'provided atmosphere needs tags or a description');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"access_routes":[]}'),
  '23514', 'provided access needs a route');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"access_routes":[{"kind":"teleport"}]}'),
  '23514', 'access route kind must be a known kind');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"access_routes":[{"url":"x"}]}'),
  '23514', 'access route needs a kind');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"access_routes":["walk_in"]}'),
  '23514', 'access route must be an object');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"revision_no":9}'),
  '42501', 'client cannot choose revision_no');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"confirmed_at":"2027-01-01"}'),
  '42501', 'client cannot insert a confirmed revision');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', jsonb_build_object('created_by', :'uid_b')::text),
  '42501', 'client cannot forge created_by');
select tests.expect_error(format('select tests.ev_insert(%L, %L)', :'e1', :'use_a'),
  '23503', 'an event cannot use another entity''s media use');
select tests.as_user(:'uid_b');
select tests.expect_error(format('select tests.ev_insert(%L, %L)', :'e1', :'use_e1'),
  '42501', 'B cannot add revisions to A''s event');

-- P03: an own atmosphere description alone satisfies the requirement.
select tests.as_user(:'uid_a');
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"atmosphere_tags":"{}","atmosphere_description":"Quiet and dark"}'),
  'own atmosphere description is valid without tags (P03)');
-- Unknown price is a valid, deliberate answer (P07).
select tests.ev_insert(:'e1', :'use_e1') as ev1 \gset
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'ev1', :'e1'),
  1, 'owner selects the event draft');

-- Event steps (Slice 5): a place that is not answered yet may hold what was
-- typed; an answered place still needs name and address, the other states stay
-- empty, and a provided place without a city is a gap.
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"place_state":"unanswered","place_name":"Nebenraum","address_line":null,"postal_code":null,"city":null}'),
  'a place that is not answered yet may hold a name only');
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"place_state":"unanswered","place_name":null,"address_line":"Hinterhof 4","postal_code":"10997","city":"Berlin"}'),
  'a place that is not answered yet may hold the address without a name');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"place_state":"provided","address_line":null}'),
  '23514', 'an answered place needs an address');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"place_state":"provided","place_name":"  "}'),
  '23514', 'an answered place needs a name');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"place_state":"unknown","place_name":"Nebenraum","address_line":null,"postal_code":null,"city":null}'),
  '23514', 'an unknown place holds no values');
select tests.ev_insert(:'e1', :'use_e1', '{"city":null}') as ev_nocity \gset
select tests.ev_insert(:'e1', :'use_e1', '{"place_state":"unanswered","place_name":"Nebenraum","address_line":null,"postal_code":null,"city":null}') as ev_partial \gset
select tests.as_superuser();
select tests.expect_true(format($q$select 'place' = any (app_private.event_gaps(%L))$q$, :'ev_nocity'),
  'a provided place without a city is a gap');
select tests.expect_true(format($q$select 'place' = any (app_private.event_gaps(%L))$q$, :'ev_partial'),
  'a partial place is a gap');
select tests.expect_true(format($q$select not ('place' = any (app_private.event_gaps(%L)))$q$, :'ev1'),
  'a complete place with a city is no gap');
select tests.as_user(:'uid_a');

-- Price forms (Slice 6): range, from-price, donation, minimum donation, and
-- the fee answer. Unknown never becomes free, 0 or "no fees".
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"range","price_amount_minor":800,"price_max_amount_minor":1500}'),
  'a price range holds a lower and a higher amount');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"range","price_amount_minor":1500,"price_max_amount_minor":1500}'),
  '23514', 'a price range needs a higher upper end');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"range","price_amount_minor":800}'),
  '23514', 'a price range needs the upper end');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"fixed","price_amount_minor":800,"price_max_amount_minor":1500}'),
  '23514', 'a fixed price has no upper end');
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"from_price","price_amount_minor":1000}'),
  'a from-price holds one amount');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"from_price"}'),
  '23514', 'a from-price needs an amount');
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"min_donation","price_amount_minor":500}'),
  'a minimum donation holds one amount');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"min_donation","price_amount_minor":0}'),
  '23514', 'a minimum donation is never 0');
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"donation"}'),
  'a donation needs no amount');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"donation","price_amount_minor":500}'),
  '23514', 'a donation holds no amount');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"unknown","price_model":"unknown","price_max_amount_minor":1500}'),
  '23514', 'an unknown price holds no upper end');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"unanswered","price_model":null,"price_max_amount_minor":1500}'),
  '23514', 'an unanswered price holds no upper end');
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"fixed","price_amount_minor":1200,"price_fee_model":"included"}'),
  'a money price can say that fees are included');
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"range","price_amount_minor":800,"price_max_amount_minor":1500,"price_fee_model":"unknown"}'),
  'a money price can say that fees are unknown');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"provided","price_model":"free","price_fee_model":"included"}'),
  '23514', 'a free price carries no fee answer');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"price_state":"unknown","price_model":"unknown","price_fee_model":"unknown"}'),
  '23514', 'an unknown price carries no fee answer');

-- Step 7 "Mehr zum Abend": the blocks live in one jsonb column. NULL = never
-- saved, an object = the blocks that are there. Only the shape and the size
-- are checked by the database.
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"modules":null}'),
  'modules may be NULL (step never saved)');
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"modules":{}}'),
  'modules may be an empty object (every block removed)');
select tests.expect_ok(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"modules":{"entry_age":{"doors_at":"21:30","age_rule":"minimum","min_age":18},"music":{"precision":null,"genres":["jazz"]}}}'),
  'modules with known blocks are accepted');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"modules":[]}'),
  '23514', 'modules must be an object, not an array');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"modules":5}'),
  '23514', 'modules must be an object, not a number');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"modules":{"secret_block":{}}}'),
  '23514', 'modules refuses an unknown block key');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', '{"modules":{"music":"jazz"}}'),
  '23514', 'a block of modules must be an object');
select tests.expect_error(format('select tests.ev_insert(%L, %L, %L)', :'e1', :'use_e1', jsonb_build_object('modules', jsonb_build_object('participants', jsonb_build_object('text', repeat('x', 7000))))::text),
  '23514', 'modules refuses a value over 6000 bytes');

-- Event image confirmation (Slice 4): the description is optional (Slice 5)
-- and the database reserves events/<event id>/<use id>.<ext>. A path, not a file.
select tests.expect_true(format('select tests.confirm_event_image_with_alt_is_null(%L, null)', :'e1'),
  'an event image can be confirmed without a description');
select tests.expect_true(format('select tests.confirm_event_image_with_alt_is_null(%L, %L)', :'e1', E' \n '),
  'a blank event image description is stored as NULL');
select tests.new_event_image_use(:'e1', false) as use_e3 \gset
select tests.expect_true(format('select public_object_path is null and confirmed_at is null from public.media_uses where id = %L', :'use_e3'),
  'an unconfirmed event image use has no public path');
select tests.expect_error(format('update public.media_uses set public_object_path = %L where id = %L', 'events/x.jpg', :'use_e3'),
  '42501', 'client cannot write public_object_path of an event image');
select tests.as_user(:'uid_b');
select tests.expect_affected(format('update public.media_uses set confirmed_at = now() where id = %L', :'use_e3'),
  0, 'B cannot confirm A''s event image use');
select tests.as_user(:'uid_a');
select tests.expect_affected(format('update public.media_uses set confirmed_at = now() where id = %L', :'use_e3'),
  1, 'A confirms the event image use');
select tests.new_event_image_use_mime(:'e1', 'image/webp') as use_e4 \gset
select tests.as_superuser();
select tests.expect_true(format($q$select public_object_path = 'events/' || event_id || '/' || id || '.jpg' and confirmed_by = %L from public.media_uses where id = %L$q$, :'uid_a', :'use_e3'),
  'confirming an event image reserves events/<event>/<use>.jpg and stamps the user');
select tests.expect_true(format($q$select public_object_path like 'events/%%.webp' from public.media_uses where id = %L$q$, :'use_e4'),
  'the reserved event path carries the extension of the asset type');
select public_object_path as ppe3 from public.media_uses where id = :'use_e3' \gset
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppe3'),
  '42501', 'an event image path cannot be written before the event is published');

-- ===========================================================================
-- 6. Event approval, publication, privacy of drafts, status-only cancellation
-- ===========================================================================
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 0, 'scheduled')$q$, :'e1', :'ev1'),
  '22023', 'a profile-approved event needs both declarations to be published by its owner');
-- Confirming the image reserves a path (Slice 4). Clear it to model an event
-- whose image has no public path yet.
select tests.as_superuser();
update public.media_uses set public_object_path = null where id = :'use_e1';
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.approve_first_event(%L, %L)', :'e1', :'ev1'),
  'DK002', 'event approval refuses a missing public image', 'event_image');
select tests.as_superuser();
update public.media_uses set public_object_path = 'public/events/' || id where id = :'use_e1';

select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.approve_first_event(%L, %L)', :'e1', :'ev1'),
  '42501', 'owner cannot approve the own event');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.approve_first_event(%L, %L)', :'e1', gen_random_uuid()),
  'DK001', 'event approval of a different revision is refused');
select public.approve_first_event(:'e1', :'ev1');

-- A founder who owns the organizer still cannot approve (checked before state).
select tests.as_superuser();
insert into public.app_roles (user_id, is_founder) values (:'uid_a', true);
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.approve_first_event(%L, %L)', :'e1', :'ev1'),
  '42501', 'founder cannot approve an event of his own organizer');
select tests.as_superuser();
delete from public.app_roles where user_id = :'uid_a';

-- Attack: swap the draft after approval.
select tests.as_user(:'uid_a');
select tests.ev_insert(:'e1', :'use_e1', '{"title":"Sneaky"}') as ev_bad \gset
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'ev_bad', :'e1'),
  1, 'owner points the event draft at an unreviewed revision');
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 0, 'scheduled')$q$, :'e1', :'ev_bad'),
  'DK001', 'unreviewed event revision cannot be first-published');
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'ev1', :'e1'),
  1, 'owner restores the approved event draft');
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 7, 'scheduled')$q$, :'e1', :'ev1'),
  'DK001', 'stale state_version is refused');
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 0, 'rescheduled')$q$, :'e1', :'ev1'),
  'DK001', 'wrong expected status is refused');

select public.publish_event(:'e1', :'ev1', null, 0, 'scheduled', true, true);

select tests.as_superuser();
select tests.expect_true(format($q$select state_version = 1 and public_status = 'scheduled' and published_revision_id = %L from public.events where id = %L$q$, :'ev1', :'e1'),
  'publishing bumps state_version');
select tests.as_anon();
select tests.expect_count('select id from public.public_events', 1, 'anon sees the published event');
select tests.expect_true($q$select price_state = 'unknown' and price_model = 'unknown' and price_amount_minor is null and end_at is null from public.public_events where slug = 'summer-opening'$q$,
  'unknown price and unknown end stay unknown publicly (P07, P12)');
select tests.expect_true($q$select modules = '{"visit_mode": {"mode": "unknown", "window_from": null, "window_to": null, "short_visit": null}}'::jsonb from public.public_events where slug = 'summer-opening'$q$,
  'public view shows the designed blocks of "Mehr zum Abend" and leaves the free-text blocks out');

-- A private change stays private.
select tests.as_user(:'uid_a');
select tests.ev_insert(:'e1', :'use_e1', '{"title":"Renamed privately"}') as ev2 \gset
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'ev2', :'e1'),
  1, 'owner prepares a private change');
select tests.as_anon();
select tests.expect_true($q$select title = 'Summer Opening' from public.public_events where slug = 'summer-opening'$q$,
  'private event change is not public');
select tests.expect_count(format('select id from public.event_revisions where id = %L', :'ev2'), 0,
  'anon cannot read the draft event revision');

-- Cancellation changes status only.
select tests.as_user(:'uid_b');
select tests.expect_error(format($q$select public.cancel_event(%L, %L, 1, 'scheduled')$q$, :'e1', :'ev1'),
  '42501', 'B cannot cancel A''s event');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$select public.cancel_event(%L, %L, 0, 'scheduled')$q$, :'e1', :'ev1'),
  'DK001', 'cancellation with a stale version is refused');
select tests.expect_error(format($q$select public.cancel_event(%L, %L, 1, 'scheduled')$q$, :'e1', gen_random_uuid()),
  'DK001', 'cancellation of a different published revision is refused');
select tests.expect_error(format($q$select public.cancel_event(%L, %L, 1, 'rescheduled')$q$, :'e1', :'ev1'),
  'DK001', 'cancellation with the wrong status is refused');
select tests.expect_error(format($q$update public.events set public_status = 'cancelled' where id = %L$q$, :'e1'),
  '42501', 'client cannot set public_status directly');
select public.cancel_event(:'e1', :'ev1', 1, 'scheduled');

select tests.as_superuser();
select tests.expect_true(format($q$select public_status = 'cancelled' and published_revision_id = %L and draft_revision_id = %L and state_version = 2 and cancelled_by = %L and cancelled_at is not null from public.events where id = %L$q$, :'ev1', :'ev2', :'uid_a', :'e1'),
  'cancel_event changes status only and leaves both revisions untouched (P23)');
select tests.as_anon();
select tests.expect_true($q$select public_status = 'cancelled' and title = 'Summer Opening' from public.public_events where slug = 'summer-opening'$q$,
  'cancelled event shows the old public text, not the private draft');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$select public.publish_event(%L, %L, %L, 2, 'cancelled')$q$, :'e1', :'ev2', :'ev1'),
  'DK003', 'a cancelled event cannot be published again');
select tests.expect_error(format($q$select public.cancel_event(%L, %L, 2, 'cancelled')$q$, :'e1', :'ev1'),
  'DK003', 'a cancelled event cannot be cancelled twice');
select tests.expect_error(format($q$select public.reschedule_event(%L, %L, %L, 2, 'cancelled')$q$, :'e1', :'ev2', :'ev1'),
  'DK003', 'a cancelled event cannot be rescheduled');

-- Rescheduling: a second event goes through the real approval path first.
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'second-night')$q$, :'pa'),
  1, 'owner creates a second event');
select id as e2 from public.events where slug = 'second-night' \gset
select tests.new_event_image_use(:'e2') as use_e2 \gset
select tests.ev_insert(:'e2', :'use_e2') as evs1 \gset
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evs1', :'e2'),
  'owner selects the second event draft');
select tests.as_superuser();
update public.media_uses set public_object_path = 'public/events/' || id where id = :'use_e2';
select tests.as_user(:'uid_f');
select public.approve_first_event(:'e2', :'evs1');
select tests.as_user(:'uid_a');
select public.publish_event(:'e2', :'evs1', null, 0, 'scheduled', true, true);
select tests.ev_insert(:'e2', :'use_e2') as evs_same \gset
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evs_same', :'e2'),
  'owner prepares an unchanged draft');
select tests.expect_error(format($q$select public.reschedule_event(%L, %L, %L, 1, 'scheduled')$q$, :'e2', :'evs_same', :'evs1'),
  'DK003', 'reschedule needs a changed start time');
select tests.ev_insert(:'e2', :'use_e2', '{"start_at":"2027-06-06 19:00:00+02"}') as evs2 \gset
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evs2', :'e2'),
  'owner prepares the new start');
select tests.expect_error(format($q$select public.reschedule_event(%L, %L, %L, 0, 'scheduled')$q$, :'e2', :'evs2', :'evs1'),
  'DK001', 'reschedule with a stale version is refused');
select public.reschedule_event(:'e2', :'evs2', :'evs1', 1, 'scheduled');
select tests.as_superuser();
select tests.expect_true(format($q$select public_status = 'rescheduled' and published_revision_id = %L and state_version = 2 from public.events where id = %L$q$, :'evs2', :'e2'),
  'reschedule publishes the new revision and marks the status');
select tests.as_anon();
select tests.expect_true($q$select start_at = '2027-06-06 19:00:00+02'::timestamptz and public_status = 'rescheduled' from public.public_events where slug = 'second-night'$q$,
  'public view shows the new start');
select tests.as_superuser();
select tests.expect_true(format($q$select e.previous_start_at = r.start_at from public.events e, public.event_revisions r where e.id = %L and r.id = %L$q$, :'e2', :'evs1'),
  'rescheduling remembers the start it replaced');
select tests.as_anon();
select tests.expect_true($q$select previous_start_at is not null and previous_start_at <> start_at from public.public_events where slug = 'second-night'$q$,
  'public view shows the date a rescheduled event replaced');

-- The copy of a revision (rescheduling) carries the blocks of step 7 over.
select tests.as_user(:'uid_a');
select tests.ev_insert(:'e2', :'use_e2', '{"modules":{"music":{"precision":"Dub","genres":["jazz"]}}}') as evm \gset
select tests.as_superuser();
select app_private.copy_event_revision(:'evm', '2027-07-01 19:00:00+02', null, :'uid_a', null) as evcopy \gset
select tests.expect_true(format($q$select modules = '{"music":{"precision":"Dub","genres":["jazz"]}}'::jsonb from public.event_revisions where id = %L$q$, :'evcopy'),
  'copying a revision keeps the blocks of "Mehr zum Abend"');

-- Postponing without a date: status only, a replacement date can follow.
select tests.as_user(:'uid_b');
select tests.expect_error(format($q$select public.postpone_event(%L, %L, 2, 'rescheduled')$q$, :'e2', :'evs2'),
  '42501', 'B cannot postpone A''s event');
select tests.as_user(:'uid_a');
select tests.ev_insert(:'e2', :'use_e2', '{"title":"Private rename"}') as evs3 \gset
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evs3', :'e2'),
  'owner prepares a private change before postponing');
select tests.expect_error(format($q$select public.postpone_event(%L, %L, 1, 'rescheduled')$q$, :'e2', :'evs2'),
  'DK001', 'postponing with a stale version is refused');
select tests.expect_error(format($q$select public.postpone_event(%L, %L, 2, 'scheduled')$q$, :'e2', :'evs2'),
  'DK001', 'postponing with the wrong status is refused');
select tests.expect_error(format($q$select public.postpone_event(%L, %L, 2, 'rescheduled')$q$, :'e2', gen_random_uuid()),
  'DK001', 'postponing a different published revision is refused');
select public.postpone_event(:'e2', :'evs2', 2, 'rescheduled');
select tests.as_superuser();
select tests.expect_true(format($q$select public_status = 'postponed_undated' and published_revision_id = %L and draft_revision_id = %L and state_version = 3 from public.events where id = %L$q$, :'evs2', :'evs3', :'e2'),
  'postpone_event changes status only and leaves both revisions untouched');
select tests.expect_true(format($q$select count(*) = 1 from public.publication_audit where entity_id = %L and action = 'postpone' and revision_id = %L$q$, :'e2', :'evs2'),
  'postponing is audited');
select tests.as_anon();
select tests.expect_true($q$select public_status = 'postponed_undated' and title <> 'Private rename' from public.public_events where slug = 'second-night'$q$,
  'public view shows the status and not the private draft');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$select public.postpone_event(%L, %L, 3, 'postponed_undated')$q$, :'e2', :'evs2'),
  'DK003', 'an already postponed event cannot be postponed again');
select tests.ev_insert(:'e2', :'use_e2', '{"start_at":"2027-07-10 19:00:00+02"}') as evs4 \gset
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evs4', :'e2'),
  'owner prepares a replacement date');
select public.reschedule_event(:'e2', :'evs4', :'evs2', 3, 'postponed_undated');
select tests.as_superuser();
select tests.expect_true(format($q$select public_status = 'rescheduled' and published_revision_id = %L and state_version = 4 from public.events where id = %L$q$, :'evs4', :'e2'),
  'a replacement date can be published after postponing');
select tests.as_anon();
select tests.expect_true($q$select start_at = '2027-07-10 19:00:00+02'::timestamptz and public_status = 'rescheduled' from public.public_events where slug = 'second-night'$q$,
  'public view shows the replacement date');
select tests.expect_true($q$select previous_start_at = '2027-06-06 19:00:00+02'::timestamptz from public.public_events where slug = 'second-night'$q$,
  'a replacement after postponing remembers the date that was postponed');

-- A cancelled event can neither be postponed nor rescheduled.
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$select public.postpone_event(%L, %L, 2, 'cancelled')$q$, :'e1', :'ev1'),
  'DK003', 'a cancelled event cannot be postponed');

-- Rescheduling that changes the date only: the public revision is a copy of the
-- live one, the private draft keeps its other changes and takes over the date.
select tests.as_user(:'uid_a');
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'third-night')$q$, :'pa'),
  1, 'owner creates a third event');
select id as e3 from public.events where slug = 'third-night' \gset
select tests.new_event_image_use(:'e3') as use_e3 \gset
select tests.ev_insert(:'e3', :'use_e3', '{"title":"Third Night"}') as evt1 \gset
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evt1', :'e3'),
  'owner selects the third event draft');
select tests.as_superuser();
update public.media_uses set public_object_path = 'public/events/' || id where id = :'use_e3';
select tests.as_user(:'uid_f');
select public.approve_first_event(:'e3', :'evt1');
select tests.as_user(:'uid_a');
select public.publish_event(:'e3', :'evt1', null, 0, 'scheduled', true, true);
select tests.ev_insert(:'e3', :'use_e3', '{"title":"Private Title","description":"Private text."}') as evt2 \gset
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evt2', :'e3'),
  'owner has a private draft with other changes');

select tests.as_user(:'uid_b');
select tests.expect_error(format($q$select public.reschedule_event_date(%L, %L, 1, 'scheduled', '2027-08-01 20:00:00+02', null)$q$, :'e3', :'evt1'),
  '42501', 'B cannot reschedule A''s event');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$select public.reschedule_event_date(%L, %L, 0, 'scheduled', '2027-08-01 20:00:00+02', null)$q$, :'e3', :'evt1'),
  'DK001', 'date change with a stale version is refused');
select tests.expect_error(format($q$select public.reschedule_event_date(%L, %L, 1, 'rescheduled', '2027-08-01 20:00:00+02', null)$q$, :'e3', :'evt1'),
  'DK001', 'date change with the wrong status is refused');
select tests.expect_error(format($q$select public.reschedule_event_date(%L, %L, 1, 'scheduled', '2027-08-01 20:00:00+02', null)$q$, :'e3', gen_random_uuid()),
  'DK001', 'date change against another published revision is refused');
select tests.expect_error(format($q$select public.reschedule_event_date(%L, %L, 1, 'scheduled', '2027-06-05 19:00:00+02', null)$q$, :'e3', :'evt1'),
  'DK003', 'the new start must differ from the current one');
select tests.expect_error(format($q$select public.reschedule_event_date(%L, %L, 1, 'scheduled', null, null)$q$, :'e3', :'evt1'),
  '22023', 'a new start is required');
select tests.expect_error(format($q$select public.reschedule_event_date(%L, %L, 1, 'scheduled', '2027-08-01 20:00:00+02', '2027-08-01 19:00:00+02')$q$, :'e3', :'evt1'),
  '22023', 'the end must be after the start');
select tests.expect_error(format($q$select public.reschedule_event_date(%L, %L, 2, 'cancelled', '2027-08-01 20:00:00+02', null)$q$, :'e1', :'ev1'),
  'DK003', 'a cancelled event cannot get a new date');

select public.reschedule_event_date(:'e3', :'evt1', 1, 'scheduled', '2027-08-01 20:00:00+02', '2027-08-02 02:00:00+02');
select tests.as_superuser();
select published_revision_id as evt3 from public.events where id = :'e3' \gset
select tests.expect_true(format($q$select public_status = 'rescheduled' and state_version = 2 and published_revision_id not in (%L, %L) and draft_revision_id = %L from public.events where id = %L$q$, :'evt1', :'evt2', :'evt2', :'e3'),
  'the date change publishes a new revision and leaves the draft pointer');
select tests.expect_true(format($q$select title = 'Third Night' and description = 'A first night.' and start_at = '2027-08-01 20:00:00+02' and end_at = '2027-08-02 02:00:00+02' and end_state = 'provided' and confirmed_at is not null and confirmed_by = %L and event_image_use_id = %L from public.event_revisions where id = %L$q$, :'uid_a', :'use_e3', :'evt3'),
  'the new public revision is the live text with the new date, confirmed by the owner');
select tests.expect_true(format($q$select (to_jsonb(a) - array['id','revision_no','content_version','created_at','confirmed_at','confirmed_by','start_at','end_at','end_state']) = (to_jsonb(b) - array['id','revision_no','content_version','created_at','confirmed_at','confirmed_by','start_at','end_at','end_state']) from public.event_revisions a, public.event_revisions b where a.id = %L and b.id = %L$q$, :'evt1', :'evt3'),
  'the copy changes nothing but the date (every other column equal)');
select tests.expect_true(format($q$select title = 'Private Title' and description = 'Private text.' and start_at = '2027-08-01 20:00:00+02' and end_at = '2027-08-02 02:00:00+02' from public.event_revisions where id = %L$q$, :'evt2'),
  'the private draft keeps its changes and takes over the date');
select tests.expect_true(format($q$select start_at = '2027-06-05 19:00:00+02' from public.event_revisions where id = %L$q$, :'evt1'),
  'the earlier public revision stays as it was');
select tests.expect_true(format($q$select count(*) = 1 from public.publication_audit where entity_id = %L and action = 'reschedule' and revision_id = %L$q$, :'e3', :'evt3'),
  'the date change is audited');
select tests.as_anon();
select tests.expect_true($q$select title = 'Third Night' and description = 'A first night.' and start_at = '2027-08-01 20:00:00+02' and end_at = '2027-08-02 02:00:00+02' and public_status = 'rescheduled' from public.public_events where slug = 'third-night'$q$,
  'public view shows the new date and not the private text');

-- From "new date follows", without an end.
select tests.as_user(:'uid_a');
select public.postpone_event(:'e3', :'evt3', 2, 'rescheduled');
select public.reschedule_event_date(:'e3', :'evt3', 3, 'postponed_undated', '2027-09-01 20:00:00+02', null);
select tests.as_superuser();
select published_revision_id as evt4 from public.events where id = :'e3' \gset
select tests.expect_true(format($q$select public_status = 'rescheduled' and state_version = 4 from public.events where id = %L$q$, :'e3'),
  'a replacement date works after postponing');
select tests.expect_true(format($q$select start_at = '2027-09-01 20:00:00+02' and end_at is null and end_state = 'unknown' from public.event_revisions where id = %L$q$, :'evt4'),
  'no end stays an unknown end');
select tests.expect_true(format($q$select start_at = '2027-09-01 20:00:00+02' and end_at is null and end_state = 'unknown' and title = 'Private Title' from public.event_revisions where id = %L$q$, :'evt2'),
  'the draft takes over the missing end as well');

-- A draft that is the live revision moves to the new revision.
select tests.as_user(:'uid_a');
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evt4', :'e3'),
  'owner points the draft at the live revision');
select public.reschedule_event_date(:'e3', :'evt4', 4, 'rescheduled', '2027-10-01 20:00:00+02', null);
select tests.as_superuser();
select tests.expect_true(format($q$select draft_revision_id = published_revision_id and draft_revision_id <> %L from public.events where id = %L$q$, :'evt4', :'e3'),
  'a draft equal to the live revision follows the new live revision');

-- A frozen draft is copied, never edited.
select published_revision_id as evt5 from public.events where id = :'e3' \gset
select tests.as_user(:'uid_a');
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evt1', :'e3'),
  'owner points the draft at an old confirmed revision');
select public.reschedule_event_date(:'e3', :'evt5', 5, 'rescheduled', '2027-11-01 20:00:00+01', null);
select tests.as_superuser();
select tests.expect_true(format($q$select e.draft_revision_id not in (%L, e.published_revision_id) and r.confirmed_at is null and r.start_at = '2027-11-01 20:00:00+01' and r.title = 'Third Night' from public.events e join public.event_revisions r on r.id = e.draft_revision_id where e.id = %L$q$, :'evt1', :'e3'),
  'a frozen draft becomes a new unconfirmed copy with the new date');
select tests.expect_true(format($q$select start_at = '2027-06-05 19:00:00+02' from public.event_revisions where id = %L$q$, :'evt1'),
  'the frozen revision itself is untouched');

-- Reopening a cancelled event with a new date (EVV-06): the public revision is
-- a copy of the live one with the new date, the cancellation is lifted, the
-- private draft keeps its other changes and takes over the date.
select tests.as_user(:'uid_a');
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'fourth-night')$q$, :'pa'),
  1, 'owner creates a fourth event');
select id as e4 from public.events where slug = 'fourth-night' \gset
select tests.new_event_image_use(:'e4') as use_e4 \gset
select tests.ev_insert(:'e4', :'use_e4', '{"title":"Fourth Night"}') as evq1 \gset
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evq1', :'e4'),
  'owner selects the fourth event draft');
select tests.as_superuser();
update public.media_uses set public_object_path = 'public/events/' || id where id = :'use_e4';
select tests.as_user(:'uid_f');
select public.approve_first_event(:'e4', :'evq1');
select tests.as_user(:'uid_a');
select public.publish_event(:'e4', :'evq1', null, 0, 'scheduled', true, true);
select tests.ev_insert(:'e4', :'use_e4', '{"title":"Private Fourth","description":"Private text."}') as evq2 \gset
select tests.expect_ok(format('update public.events set draft_revision_id = %L where id = %L', :'evq2', :'e4'),
  'owner has a private draft with other changes');

select tests.expect_error(format($q$select public.reopen_event(%L, %L, 1, 'scheduled', '2027-12-01 20:00:00+01', null)$q$, :'e4', :'evq1'),
  'DK003', 'a live event that is not cancelled cannot be reopened');
select public.cancel_event(:'e4', :'evq1', 1, 'scheduled');

select tests.as_user(:'uid_b');
select tests.expect_error(format($q$select public.reopen_event(%L, %L, 2, 'cancelled', '2027-12-01 20:00:00+01', null)$q$, :'e4', :'evq1'),
  '42501', 'B cannot reopen A''s event');
select tests.as_anon();
select tests.expect_error(format($q$select public.reopen_event(%L, %L, 2, 'cancelled', '2027-12-01 20:00:00+01', null)$q$, :'e4', :'evq1'),
  '42501', 'anon cannot call reopen_event');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$select public.reopen_event(%L, %L, 1, 'cancelled', '2027-12-01 20:00:00+01', null)$q$, :'e4', :'evq1'),
  'DK001', 'reopening with a stale version is refused');
select tests.expect_error(format($q$select public.reopen_event(%L, %L, 2, 'scheduled', '2027-12-01 20:00:00+01', null)$q$, :'e4', :'evq1'),
  'DK001', 'reopening with the wrong status is refused');
select tests.expect_error(format($q$select public.reopen_event(%L, %L, 2, 'cancelled', '2027-12-01 20:00:00+01', null)$q$, :'e4', gen_random_uuid()),
  'DK001', 'reopening against another published revision is refused');
select tests.expect_error(format($q$select public.reopen_event(%L, %L, 2, 'cancelled', null, null)$q$, :'e4', :'evq1'),
  '22023', 'a new start is required');
select tests.expect_error(format($q$select public.reopen_event(%L, %L, 2, 'cancelled', '2027-12-01 20:00:00+01', '2027-12-01 19:00:00+01')$q$, :'e4', :'evq1'),
  '22023', 'the end must be after the start');
select tests.as_superuser();
select tests.expect_true(format($q$select public_status = 'cancelled' and cancelled_at is not null and state_version = 2 from public.events where id = %L$q$, :'e4'),
  'refused calls leave the cancelled event as it was');

select tests.as_user(:'uid_a');
select public.reopen_event(:'e4', :'evq1', 2, 'cancelled', '2027-12-01 20:00:00+01', '2027-12-02 02:00:00+01');
select tests.as_superuser();
select published_revision_id as evq3 from public.events where id = :'e4' \gset
select tests.expect_true(format($q$select public_status = 'rescheduled' and cancelled_at is null and cancelled_by is null and state_version = 3 and published_revision_id not in (%L, %L) and draft_revision_id = %L from public.events where id = %L$q$, :'evq1', :'evq2', :'evq2', :'e4'),
  'reopening lifts the cancellation, publishes a new revision and leaves the draft pointer');
select tests.expect_true(format($q$select (to_jsonb(a) - array['id','revision_no','content_version','created_at','confirmed_at','confirmed_by','start_at','end_at','end_state']) = (to_jsonb(b) - array['id','revision_no','content_version','created_at','confirmed_at','confirmed_by','start_at','end_at','end_state']) and b.start_at = '2027-12-01 20:00:00+01' and b.end_at = '2027-12-02 02:00:00+01' and b.confirmed_by = %L from public.event_revisions a, public.event_revisions b where a.id = %L and b.id = %L$q$, :'uid_a', :'evq1', :'evq3'),
  'the new public revision is the live one with the new date, confirmed by the owner');
select tests.expect_true(format($q$select title = 'Private Fourth' and description = 'Private text.' and start_at = '2027-12-01 20:00:00+01' and end_at = '2027-12-02 02:00:00+01' from public.event_revisions where id = %L$q$, :'evq2'),
  'the private draft keeps its changes and takes over the date');
select tests.expect_true(format($q$select count(*) filter (where action = 'cancel') = 1 and count(*) filter (where action = 'reopen' and revision_id = %L) = 1 from public.publication_audit where entity_id = %L$q$, :'evq3', :'e4'),
  'the cancellation stays in the audit and the reopening is added');
select tests.as_anon();
select tests.expect_true($q$select title = 'Fourth Night' and public_status = 'rescheduled' and start_at = '2027-12-01 20:00:00+01' from public.public_events where slug = 'fourth-night'$q$,
  'public view shows the new date and not the private text');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$select public.reopen_event(%L, %L, 3, 'rescheduled', '2028-01-01 20:00:00+01', null)$q$, :'e4', :'evq3'),
  'DK003', 'a reopened event cannot be reopened again');

-- ===========================================================================
-- 7. Cross-role access matrix: founder, owners, visitor, anon, direct tables
-- ===========================================================================
-- Founder reads, but writes only through functions.
select tests.as_user(:'uid_f');
select tests.expect_true('select count(*) >= 3 from public.profile_revisions', 'founder reads all profile revisions');
select tests.expect_true('select count(*) >= 4 from public.event_revisions', 'founder reads all event revisions');
select tests.expect_affected(format($q$update public.profiles set draft_revision_id = null where id = %L$q$, :'pa'),
  0, 'founder updates no profile row directly (no policy)');
select tests.expect_affected(format($q$update public.profile_revisions set name = 'x' where id = %L$q$, :'r2'),
  0, 'founder updates no revision row directly (no policy)');
select tests.expect_affected(format($q$update public.events set draft_revision_id = null where id = %L$q$, :'e1'),
  0, 'founder updates no event row directly (no policy)');

-- Role table: nobody grants himself the founder role.
select tests.as_user(:'uid_v');
select tests.expect_error(format('insert into public.app_roles (user_id, is_founder) values (%L, true)', :'uid_v'),
  '42501', 'visitor cannot grant himself the founder role');
select tests.as_user(:'uid_a');
select tests.expect_error(format('update public.app_roles set is_founder = true where user_id = %L', :'uid_a'),
  '42501', 'owner cannot promote himself');
select tests.expect_count('select user_id from public.app_roles', 0, 'owner sees no foreign role rows');
select tests.as_user(:'uid_f');
select tests.expect_count('select user_id from public.app_roles', 1, 'founder sees his own role row');
select tests.as_anon();
select tests.expect_error('select user_id from public.app_roles', '42501', 'anon cannot read app_roles');

-- B versus A's private data
select tests.as_user(:'uid_b');
select tests.expect_count(format('select id from public.events where id = %L', :'e1'), 1,
  'B sees A''s published event as any visitor would');
select tests.expect_count(format('select id from public.event_revisions where id = %L', :'ev2'), 0,
  'B cannot read A''s draft event revision');
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'ev1', :'e1'),
  0, 'B cannot update A''s event');
select tests.expect_affected(format('update public.profiles set draft_revision_id = %L where id = %L', :'r1', :'pa'),
  0, 'B cannot update A''s profile');
select tests.expect_count(format('select id from public.media_assets where id = (select asset_id from public.media_uses where id = %L)', :'use_a'), 0,
  'B cannot read A''s asset');

-- Nobody deletes anything through the API.
select tests.as_user(:'uid_a');
select tests.expect_error('delete from public.profiles', '42501', 'owner cannot delete profiles');
select tests.expect_error('delete from public.events', '42501', 'owner cannot delete events');
select tests.expect_error('delete from public.profile_revisions', '42501', 'owner cannot delete profile revisions');
select tests.expect_error('delete from public.event_revisions', '42501', 'owner cannot delete event revisions');
select tests.expect_error('delete from public.media_assets', '42501', 'owner cannot delete assets');
select tests.expect_error('delete from public.media_uses', '42501', 'owner cannot delete media uses');
select tests.expect_error('delete from public.publication_audit', '42501', 'owner cannot delete audit rows');
select tests.as_user(:'uid_f');
select tests.expect_error('delete from public.profiles', '42501', 'founder cannot delete profiles');
select tests.as_anon();
select tests.expect_error('delete from public.profiles', '42501', 'anon cannot delete profiles');
select tests.expect_error('insert into public.events (organizer_id, slug) values (gen_random_uuid(), ''anon-event'')',
  '42501', 'anon cannot insert events');
select tests.expect_error('update public.profiles set slug = ''x''', '42501', 'anon cannot update profiles');
select tests.expect_error('select id from public.media_assets', '42501', 'anon cannot read media_assets');
select tests.expect_error('select id from public.publication_audit', '42501', 'anon cannot read the audit log');

-- Audit trail: visible to the owner without actor, never writable.
select tests.as_user(:'uid_a');
select tests.expect_true(format($q$select count(*) = 5 from public.publication_audit where entity_id = %L$q$, :'pa'),
  'owner reads the complete audit trail of the own profile (provision, submit, approve, 2x publish)');
select tests.expect_count(format('select id from public.publication_audit where entity_id = %L', :'pb'), 0,
  'owner does not see audit rows of other profiles');
select tests.expect_error('select actor_id from public.publication_audit', '42501', 'actor_id is hidden from clients');
select tests.expect_error(format($q$insert into public.publication_audit (actor_id, entity_type, entity_id, action) values (%L, 'profile', %L, 'publish')$q$, :'uid_a', :'pa'),
  '42501', 'clients cannot write audit rows');
select tests.as_superuser();
select tests.expect_error('update public.publication_audit set action = ''cancel''', '55000', 'audit rows cannot be updated');
select tests.expect_error('delete from public.publication_audit', '55000', 'audit rows cannot be deleted');
select tests.expect_error('truncate public.publication_audit', '55000', 'audit log cannot be truncated');
select tests.expect_true(format($q$select count(*) = 1 from public.publication_audit where entity_id = %L and action = 'cancel'$q$, :'e1'),
  'cancellation is audited exactly once');

-- Internal functions are unreachable for clients.
select tests.as_user(:'uid_a');
select tests.expect_error(format('select app_private.profile_gaps(%L)', :'r1'), '42501', 'authenticated cannot call profile_gaps');
select tests.expect_error(format('select app_private.event_gaps(%L)', :'ev1'), '42501', 'authenticated cannot call event_gaps');
select tests.as_anon();
select tests.expect_error('select app_private.is_founder()', '42501', 'anon cannot call is_founder');

-- my_profiles: the only way for a client to learn its own assignment.
select tests.as_user(:'uid_a');
select tests.expect_count('select id from public.my_profiles', 1, 'owner A sees exactly one assigned profile');
select tests.expect_true(format($q$select id = %L from public.my_profiles$q$, :'pa'),
  'owner A sees the own profile in my_profiles');
select tests.as_user(:'uid_b');
select tests.expect_count('select id from public.my_profiles', 1, 'owner B sees exactly one assigned profile');
select tests.expect_true(format($q$select id = %L from public.my_profiles$q$, :'pb'),
  'owner B sees the own profile in my_profiles');
select tests.as_user(:'uid_v');
select tests.expect_count('select id from public.my_profiles', 0,
  'visitor without assignment sees no profile in my_profiles');
select tests.as_user(:'uid_f');
select tests.expect_count('select id from public.my_profiles', 0,
  'founder owns no profile and so sees none in my_profiles');
select tests.as_anon();
select tests.expect_error('select id from public.my_profiles', '42501', 'anon cannot read my_profiles');
select tests.as_user(:'uid_a');
select tests.expect_error('select owner_id from public.my_profiles', '42703', 'my_profiles exposes no owner_id');
select tests.expect_error(format($q$update public.my_profiles set slug = 'x' where id = %L$q$, :'pa'),
  '55000', 'my_profiles is not updatable (join view, and no UPDATE privilege either)');
-- The public published profile of another organizer is visible in profiles,
-- but never counts as "mine".
select tests.expect_true(format($q$select count(*) = 0 from public.my_profiles where id <> %L$q$, :'pa'),
  'my_profiles never lists foreign profiles');

-- ===========================================================================
-- 7b. Media storage: private originals, public bucket only for published images
-- ===========================================================================
select tests.as_superuser();
select public_object_path as pp from public.media_uses where id = :'use_a' \gset
select tests.expect_true($q$select public and file_size_limit = 5242880 from storage.buckets where id = 'public-media'$q$,
  'public-media is public with a size limit');
select tests.expect_true($q$select not public and file_size_limit = 5242880 from storage.buckets where id = 'private-media'$q$,
  'private-media is private with a size limit');
select tests.expect_true($q$select allowed_mime_types = array['image/jpeg','image/png','image/webp'] from storage.buckets where id in ('private-media','public-media') group by allowed_mime_types$q$,
  'both buckets accept only jpeg, png and webp');
select tests.expect_true($q$select array_agg(policyname::text order by policyname::text) = array['private_media_delete_unreferenced','private_media_insert_own','private_media_select','public_media_insert_published_profile_image','public_media_select'] from pg_policies where schemaname = 'storage' and tablename = 'objects'$q$,
  'storage.objects carries exactly our five policies (no update; delete only for unreferenced own originals)');

-- private originals: own prefix only
select tests.as_user(:'uid_a');
select tests.expect_affected(format($q$insert into storage.objects (bucket_id, name) values ('private-media', %L)$q$, :'uid_a' || '/original-a.jpg'),
  1, 'A uploads below the own prefix');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('private-media', %L)$q$, :'uid_b' || '/planted.jpg'),
  '42501', 'A cannot upload below B''s prefix');
select tests.expect_error($q$insert into storage.objects (bucket_id, name) values ('private-media', 'no-prefix.jpg')$q$,
  '42501', 'an upload without the user prefix is refused');
select tests.expect_count($q$select id from storage.objects where bucket_id = 'private-media'$q$, 1, 'A sees the own original');
select tests.expect_affected($q$update storage.objects set name = name || 'x' where bucket_id = 'private-media'$q$,
  0, 'clients cannot rename objects');
-- (Real Storage blocks direct deletes with its own trigger and removes files
-- through its API under the same policies; the delete policy itself is tested
-- in section 7h on the shim.)
select tests.as_user(:'uid_b');
select tests.expect_count($q$select id from storage.objects where bucket_id = 'private-media'$q$, 0, 'B cannot see A''s original');
select tests.as_user(:'uid_v');
select tests.expect_count($q$select id from storage.objects where bucket_id = 'private-media'$q$, 0, 'a visitor cannot see A''s original');
select tests.as_user(:'uid_f');
select tests.expect_count($q$select id from storage.objects where bucket_id = 'private-media'$q$, 1, 'the founder can read originals');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('private-media', %L)$q$, :'uid_a' || '/founder-plant.jpg'),
  '42501', 'the founder cannot write into A''s prefix');
select tests.as_anon();
select tests.expect_count($q$select id from storage.objects where bucket_id = 'private-media'$q$, 0, 'anon cannot see originals');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('private-media', %L)$q$, :'uid_a' || '/anon.jpg'),
  '42501', 'anon cannot upload');

-- public bucket: only the path reserved by the published revision, only its owner
select tests.as_user(:'uid_b');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'pp'),
  '42501', 'B cannot write A''s published image path');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, 'profiles/' || :'pa' || '/other.jpg'),
  '42501', 'A cannot write any other public path');
select tests.expect_error($q$insert into storage.objects (bucket_id, name) values ('public-media', 'anything.jpg')$q$,
  '42501', 'A cannot write an arbitrary public path');
select tests.expect_affected(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'pp'),
  1, 'A copies the published image to its reserved public path');
select tests.as_anon();
select tests.expect_count($q$select id from storage.objects where bucket_id = 'public-media'$q$, 1, 'anon reads the published image');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'pp' || '.copy'),
  '42501', 'anon cannot write to the public bucket');

-- a new draft image of a published profile stays out of the public bucket
select tests.as_user(:'uid_a');
select tests.new_profile_image_use(:'pa', true) as use_a2 \gset
select tests.new_profile_image_use_mime(:'pa', 'image/webp') as use_a3 \gset
select tests.as_superuser();
select public_object_path as ppa2 from public.media_uses where id = :'use_a2' \gset
select tests.expect_true(format($q$select public_object_path like '%%.webp' from public.media_uses where id = %L$q$, :'use_a3'),
  'the reserved path carries the extension of the asset type');
select tests.as_user(:'uid_a');
select tests.expect_affected(
  format($q$insert into public.profile_revisions (profile_id, name, short_intro, public_contact, profile_image_use_id, created_by) values (%L, 'Next draft', 'New image', 'x@example.test', %L, %L)$q$, :'pa', :'use_a2', :'uid_a'),
  1, 'A starts a new revision with a new image');
select id as r3 from public.profile_revisions where profile_id = :'pa' and revision_no = 3 \gset
select tests.expect_affected(format('update public.profiles set draft_revision_id = %L where id = %L', :'r3', :'pa'),
  1, 'A points the draft at the new revision');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppa2'),
  '42501', 'the draft image of a published profile cannot be copied to the public bucket');
select tests.expect_affected(format('update public.profiles set draft_revision_id = %L where id = %L', :'r2', :'pa'),
  1, 'A restores the previous draft pointer');

-- a draft image never reaches the public bucket
select tests.as_user(:'uid_b');
select tests.new_profile_image_use(:'pb', true) as use_b \gset
select tests.as_superuser();
select public_object_path as ppb from public.media_uses where id = :'use_b' \gset
select tests.as_user(:'uid_b');
select tests.expect_true(format($q$select public_object_path is not null from public.media_uses where id = %L$q$, :'use_b'),
  'B''s confirmed draft image has a reserved path');
select tests.expect_affected(format('update public.profile_revisions set profile_image_use_id = %L where id = %L', :'use_b', :'rb1'),
  1, 'B links the image to the draft revision');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppb'),
  '42501', 'an unpublished profile cannot copy its image to the public bucket');

-- ===========================================================================
-- 7c. Submission for the founder's first review
-- ===========================================================================
select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.submit_profile_for_review(%L, %L, true, true)', :'pb', :'rb1'),
  'DK002', 'an incomplete draft cannot be submitted', 'name');
select tests.expect_affected(
  format($q$update public.profile_revisions set name = 'Beta Events', short_intro = 'Beta nights.', official_url = 'https://beta.example.test' where id = %L$q$, :'rb1'),
  1, 'B completes the draft details');
select tests.expect_error(format('select public.submit_profile_for_review(%L, %L, true, false)', :'pb', :'rb1'),
  '22023', 'both declarations are mandatory (usage missing)');
select tests.expect_error(format('select public.submit_profile_for_review(%L, %L, false, true)', :'pb', :'rb1'),
  '22023', 'both declarations are mandatory (rights missing)');
select tests.expect_error(format('select public.submit_profile_for_review(%L, %L, null, true)', :'pb', :'rb1'),
  '22023', 'a null declaration is not a confirmation');
select tests.expect_error(format('select public.submit_profile_for_review(%L, %L, true, true)', :'pb', gen_random_uuid()),
  'DK001', 'a stale revision cannot be submitted');
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.submit_profile_for_review(%L, %L, true, true)', :'pb', :'rb1'),
  '42501', 'A cannot submit B''s profile');
select tests.expect_error(format('select public.submit_profile_for_review(%L, %L, true, true)', :'pa', :'r2'),
  'DK003', 'an already approved profile cannot be submitted again');
select tests.as_user(:'uid_v');
select tests.expect_error(format('select public.submit_profile_for_review(%L, %L, true, true)', :'pb', :'rb1'),
  '42501', 'a visitor cannot submit');
select tests.as_anon();
select tests.expect_error(format('select public.submit_profile_for_review(%L, %L, true, true)', :'pb', :'rb1'),
  '42501', 'anon cannot execute submit_profile_for_review');
select tests.as_user(:'uid_b');
select tests.expect_count(format($q$select id from public.publication_audit where entity_id = %L and action = 'submit_for_review'$q$, :'pb'),
  0, 'failed submissions leave no audit row');
select public.submit_profile_for_review(:'pb', :'rb1', true, true);
select tests.expect_count(format($q$select id from public.publication_audit where entity_id = %L and action = 'submit_for_review' and revision_id = %L$q$, :'pb', :'rb1'),
  1, 'the submission is audited for the exact revision');
select tests.as_user(:'uid_f');
select tests.expect_count(format($q$select id from public.publication_audit where entity_id = %L and action = 'submit_for_review'$q$, :'pb'),
  1, 'the founder can see the submission');
select tests.as_user(:'uid_a');
select tests.expect_count(format($q$select id from public.publication_audit where entity_id = %L and action = 'submit_for_review'$q$, :'pb'),
  0, 'A cannot see B''s submission');
select tests.as_superuser();
select tests.expect_true(format($q$select actor_id = %L from public.publication_audit where entity_id = %L and action = 'submit_for_review'$q$, :'uid_b', :'pb'),
  'the audit row names the submitting owner');

-- ===========================================================================
-- 7d. The founder's question, the mail log, approval after a correction
-- ===========================================================================
-- State here: B submitted rb1 (7c), nothing decided yet.
select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L)', :'pb', :'rb1', 'May I?'),
  '42501', 'an owner cannot ask a question');
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L)', :'pb', :'rb1', 'May I?'),
  '42501', 'another owner cannot ask a question');
select tests.as_user(:'uid_v');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L)', :'pb', :'rb1', 'May I?'),
  '42501', 'a visitor cannot ask a question');
select tests.as_anon();
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L)', :'pb', :'rb1', 'May I?'),
  '42501', 'anon cannot execute request_profile_changes');

select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L)', :'pb', :'rb1', '   '),
  '22023', 'an empty question is refused');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L)', :'pb', :'rb1', repeat('x', 501)),
  '22023', 'a question over 500 characters is refused');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L)', :'pb', gen_random_uuid(), 'May I?'),
  'DK001', 'a question about a stale revision is refused');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L)', :'pa', :'r2', 'May I?'),
  'DK003', 'an approved profile cannot get a first-review question');
select tests.expect_count('select id from public.review_requests', 0, 'refused questions leave no row');
select tests.expect_count(format($q$select id from public.publication_audit where entity_id = %L and action = 'request_changes'$q$, :'pb'),
  0, 'refused questions leave no audit row');

-- Mails before any question or approval
select tests.expect_error(format('select public.claim_profile_mail(%L, %L, %L)', :'pb', :'rb1', 'profile_question'),
  'DK003', 'no question mail without a question');
select tests.expect_error(format('select public.claim_profile_mail(%L, %L, %L)', :'pb', :'rb1', 'profile_live'),
  'DK003', 'no live mail before approval');
select tests.expect_error(format('select public.claim_profile_mail(%L, %L, %L)', :'pb', :'rb1', 'newsletter'),
  '22023', 'only the two system mail kinds exist');

select public.request_profile_changes(:'pb', :'rb1', '  Does the link work?  ');
select tests.as_superuser();
select tests.expect_true(format($q$select message = 'Does the link work?' and created_by = %L from public.review_requests where revision_id = %L$q$, :'uid_f', :'rb1'),
  'the question is stored trimmed with the founder as author');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L)', :'pb', :'rb1', 'Again?'),
  'DK003', 'one question per submitted revision');
select tests.expect_count(format($q$select id from public.publication_audit where entity_id = %L and action = 'request_changes' and revision_id = %L$q$, :'pb', :'rb1'),
  1, 'the question is audited');

-- Who reads the question
select tests.as_user(:'uid_b');
select tests.expect_true(format($q$select message = 'Does the link work?' from public.review_requests where profile_id = %L$q$, :'pb'),
  'the owner reads the question about the own profile');
select tests.expect_error('select created_by from public.review_requests', '42501', 'the author of the question is hidden from the owner');
select tests.expect_error(format($q$insert into public.review_requests (profile_id, revision_id, message, created_by) values (%L, %L, 'x', %L)$q$, :'pb', :'rb1', :'uid_b'),
  '42501', 'clients cannot write questions directly');
select tests.as_user(:'uid_a');
select tests.expect_count('select id from public.review_requests', 0, 'another owner does not see the question');
select tests.as_user(:'uid_v');
select tests.expect_count('select id from public.review_requests', 0, 'a visitor does not see the question');
select tests.as_anon();
select tests.expect_error('select id from public.review_requests', '42501', 'anon cannot read questions');
select tests.as_user(:'uid_f');
select tests.expect_count('select id from public.review_requests', 1, 'the founder reads all questions');

-- A revision with an open question cannot be submitted again unchanged.
select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.submit_profile_for_review(%L, %L, true, true)', :'pb', :'rb1'),
  'DK003', 'a revision with an open question cannot be resubmitted');

-- Mail log: claim, retry, once only
select tests.expect_error(format('select public.claim_profile_mail(%L, %L, %L)', :'pb', :'rb1', 'profile_question'),
  '42501', 'an owner cannot claim a mail');
select tests.expect_error(format('select public.finish_profile_mail(%L, %L, %L, true)', :'pb', :'rb1', 'profile_question'),
  '42501', 'an owner cannot finish a mail');
select tests.expect_count('select id from public.profile_mails', 0, 'the mail log shows nothing to owners');
select tests.as_anon();
select tests.expect_error(format('select public.claim_profile_mail(%L, %L, %L)', :'pb', :'rb1', 'profile_question'),
  '42501', 'anon cannot claim a mail');
select tests.expect_error('select id from public.profile_mails', '42501', 'anon cannot read the mail log');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.finish_profile_mail(%L, %L, %L, true)', :'pb', :'rb1', 'profile_question'),
  'DK003', 'nothing to finish before a claim');
select tests.expect_true(format($q$select public.claim_profile_mail(%L, %L, %L) = 'owner-b@example.test'$q$, :'pb', :'rb1', 'profile_question'),
  'the first claim returns the owner address');
select tests.expect_true(format($q$select public.claim_profile_mail(%L, %L, %L) is null$q$, :'pb', :'rb1', 'profile_question'),
  'a second claim while one is running returns nothing');
select public.finish_profile_mail(:'pb', :'rb1', 'profile_question', false, null, 'EAUTH');
select tests.expect_true(format($q$select status = 'failed' and attempts = 1 and finished_at is not null and failure_code = 'EAUTH' from public.profile_mails where revision_id = %L$q$, :'rb1'),
  'a failed attempt is recorded with its error code');
select tests.as_user(:'uid_b');
select tests.expect_count(format('select failure_code from public.profile_mails where revision_id = %L', :'rb1'), 0,
  'an owner does not see the failure code');
select tests.as_user(:'uid_f');
select tests.expect_true(format($q$select public.claim_profile_mail(%L, %L, %L) = 'owner-b@example.test'$q$, :'pb', :'rb1', 'profile_question'),
  'a failed mail can be claimed again');
select public.finish_profile_mail(:'pb', :'rb1', 'profile_question', true, 'provider-id-1');
select tests.as_superuser();
select tests.expect_true(format($q$select status = 'sent' and attempts = 2 and provider_message_id = 'provider-id-1' and failure_code is null from public.profile_mails where revision_id = %L$q$, :'rb1'),
  'a sent mail is recorded with the provider id and without the old error code');
select tests.as_user(:'uid_f');
select tests.expect_true(format($q$select public.claim_profile_mail(%L, %L, %L) is null$q$, :'pb', :'rb1', 'profile_question'),
  'a sent mail is never claimed again');
select tests.expect_error(format('select public.finish_profile_mail(%L, %L, %L, true)', :'pb', :'rb1', 'profile_question'),
  'DK003', 'a finished mail cannot be finished twice');
select tests.expect_count($q$select id from public.profile_mails$q$, 1, 'one mail row exists per profile, revision and kind');
select tests.as_user(:'uid_b');
select tests.expect_count('select id from public.profile_mails', 0, 'the owner does not see the mail log row about the own profile');
select tests.as_user(:'uid_a');
select tests.expect_count('select id from public.profile_mails', 0, 'another owner does not see the mail log');
select tests.as_user(:'uid_f');

-- The owner corrects: new revision (same image), submits again; the old
-- question is no longer open for the new draft.
select tests.as_user(:'uid_b');
select tests.expect_affected(
  format($q$insert into public.profile_revisions (profile_id, name, short_intro, official_url, profile_image_use_id, created_by) values (%L, 'Beta Events', 'Beta nights.', 'https://beta.example.test/fixed', %L, %L)$q$, :'pb', :'use_b', :'uid_b'),
  1, 'B creates the corrected revision');
select id as rb2 from public.profile_revisions where profile_id = :'pb' and revision_no = 2 \gset
select tests.expect_affected(format('update public.profiles set draft_revision_id = %L where id = %L', :'rb2', :'pb'),
  1, 'B points the draft at the corrected revision');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L)', :'pb', :'rb2', 'Early?'),
  'DK003', 'no question about an unsubmitted revision');
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pb', :'rb2'),
  'DK003', 'the corrected revision cannot be approved before it is submitted');
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pb', :'rb1'),
  'DK001', 'the old revision cannot be approved after the correction');
select tests.expect_error(format('select public.claim_profile_mail(%L, %L, %L)', :'pb', :'rb1', 'profile_question'),
  'DK003', 'the old question mail is no longer claimable');
select tests.as_user(:'uid_b');
select public.submit_profile_for_review(:'pb', :'rb2', true, true);

-- Storage: before approval nobody may publish B's image; the founder may
-- only write the reserved path afterwards.
select tests.as_user(:'uid_f');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppb'),
  '42501', 'the founder cannot write the public copy before approval');
select tests.expect_error(format('select public.claim_profile_mail(%L, %L, %L)', :'pb', :'rb2', 'profile_live'),
  'DK003', 'no live mail before approval of the corrected revision');
select public.approve_first_profile(:'pb', :'rb2');
select tests.as_superuser();
select tests.expect_true(format($q$select published_revision_id = %L and first_approved_revision_id = %L and publication_state = 'published' from public.profiles where id = %L$q$, :'rb2', :'rb2', :'pb'),
  'approving the corrected revision publishes it');
select tests.expect_true(format('select confirmed_by = %L and confirmed_at is not null from public.profile_revisions where id = %L', :'uid_b', :'rb2'),
  'the submitting owner confirmed the corrected revision');
select tests.expect_true(format($q$select count(*) filter (where action = 'submit_for_review') = 2 and count(*) filter (where action = 'request_changes') = 1 and count(*) filter (where action = 'approve_first') = 1 and count(*) filter (where action = 'publish') = 1 from public.publication_audit where entity_id = %L$q$, :'pb'),
  'the whole review of B is in the audit trail');
select tests.as_anon();
select tests.expect_true($q$select name = 'Beta Events' and official_url = 'https://beta.example.test/fixed' from public.public_profiles where slug = 'owner-b'$q$,
  'the public sees the corrected revision of B');
select tests.as_user(:'uid_f');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, 'profiles/' || :'pb' || '/not-reserved.jpg'),
  '42501', 'the founder cannot write an unreserved public path');
select tests.expect_ok(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppb'),
  'the founder writes the reserved public copy after approval');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppb' || '.again'),
  '42501', 'another owner still cannot write into the public bucket');

-- Live mail for the approved revision, only for it
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.claim_profile_mail(%L, %L, %L)', :'pb', :'rb1', 'profile_live'),
  'DK003', 'no live mail for a superseded revision');
select tests.expect_true(format($q$select public.claim_profile_mail(%L, %L, %L) = 'owner-b@example.test'$q$, :'pb', :'rb2', 'profile_live'),
  'the live mail can be claimed for the published revision');
select public.finish_profile_mail(:'pb', :'rb2', 'profile_live', true, null);
select tests.expect_error(format('select public.approve_first_profile(%L, %L)', :'pb', :'rb2'),
  'DK003', 'a profile cannot be approved twice');

-- A claim stuck in pending for more than five minutes can be taken over;
-- a fresh one cannot.
select tests.as_superuser();
update public.profile_mails
   set status = 'pending', finished_at = null, claimed_at = now()
 where profile_id = :'pb' and revision_id = :'rb2' and kind = 'profile_live';
select tests.as_user(:'uid_f');
select tests.expect_true(format($q$select public.claim_profile_mail(%L, %L, %L) is null$q$, :'pb', :'rb2', 'profile_live'),
  'a fresh pending claim is respected');
select tests.as_superuser();
update public.profile_mails set claimed_at = now() - interval '6 minutes'
 where profile_id = :'pb' and revision_id = :'rb2' and kind = 'profile_live';
select tests.as_user(:'uid_f');
select tests.expect_true(format($q$select public.claim_profile_mail(%L, %L, %L) = 'owner-b@example.test'$q$, :'pb', :'rb2', 'profile_live'),
  'a stale pending claim is taken over');
select public.finish_profile_mail(:'pb', :'rb2', 'profile_live', true, null);
select tests.as_superuser();
select tests.expect_error(format($q$insert into public.profile_mails (profile_id, revision_id, kind) values (%L, %L, 'profile_live')$q$, :'pb', :'rb2'),
  '23505', 'the database allows one row per profile, revision and kind');
select tests.expect_error(format($q$insert into public.profile_mails (profile_id, revision_id, kind) values (%L, %L, 'newsletter')$q$, :'pb', :'rb2'),
  '23514', 'the database allows only the two system mail kinds');

-- ===========================================================================
-- 7e. First publication (profile + first event) and later events (Slice 5)
-- ===========================================================================
\set uid_d 'd0000000-0000-0000-0000-00000000000d'
select tests.as_superuser();
insert into auth.users (id, email) values (:'uid_d', 'owner-c@example.test');
select tests.as_user(:'uid_f');
select public.provision_profile_owner(:'uid_d', 'owner-c', 'Gamma Events') as pc \gset
select tests.as_user(:'uid_d');
select draft_revision_id as rc1 from public.profiles where id = :'pc' \gset
select tests.new_profile_image_use(:'pc', true) as use_c \gset
select tests.expect_affected(format('update public.profile_revisions set profile_image_use_id = %L where id = %L', :'use_c', :'rc1'),
  1, 'C attaches the confirmed profile image');
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'c-first-night')$q$, :'pc'),
  1, 'C creates the first event');
select id as ec1 from public.events where slug = 'c-first-night' \gset
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'c-second-night')$q$, :'pc'),
  1, 'C creates the second event');
select id as ec2 from public.events where slug = 'c-second-night' \gset
select tests.new_event_image_use(:'ec1') as use_ce1 \gset
select tests.new_event_image_use(:'ec2') as use_ce2 \gset
select tests.ev_insert(:'ec1', :'use_ce1') as evc1 \gset
select tests.ev_insert(:'ec2', :'use_ce2') as evc2 \gset
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'evc1', :'ec1'),
  1, 'C selects the first event draft');
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'evc2', :'ec2'),
  1, 'C selects the second event draft');

-- Before the founder approved the profile an event cannot publish itself.
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 0, 'scheduled', true, true)$q$, :'ec1', :'evc1'),
  'DK003', 'an event of an unapproved profile cannot be published by its owner');

-- Submission of profile and first event together
select tests.expect_error(format('select public.submit_first_publication(%L, %L, %L, %L, true, true)', :'pc', :'rc1', :'ec1', :'evc1'),
  'DK002', 'an incomplete profile blocks the joint submission', 'profile.short_intro');
select tests.expect_affected(
  format($q$update public.profile_revisions set name = 'Gamma Events', short_intro = 'Gamma nights.', official_url = 'https://gamma.example.test' where id = %L$q$, :'rc1'),
  1, 'C completes the profile draft');
select tests.expect_error(format('select public.submit_first_publication(%L, %L, %L, %L, true, false)', :'pc', :'rc1', :'ec1', :'evc1'),
  '22023', 'both declarations are mandatory for the joint submission');
select tests.expect_error(format('select public.submit_first_publication(%L, %L, %L, %L, true, true)', :'pc', :'rc1', :'ec1', gen_random_uuid()),
  'DK001', 'a stale event revision cannot be submitted');
select tests.expect_error(format('select public.submit_first_publication(%L, %L, %L, %L, true, true)', :'pc', :'rc1', :'e1', :'ev1'),
  '42501', 'an event of another organizer cannot ride along');
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.submit_first_publication(%L, %L, %L, %L, true, true)', :'pc', :'rc1', :'ec1', :'evc1'),
  '42501', 'another owner cannot submit C''s profile and event');
select tests.as_user(:'uid_v');
select tests.expect_error(format('select public.submit_first_publication(%L, %L, %L, %L, true, true)', :'pc', :'rc1', :'ec1', :'evc1'),
  '42501', 'a visitor cannot submit');
select tests.as_anon();
select tests.expect_error(format('select public.submit_first_publication(%L, %L, %L, %L, true, true)', :'pc', :'rc1', :'ec1', :'evc1'),
  '42501', 'anon cannot execute submit_first_publication');
select tests.as_user(:'uid_d');
select tests.expect_count(format($q$select id from public.publication_audit where entity_id in (%L, %L) and action = 'submit_for_review'$q$, :'pc', :'ec1'),
  0, 'failed joint submissions leave no audit row');
select public.submit_first_publication(:'pc', :'rc1', :'ec1', :'evc1', true, true);
select tests.expect_count(format($q$select id from public.publication_audit where entity_id in (%L, %L) and action = 'submit_for_review'$q$, :'pc', :'ec1'),
  2, 'the joint submission is audited for profile and event');
select tests.as_anon();
select tests.expect_count($q$select slug from public.public_events where slug = 'c-first-night'$q$, 0,
  'a submitted event is still private');
select tests.expect_count($q$select slug from public.public_profiles where slug = 'owner-c'$q$, 0,
  'a submitted profile is still private');

-- The founder decides on the pair
select tests.as_user(:'uid_d');
select tests.expect_error(format('select public.approve_first_publication(%L, %L, %L, %L)', :'pc', :'rc1', :'ec1', :'evc1'),
  '42501', 'the owner cannot approve the own submission');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.approve_first_publication(%L, %L, %L, %L)', :'pc', :'rc1', :'ec1', gen_random_uuid()),
  'DK001', 'approval of a different event revision is refused');
select tests.expect_error(format('select public.approve_first_publication(%L, %L, %L, %L)', :'pc', :'rc1', :'e1', :'ev1'),
  'P0002', 'approval with an event of another organizer is refused');
select tests.as_superuser();
select tests.expect_true(format($q$select first_approved_revision_id is null and publication_state = 'private' from public.profiles where id = %L$q$, :'pc'),
  'a refused joint approval leaves the profile untouched (one transaction)');
select tests.as_user(:'uid_f');
select public.request_profile_changes(:'pc', :'rc1', 'Is the venue right?', :'evc1');
select tests.expect_true(format($q$select event_revision_id = %L from public.review_requests where revision_id = %L$q$, :'evc1', :'rc1'),
  'the question belongs to the pair of revisions');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L, %L)', :'pc', :'rc1', 'Again?', :'evc1'),
  'DK003', 'a pair has one question only');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L, %L)', :'pc', :'rc1', 'Other?', gen_random_uuid()),
  'DK001', 'a question about an unknown event revision is refused');
select tests.as_user(:'uid_d');
select tests.expect_error(format('select public.submit_first_publication(%L, %L, %L, %L, true, true)', :'pc', :'rc1', :'ec1', :'evc1'),
  'DK003', 'the unchanged pair cannot be submitted again');
-- The owner changes the event only; the new pair can be submitted.
select tests.ev_insert(:'ec1', :'use_ce1', '{"title":"Gamma Opening"}') as evc1b \gset
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'evc1b', :'ec1'),
  1, 'C selects the corrected event draft');
select public.submit_first_publication(:'pc', :'rc1', :'ec1', :'evc1b', true, true);
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.approve_first_publication(%L, %L, %L, %L)', :'pc', :'rc1', :'ec1', :'evc1'),
  'DK001', 'the old event revision cannot be approved after the correction');
select public.approve_first_publication(:'pc', :'rc1', :'ec1', :'evc1b');
select tests.as_superuser();
select tests.expect_true(format($q$select first_approved_revision_id = %L and published_revision_id = %L and publication_state = 'published' and approved_by = %L from public.profiles where id = %L$q$, :'rc1', :'rc1', :'uid_f', :'pc'),
  'the joint approval publishes the profile');
select tests.expect_true(format($q$select first_approved_revision_id = %L and published_revision_id = %L and publication_state = 'published' and approved_by = %L and approved_at is not null and state_version = 1 from public.events where id = %L$q$, :'evc1b', :'evc1b', :'uid_f', :'ec1'),
  'the joint approval publishes the first event');
select tests.expect_true(format('select confirmed_by = %L and confirmed_at is not null from public.event_revisions where id = %L', :'uid_d', :'evc1b'),
  'the submitting owner confirmed the event revision');
select tests.expect_true(format($q$select count(*) filter (where action = 'approve_first') = 1 and count(*) filter (where action = 'publish') = 1 and count(*) filter (where action = 'submit_for_review') = 2 from public.publication_audit where entity_type = 'event' and entity_id = %L$q$, :'ec1'),
  'the event approval is in the audit trail');
select tests.as_anon();
select tests.expect_true($q$select title = 'Gamma Opening' from public.public_events where slug = 'c-first-night'$q$,
  'the public sees the first event after the joint approval');

-- Public image copy of the first event: reserved path, owner or founder only
select tests.as_superuser();
select public_object_path as ppce1 from public.media_uses where id = :'use_ce1' \gset
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppce1'),
  '42501', 'another owner cannot write the event image into the public bucket');
select tests.as_user(:'uid_f');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, 'events/' || :'ec1' || '/not-reserved.jpg'),
  '42501', 'the founder cannot write an unreserved event path');
select tests.expect_ok(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppce1'),
  'the founder writes the reserved public copy of the event image');
select tests.as_user(:'uid_d');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppce1' || '.copy'),
  '42501', 'the owner cannot write another event path');
select tests.expect_affected(format($q$update storage.objects set name = name || 'x' where name = %L$q$, :'ppce1'),
  0, 'a public event image cannot be renamed (no update policy)');

-- Later events: the owner publishes with both declarations, no founder
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 0, 'scheduled')$q$, :'ec2', :'evc2'),
  '22023', 'a later event needs both declarations');
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 0, 'scheduled', true, false)$q$, :'ec2', :'evc2'),
  '22023', 'a later event needs the usage declaration');
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 0, 'scheduled', null, true)$q$, :'ec2', :'evc2'),
  '22023', 'a null declaration is not a confirmation for a later event');
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 5, 'scheduled', true, true)$q$, :'ec2', :'evc2'),
  'DK001', 'a stale state version is refused for a later event');
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 0, 'scheduled', true, true)$q$, :'ec2', gen_random_uuid()),
  'DK001', 'an unknown draft is refused for a later event');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$select public.publish_event(%L, %L, null, 0, 'scheduled', true, true)$q$, :'ec2', :'evc2'),
  '42501', 'another owner cannot publish C''s later event');
select tests.as_anon();
select tests.expect_count($q$select slug from public.public_events where slug = 'c-second-night'$q$, 0,
  'the later event is private until its owner publishes it');
select tests.as_user(:'uid_d');
select public.publish_event(:'ec2', :'evc2', null, 0, 'scheduled', true, true);
select tests.as_superuser();
select tests.expect_true(format($q$select first_approved_revision_id = %L and published_revision_id = %L and publication_state = 'published' and approved_by = %L and state_version = 1 from public.events where id = %L$q$, :'evc2', :'evc2', :'uid_f', :'ec2'),
  'a later event is covered by the profile approval (approved_by = the approving founder)');
select tests.expect_true(format($q$select count(*) filter (where action = 'publish' and actor_id = %L) = 1 and count(*) filter (where action = 'approve_first') = 0 from public.publication_audit where entity_type = 'event' and entity_id = %L$q$, :'uid_d', :'ec2'),
  'the self-publication is audited as the owner''s publish only');
select tests.as_anon();
select tests.expect_true($q$select slug = 'c-second-night' from public.public_events where slug = 'c-second-night'$q$,
  'the public sees the later event after its owner published it');
select tests.as_superuser();
select public_object_path as ppce2 from public.media_uses where id = :'use_ce2' \gset
select tests.as_user(:'uid_d');
select tests.expect_ok(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppce2'),
  'the owner writes the public copy of a later event image');
select tests.as_user(:'uid_a');
select tests.expect_error(format($q$insert into storage.objects (bucket_id, name) values ('public-media', %L)$q$, :'ppce2' || '.copy'),
  '42501', 'another owner cannot write a copy for C''s later event');
select tests.as_user(:'uid_d');
select tests.expect_error(format($q$select public.publish_event(%L, %L, %L, 1, 'scheduled', true, true)$q$, :'ec2', :'evc2', :'evc2'),
  'DK003', 'nothing new to publish for a later event');

-- ===========================================================================
-- 8. Privilege snapshot and object inventory (a new object fails the run)
-- ===========================================================================
select tests.as_superuser();
create role tests_nobody nologin;  -- holds only what PUBLIC grants

-- 8a. Column privileges of anon and authenticated, as an explicit snapshot.
create table tests.expected_col_grants (
  grantee text, rel text, priv text, cols text[]
);
insert into tests.expected_col_grants values
  ('authenticated', 'app_roles', 'SELECT', array['user_id','is_founder']),
  ('authenticated', 'profiles', 'SELECT', array['id','kind','slug','draft_revision_id','published_revision_id','first_approved_revision_id','approved_at','publication_state','created_at','updated_at']),
  ('authenticated', 'profiles', 'UPDATE', array['draft_revision_id']),
  ('anon',          'profiles', 'SELECT', array['id','slug','published_revision_id','first_approved_revision_id','publication_state']),
  ('authenticated', 'profile_revisions', 'SELECT', array['id','profile_id','revision_no','name','short_intro','official_url','public_contact','profile_image_use_id','confirmed_at','created_at','instagram_handle','extra_links']),
  ('authenticated', 'profile_revisions', 'INSERT', array['profile_id','name','short_intro','official_url','public_contact','profile_image_use_id','created_by','instagram_handle','extra_links']),
  ('authenticated', 'profile_revisions', 'UPDATE', array['name','short_intro','official_url','public_contact','profile_image_use_id','instagram_handle','extra_links']),
  ('anon',          'profile_revisions', 'SELECT', array['id','name','short_intro','official_url','public_contact','profile_image_use_id','confirmed_at','instagram_handle','extra_links']),
  ('authenticated', 'events', 'SELECT', array['id','organizer_id','slug','draft_revision_id','published_revision_id','first_approved_revision_id','approved_at','publication_state','public_status','state_version','cancelled_at','created_at','updated_at','previous_start_at']),
  ('authenticated', 'events', 'INSERT', array['organizer_id','slug']),
  ('authenticated', 'events', 'UPDATE', array['draft_revision_id']),
  ('anon',          'events', 'SELECT', array['id','slug','organizer_id','published_revision_id','first_approved_revision_id','publication_state','public_status','previous_start_at']),
  ('authenticated', 'event_revisions', 'SELECT', array['id','event_id','revision_no','title_state','title','description_state','description','format_state','primary_format','start_state','start_at','timezone','end_state','end_at','place_state','place_name','address_line','postal_code','city','country_code','price_state','price_model','price_amount_minor','price_max_amount_minor','price_fee_model','currency','access_state','access_routes','atmosphere_state','atmosphere_tags','atmosphere_description','modules','event_image_use_id','confirmed_at','created_at','content_version']),
  ('authenticated', 'event_revisions', 'INSERT', array['event_id','title_state','title','description_state','description','format_state','primary_format','start_state','start_at','timezone','end_state','end_at','place_state','place_name','address_line','postal_code','city','country_code','price_state','price_model','price_amount_minor','price_max_amount_minor','price_fee_model','currency','access_state','access_routes','atmosphere_state','atmosphere_tags','atmosphere_description','modules','event_image_use_id','created_by']),
  ('authenticated', 'event_revisions', 'UPDATE', array['title_state','title','description_state','description','format_state','primary_format','start_state','start_at','timezone','end_state','end_at','place_state','place_name','address_line','postal_code','city','country_code','price_state','price_model','price_amount_minor','price_max_amount_minor','price_fee_model','currency','access_state','access_routes','atmosphere_state','atmosphere_tags','atmosphere_description','modules','event_image_use_id']),
  ('anon',          'event_revisions', 'SELECT', array['id','title','description','primary_format','start_at','timezone','end_state','end_at','place_name','address_line','postal_code','city','country_code','price_state','price_model','price_amount_minor','price_max_amount_minor','price_fee_model','currency','access_routes','atmosphere_tags','atmosphere_description','modules','event_image_use_id','confirmed_at']),
  ('authenticated', 'media_assets', 'SELECT', array['id','uploader_id','private_object_path','mime_type','created_at','original_filename']),
  ('authenticated', 'media_assets', 'INSERT', array['uploader_id','private_object_path','mime_type','original_filename']),
  ('authenticated', 'media_assets', 'UPDATE', array['mime_type']),
  ('authenticated', 'review_requests', 'SELECT', array['id','profile_id','revision_id','message','created_at','event_revision_id']),
  ('authenticated', 'profile_mails', 'SELECT', array['id','profile_id','revision_id','kind','status','attempts','claimed_at','finished_at','failure_code']),
  ('authenticated', 'media_uses', 'SELECT', array['id','asset_id','profile_id','event_id','role','public_object_path','alt_text','crop','confirmed_at']),
  ('authenticated', 'media_uses', 'INSERT', array['asset_id','profile_id','event_id','role','alt_text','crop']),
  ('authenticated', 'media_uses', 'UPDATE', array['alt_text','crop','confirmed_at','confirmed_by']),
  ('anon',          'media_uses', 'SELECT', array['id','public_object_path','confirmed_at','crop']),
  ('authenticated', 'publication_audit', 'SELECT', array['id','entity_type','entity_id','revision_id','action','created_at']),
  ('authenticated', 'capture_runs', 'SELECT', array['id','owner_id','profile_id','event_id','event_linked_at','status','source_text','result','model','error_code','attempts','claimed_at','finished_at','created_at','updated_at']),
  ('authenticated', 'capture_run_flyers', 'SELECT', array['run_id','position','asset_id']),
  ('authenticated', 'profile_assignments', 'SELECT', array['id','profile_id','email','status','assigned_at','claimed_at','accepted_at','declined_at']);

select tests.expect_count($q$
  select g.grantee, g.rel, c.col, g.priv
    from tests.expected_col_grants g, unnest(g.cols) c(col)
  except
  select ro, rel, col, priv
    from unnest(array['anon','authenticated']) ro,
         (select c.relname rel, a.attname col
            from pg_class c
            join pg_namespace n on n.oid = c.relnamespace
            join pg_attribute a on a.attrelid = c.oid
           where n.nspname = 'public' and c.relkind = 'r'
             and a.attnum > 0 and not a.attisdropped) cols,
         unnest(array['SELECT','INSERT','UPDATE']) priv
   where has_column_privilege(ro, format('public.%I', rel)::regclass, col, priv)
$q$, 0, 'every expected column grant exists');

select tests.expect_count($q$
  select ro, rel, col, priv
    from unnest(array['anon','authenticated']) ro,
         (select c.relname rel, a.attname col
            from pg_class c
            join pg_namespace n on n.oid = c.relnamespace
            join pg_attribute a on a.attrelid = c.oid
           where n.nspname = 'public' and c.relkind = 'r'
             and a.attnum > 0 and not a.attisdropped) cols,
         unnest(array['SELECT','INSERT','UPDATE']) priv
   where has_column_privilege(ro, format('public.%I', rel)::regclass, col, priv)
  except
  select g.grantee, g.rel, c.col, g.priv
    from tests.expected_col_grants g, unnest(g.cols) c(col)
$q$, 0, 'no column grant exists beyond the snapshot');

-- 8b. No table-level privilege for client roles on any base table; views are
-- read-only.
select tests.expect_count($q$
  select ro, c.relname, priv
    from unnest(array['anon','authenticated']) ro,
         pg_class c join pg_namespace n on n.oid = c.relnamespace,
         unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) priv
   where n.nspname = 'public' and c.relkind = 'r'
     and has_table_privilege(ro, c.oid, priv)
$q$, 0, 'no table-level privileges on base tables for client roles');
select tests.expect_count($q$
  select ro, c.relname, priv
    from unnest(array['anon','authenticated']) ro,
         pg_class c join pg_namespace n on n.oid = c.relnamespace,
         unnest(array['INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) priv
   where n.nspname = 'public' and c.relkind = 'v'
     and has_table_privilege(ro, c.oid, priv)
$q$, 0, 'views are read-only for client roles');
select tests.expect_true($q$
  select bool_and(has_table_privilege(ro, 'public.' || v, 'SELECT'))
    from unnest(array['anon','authenticated']) ro,
         unnest(array['public_profiles','public_events']) v
$q$, 'both roles can read both public views');
select tests.expect_true($q$
  select has_table_privilege('authenticated', 'public.my_profiles', 'SELECT')
     and not has_table_privilege('anon', 'public.my_profiles', 'SELECT')
$q$, 'my_profiles is readable by authenticated only');

-- 8c. Sequences
select tests.expect_count($q$
  select ro, c.relname
    from unnest(array['anon','authenticated']) ro,
         pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'S'
     and (has_sequence_privilege(ro, c.oid, 'USAGE')
          or has_sequence_privilege(ro, c.oid, 'SELECT')
          or has_sequence_privilege(ro, c.oid, 'UPDATE'))
$q$, 0, 'client roles have no sequence privileges');

-- 8d. Function EXECUTE: exactly the four helpers and eight privileged
-- functions for authenticated, nothing for anon or PUBLIC.
create table tests.expected_exec (nspname text, proname text);
insert into tests.expected_exec values
  ('public', 'auth_code_status'), ('public', 'auth_code_fail'),
  ('public', 'auth_code_clear'),
  ('app_private', 'is_founder'), ('app_private', 'owns_profile'),
  ('app_private', 'owns_event'),
  ('app_private', 'is_publishable_media_path'),
  ('public', 'provision_profile_owner'), ('public', 'approve_first_profile'),
  ('public', 'approve_first_event'), ('public', 'publish_profile'),
  ('public', 'publish_event'), ('public', 'reschedule_event'),
  ('public', 'cancel_event'), ('public', 'postpone_event'),
  ('public', 'reschedule_event_date'), ('public', 'reopen_event'),
  ('public', 'submit_profile_for_review'),
  ('public', 'request_profile_changes'), ('public', 'claim_profile_mail'),
  ('public', 'finish_profile_mail'),
  ('public', 'submit_first_publication'), ('public', 'approve_first_publication'),
  ('public', 'change_profile_slug'), ('app_private', 'profile_links_valid'),
  ('public', 'withdraw_submission'), ('public', 'discard_profile_draft'),
  ('public', 'discard_event_draft'), ('public', 'discard_event_changes'),
  ('app_private', 'private_media_unreferenced'),
  ('public', 'create_capture_run'), ('public', 'discard_capture_run'),
  ('public', 'link_capture_run_event'), ('public', 'retry_capture_run'),
  ('public', 'assign_profile_to_email'), ('public', 'claim_prepared_profile'),
  ('public', 'accept_prepared_profile'), ('public', 'invitation_preview'),
  ('public', 'decline_prepared_profile');
select tests.expect_count($q$
  select n.nspname, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app_private')
     and has_function_privilege('authenticated', p.oid, 'EXECUTE')
  except select nspname, proname from tests.expected_exec
$q$, 0, 'authenticated executes nothing beyond the expected functions');
select tests.expect_count($q$
  select nspname, proname from tests.expected_exec
  except
  select n.nspname, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where has_function_privilege('authenticated', p.oid, 'EXECUTE')
$q$, 0, 'authenticated can execute every expected function');
select tests.expect_count($q$
  select n.nspname, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app_private')
     and (has_function_privilege('anon', p.oid, 'EXECUTE')
          or has_function_privilege('tests_nobody', p.oid, 'EXECUTE'))
     -- The sign-in code counter runs before there is a session (ORG-02b), and
     -- so does the invitation page (ORG-101).
     and p.proname not in ('auth_code_status', 'auth_code_fail', 'auth_code_clear',
                           'invitation_preview')
$q$, 0, 'anon and PUBLIC execute no function except the sign-in counter and the invitation preview');
select tests.expect_count($q$
  select p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('auth_code_status', 'auth_code_fail', 'auth_code_clear')
     and has_function_privilege('anon', p.oid, 'EXECUTE')
     and not has_function_privilege('tests_nobody', p.oid, 'EXECUTE')
$q$, 3, 'only anon and authenticated execute the sign-in counter functions');

-- 8e. Every SECURITY DEFINER function pins its search_path.
select tests.expect_count($q$
  select p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app_private') and p.prosecdef
     and not coalesce(p.proconfig @> array['search_path=pg_catalog, public'], false)
$q$, 0, 'security definer functions fix their search_path');

-- 8f. RLS everywhere, policies as inventoried, views are security_invoker.
select tests.expect_count($q$
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
$q$, 0, 'row level security is enabled on every public table');
select tests.expect_count($q$
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'v'
     and not coalesce(c.reloptions @> array['security_invoker=true'], false)
$q$, 0, 'public views are security_invoker');

create table tests.expected_policies (tablename text, policyname text);
insert into tests.expected_policies values
  ('app_roles', 'app_roles_select_self_or_founder'),
  ('profiles', 'profiles_select_public'), ('profiles', 'profiles_select_owner'),
  ('profiles', 'profiles_select_founder'), ('profiles', 'profiles_update_owner'),
  ('profile_revisions', 'profile_revisions_select_public'),
  ('profile_revisions', 'profile_revisions_select_owner'),
  ('profile_revisions', 'profile_revisions_select_founder'),
  ('profile_revisions', 'profile_revisions_insert_owner'),
  ('profile_revisions', 'profile_revisions_update_owner'),
  ('events', 'events_select_public'), ('events', 'events_select_owner'),
  ('events', 'events_select_founder'), ('events', 'events_insert_owner'),
  ('events', 'events_update_owner'),
  ('event_revisions', 'event_revisions_select_public'),
  ('event_revisions', 'event_revisions_select_owner'),
  ('event_revisions', 'event_revisions_select_founder'),
  ('event_revisions', 'event_revisions_insert_owner'),
  ('event_revisions', 'event_revisions_update_owner'),
  ('media_assets', 'media_assets_select_uploader'),
  ('media_assets', 'media_assets_select_founder'),
  ('media_assets', 'media_assets_insert_uploader'),
  ('media_assets', 'media_assets_update_uploader'),
  ('media_uses', 'media_uses_select_public'), ('media_uses', 'media_uses_select_owner'),
  ('media_uses', 'media_uses_select_founder'), ('media_uses', 'media_uses_insert_owner'),
  ('media_uses', 'media_uses_update_owner'),
  ('publication_audit', 'publication_audit_select'),
  ('review_requests', 'review_requests_select'),
  ('profile_mails', 'profile_mails_select_founder'),
  ('capture_runs', 'capture_runs_select_own'),
  ('capture_run_flyers', 'capture_run_flyers_select_own'),
  ('profile_assignments', 'profile_assignments_select');
select tests.expect_count($q$
  select tablename, policyname from pg_policies where schemaname = 'public'
  except select tablename, policyname from tests.expected_policies
$q$, 0, 'no unexpected policy exists');
select tests.expect_count($q$
  select tablename, policyname from tests.expected_policies
  except select tablename, policyname from pg_policies where schemaname = 'public'
$q$, 0, 'every expected policy exists');
select tests.expect_count($q$
  select tablename, policyname from pg_policies
   where schemaname = 'public' and cmd = 'DELETE'
$q$, 0, 'no DELETE policy exists');
select tests.expect_count($q$
  select tablename, policyname from pg_policies
   where schemaname = 'public' and tablename = 'profiles' and cmd in ('INSERT', 'ALL')
$q$, 0, 'profiles has no INSERT policy');

-- 8g. Object inventory
create table tests.expected_objects (kind text, nspname text, name text);
insert into tests.expected_objects values
  ('table', 'public', 'app_roles'), ('table', 'public', 'profiles'),
  ('table', 'public', 'profile_revisions'), ('table', 'public', 'events'),
  ('table', 'public', 'event_revisions'), ('table', 'public', 'media_assets'),
  ('table', 'public', 'media_uses'), ('table', 'public', 'publication_audit'),
  ('view', 'public', 'public_profiles'), ('view', 'public', 'public_events'),
  ('view', 'public', 'my_profiles'),
  ('table', 'public', 'review_requests'), ('table', 'public', 'profile_mails'),
  ('sequence', 'public', 'publication_audit_id_seq'),
  ('sequence', 'public', 'review_requests_id_seq'),
  ('sequence', 'public', 'profile_mails_id_seq'),
  ('function', 'public', 'provision_profile_owner'),
  ('function', 'public', 'approve_first_profile'),
  ('function', 'public', 'approve_first_event'),
  ('function', 'public', 'publish_profile'), ('function', 'public', 'publish_event'),
  ('function', 'public', 'reschedule_event'), ('function', 'public', 'cancel_event'),
  ('function', 'public', 'postpone_event'),
  ('function', 'public', 'reschedule_event_date'),
  ('function', 'public', 'reopen_event'),
  ('function', 'app_private', 'copy_event_revision'),
  ('function', 'app_private', 'events_remember_previous_start'),
  ('function', 'app_private', 'is_founder'), ('function', 'app_private', 'owns_profile'),
  ('function', 'app_private', 'owns_event'), ('function', 'app_private', 'profile_gaps'),
  ('function', 'app_private', 'event_gaps'),
  ('function', 'app_private', 'touch_updated_at'),
  ('function', 'app_private', 'guard_first_approval'),
  ('function', 'app_private', 'assign_profile_revision_no'),
  ('function', 'app_private', 'assign_event_revision_no'),
  ('function', 'app_private', 'guard_profile_revision_frozen'),
  ('function', 'app_private', 'guard_event_revision_frozen'),
  ('function', 'app_private', 'bump_event_revision_version'),
  ('function', 'app_private', 'audit_append_only'),
  ('function', 'app_private', 'stamp_media_use_confirmation'),
  ('function', 'app_private', 'is_publishable_media_path'),
  ('function', 'public', 'submit_profile_for_review'),
  ('function', 'public', 'request_profile_changes'),
  ('function', 'public', 'claim_profile_mail'),
  ('function', 'public', 'finish_profile_mail'),
  ('function', 'public', 'submit_first_publication'),
  ('function', 'public', 'approve_first_publication'),
  ('function', 'public', 'change_profile_slug'),
  ('function', 'app_private', 'profile_links_valid'),
  ('function', 'app_private', 'is_submitted'),
  ('function', 'public', 'withdraw_submission'),
  ('function', 'public', 'discard_profile_draft'),
  ('function', 'public', 'discard_event_draft'), ('function', 'public', 'discard_event_changes'),
  ('function', 'app_private', 'private_media_unreferenced'),
  ('table', 'public', 'auth_code_attempts'),
  ('function', 'public', 'auth_code_status'),
  ('function', 'public', 'auth_code_fail'),
  ('function', 'public', 'auth_code_clear'),
  ('table', 'public', 'capture_runs'), ('table', 'public', 'capture_run_flyers'),
  ('function', 'public', 'create_capture_run'),
  ('function', 'public', 'discard_capture_run'),
  ('function', 'public', 'link_capture_run_event'),
  ('function', 'public', 'retry_capture_run'),
  ('function', 'public', 'claim_capture_run'),
  ('function', 'public', 'finish_capture_run'),
  ('function', 'public', 'purge_capture_runs'),
  ('function', 'app_private', 'touch_capture_run_for_event'),
  ('function', 'public', 'release_capture_run'),
  ('function', 'app_private', 'call_capture_worker'),
  ('table', 'public', 'profile_assignments'),
  ('function', 'public', 'assign_profile_to_email'),
  ('function', 'public', 'claim_prepared_profile'),
  ('function', 'public', 'accept_prepared_profile'),
  ('function', 'public', 'invitation_preview'),
  ('function', 'public', 'decline_prepared_profile');

select tests.expect_count($q$
  select case c.relkind when 'r' then 'table' when 'v' then 'view'
                        when 'm' then 'matview' when 'S' then 'sequence'
                        else c.relkind::text end, n.nspname, c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname in ('public', 'app_private') and c.relkind in ('r', 'v', 'm', 'S')
  union all
  select 'function', n.nspname, p.proname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname in ('public', 'app_private')
  except select kind, nspname, name from tests.expected_objects
$q$, 0, 'no unexpected table, view, sequence or function exists');
select tests.expect_count($q$
  select kind, nspname, name from tests.expected_objects
  except
  (select case c.relkind when 'r' then 'table' when 'v' then 'view'
                         when 'm' then 'matview' when 'S' then 'sequence'
                         else c.relkind::text end, n.nspname, c.relname
     from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname in ('public', 'app_private')
   union all
   select 'function', n.nspname, p.proname
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'app_private'))
$q$, 0, 'every inventoried object exists');

-- ===========================================================================
-- 9. Sign-in code attempts (ORG-02b)
-- ===========================================================================
select tests.as_anon();
select tests.expect_error($q$ select count(*) from public.auth_code_attempts $q$,
  '42501', 'anon cannot read the attempt table');
select tests.expect_error($q$ delete from public.auth_code_attempts $q$,
  '42501', 'anon cannot change the attempt table');
select tests.as_user(:'uid_a');
select tests.expect_error($q$ select count(*) from public.auth_code_attempts $q$,
  '42501', 'authenticated cannot read the attempt table');
select tests.as_anon();
select tests.expect_error($q$ select public.auth_code_fail('not-a-hash') $q$,
  '22023', 'a key that is not an HMAC hex string is rejected');
select tests.expect_true($q$ select public.auth_code_status(repeat('a', 64)) is null $q$,
  'a fresh key is not locked');
select tests.expect_true($q$
  select public.auth_code_fail(repeat('a', 64)) is null
     and public.auth_code_fail(repeat('a', 64)) is null
     and public.auth_code_fail(repeat('a', 64)) is null
     and public.auth_code_fail(repeat('a', 64)) is null
$q$, 'four wrong codes do not lock');
select tests.expect_true($q$ select public.auth_code_status(repeat('a', 64)) is null $q$,
  'still not locked after four wrong codes');
select tests.expect_true($q$
  select public.auth_code_fail(repeat('a', 64)) > now() + interval '9 minutes'
     and public.auth_code_fail(repeat('a', 64)) < now() + interval '11 minutes'
$q$, 'the fifth wrong code locks for about ten minutes');
select tests.expect_true($q$
  select public.auth_code_status(repeat('a', 64)) > now()
$q$, 'the status reports the lock');
select tests.expect_true($q$ select public.auth_code_status(repeat('b', 64)) is null $q$,
  'another key is not affected');
select tests.expect_ok($q$ select public.auth_code_clear(repeat('a', 64)) $q$,
  'a new code clears the lock');
select tests.expect_true($q$ select public.auth_code_status(repeat('a', 64)) is null $q$,
  'the key is free after clearing');
select tests.as_superuser();
-- An expired lock starts a new count instead of locking again at once.
insert into public.auth_code_attempts (key_hash, failures, locked_until, updated_at)
values (repeat('c', 64), 5, now() - interval '1 minute', now());
select tests.as_anon();
select tests.expect_true($q$ select public.auth_code_status(repeat('c', 64)) is null $q$,
  'an expired lock is not reported');
select tests.expect_true($q$ select public.auth_code_fail(repeat('c', 64)) is null $q$,
  'after an expired lock the next wrong code starts at one');
select tests.as_superuser();
select tests.expect_true($q$
  select failures = 1 and locked_until is null
    from public.auth_code_attempts where key_hash = repeat('c', 64)
$q$, 'the count restarted at one');
-- Old rows are pruned.
insert into public.auth_code_attempts (key_hash, failures, updated_at)
values (repeat('d', 64), 2, now() - interval '2 days');
select tests.as_anon();
select public.auth_code_fail(repeat('e', 64));
select tests.as_superuser();
select tests.expect_count($q$
  select 1 from public.auth_code_attempts where key_hash = repeat('d', 64)
$q$, 0, 'rows older than a day are removed');

-- ===========================================================================
-- Profile links and the profile address (migration 20261117120000)
-- ===========================================================================
select tests.as_user(:'uid_f');
select public.provision_profile_owner(:'uid_v', 'links-test', 'Links Test') as pv \gset
select tests.as_superuser();
select draft_revision_id as rv from public.profiles where id = :'pv' \gset

-- Links: one handle, up to five further links, nothing else.
select tests.as_user(:'uid_v');
select tests.expect_affected(format($q$update public.profile_revisions set instagram_handle = 'links.test_1', extra_links = '[{"url":"https://a.example"},{"url":"http://b.example/x"}]'::jsonb where id = %L$q$, :'rv'),
  1, 'owner can save an instagram handle and further links');
select tests.expect_error(format($q$update public.profile_revisions set instagram_handle = '@links' where id = %L$q$, :'rv'),
  '23514', 'an instagram handle with @ is rejected');
select tests.expect_error(format($q$update public.profile_revisions set instagram_handle = 'has space' where id = %L$q$, :'rv'),
  '23514', 'an instagram handle with a space is rejected');
select tests.expect_error(format($q$update public.profile_revisions set extra_links = '[{"url":"https://1.example"},{"url":"https://2.example"},{"url":"https://3.example"},{"url":"https://4.example"},{"url":"https://5.example"},{"url":"https://6.example"}]'::jsonb where id = %L$q$, :'rv'),
  '23514', 'more than five further links are rejected');
select tests.expect_error(format($q$update public.profile_revisions set extra_links = '[{"url":"javascript:alert(1)"}]'::jsonb where id = %L$q$, :'rv'),
  '23514', 'a further link must be http or https');
select tests.expect_error(format($q$update public.profile_revisions set extra_links = '[{"url":"https://a.example","label":"x"}]'::jsonb where id = %L$q$, :'rv'),
  '23514', 'a further link has the url key only');
select tests.expect_error(format($q$update public.profile_revisions set extra_links = '{"url":"https://a.example"}'::jsonb where id = %L$q$, :'rv'),
  '23514', 'further links must be an array');
select tests.expect_error(format($q$update public.profile_revisions set extra_links = 'null'::jsonb where id = %L$q$, :'rv'),
  '23514', 'further links cannot be a json null');

-- A handle alone or a further link alone closes the link gap.
select tests.as_superuser();
select tests.expect_true(format($q$select not ('link_or_contact' = any(app_private.profile_gaps(%L)))$q$, :'rv'),
  'a handle and further links satisfy the link rule');
update public.profile_revisions set instagram_handle = null, extra_links = '[]'::jsonb where id = :'rv';
select tests.expect_true(format($q$select 'link_or_contact' = any(app_private.profile_gaps(%L))$q$, :'rv'),
  'no link and no contact leaves the link gap');
update public.profile_revisions set extra_links = '[{"url":"https://only.example"}]'::jsonb where id = :'rv';
select tests.expect_true(format($q$select not ('link_or_contact' = any(app_private.profile_gaps(%L)))$q$, :'rv'),
  'one further link alone satisfies the link rule');

-- Anon sees the new columns only through the published view; the base table
-- grants are checked in the column grant list above.

-- Address: owner changes it until the first approval.
select tests.as_user(:'uid_v');
select tests.expect_true(format($q$select public.change_profile_slug(%L, '  Links-Neu ') = 'links-neu'$q$, :'pv'),
  'owner can change the address, input is normalized');
select tests.expect_true(format($q$select slug = 'links-neu' from public.profiles where id = %L$q$, :'pv'),
  'the new address is stored');
select tests.expect_true(format($q$select public.change_profile_slug(%L, 'links-neu') = 'links-neu'$q$, :'pv'),
  'saving the same address again is fine');
select tests.expect_error(format($q$select public.change_profile_slug(%L, 'Nebenraum!')$q$, :'pv'),
  'DK006', 'a wrong format is DK006');
select tests.expect_error(format($q$select public.change_profile_slug(%L, 'ab')$q$, :'pv'),
  'DK006', 'a too short address is DK006');
select tests.expect_error(format($q$select public.change_profile_slug(%L, 'login')$q$, :'pv'),
  'DK007', 'a reserved address is DK007');
select tests.expect_error(format($q$select public.change_profile_slug(%L, 'owner-a')$q$, :'pv'),
  'DK008', 'a taken address is DK008');
select tests.as_user(:'uid_b');
select tests.expect_error(format($q$select public.change_profile_slug(%L, 'stolen-name')$q$, :'pv'),
  'DK003', 'another organizer cannot change the address');
select tests.as_anon();
select tests.expect_error(format($q$select public.change_profile_slug(%L, 'anon-name')$q$, :'pv'),
  '42501', 'anon cannot execute change_profile_slug');

-- After the first approval the address is fixed.
select tests.as_superuser();
update public.profiles
   set first_approved_revision_id = :'rv', approved_by = :'uid_f', approved_at = now()
 where id = :'pv';
select tests.as_user(:'uid_v');
select tests.expect_error(format($q$select public.change_profile_slug(%L, 'links-late')$q$, :'pv'),
  'DK003', 'the address is fixed after the first approval');
select tests.as_superuser();
select tests.expect_true(format($q$select slug = 'links-neu' from public.profiles where id = %L$q$, :'pv'),
  'the fixed address did not change');

-- ===========================================================================
-- 7f. Withdrawing a submission and the required block (Slice 8)
-- ===========================================================================
\set uid_e 'e0000000-0000-0000-0000-00000000000e'
select tests.as_superuser();
insert into auth.users (id, email) values (:'uid_e', 'owner-e@example.test');
select tests.as_user(:'uid_f');
select public.provision_profile_owner(:'uid_e', 'owner-e', 'Epsilon Nights') as pe \gset
select tests.as_user(:'uid_e');
select draft_revision_id as re1 from public.profiles where id = :'pe' \gset
select tests.new_profile_image_use(:'pe', true) as use_e \gset
select tests.expect_affected(format('update public.profile_revisions set profile_image_use_id = %L, name = %L, short_intro = %L, official_url = %L where id = %L', :'use_e', 'Epsilon Nights', 'Epsilon.', 'https://epsilon.example.test', :'re1'),
  1, 'E completes the profile draft');
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'e-first-night')$q$, :'pe'),
  1, 'E creates the first event');
select id as ee1 from public.events where slug = 'e-first-night' \gset
select tests.new_event_image_use(:'ee1') as use_ee1 \gset

-- Required block: opening needs the visit mode (the gap check is internal,
-- so it is read as superuser; the owner sees its effect through submitting)
select tests.ev_insert(:'ee1', :'use_ee1', '{"modules":null}') as eve_a \gset
select tests.ev_insert(:'ee1', :'use_ee1', '{"modules":{"visit_mode":{"mode":null,"window_from":null,"window_to":null,"short_visit":null}}}') as eve_b \gset
select tests.ev_insert(:'ee1', :'use_ee1', '{"modules":{"music":{"precision":null,"genres":[]}}}') as eve_c \gset
select tests.ev_insert(:'ee1', :'use_ee1', '{"primary_format":"screening","modules":{"language":{"program":"de","subtitles":null,"subtitle_language":null}}}') as evs_a \gset
select tests.ev_insert(:'ee1', :'use_ee1', '{"primary_format":"screening","modules":{"language":{"program":"original_subtitled","subtitles":"unknown","subtitle_language":null}}}') as evs_b \gset
select tests.ev_insert(:'ee1', :'use_ee1', '{"primary_format":"concert","modules":null}') as eve_d \gset
select tests.ev_insert(:'ee1', :'use_ee1') as eve_ok \gset
select tests.as_superuser();
select tests.expect_true(format('select app_private.event_gaps(%L) = array[%L]', :'eve_a', 'visit_mode'),
  'an opening without modules has the gap visit_mode');
select tests.expect_true(format('select app_private.event_gaps(%L) = array[%L]', :'eve_b', 'visit_mode'),
  'a visit mode block without a value is still a gap');
select tests.expect_true(format('select app_private.event_gaps(%L) = array[%L]', :'eve_c', 'visit_mode'),
  'other blocks do not answer the required block');
select tests.expect_true(format('select app_private.event_gaps(%L) = array[%L]', :'evs_a', 'language'),
  'a screening without subtitles has the gap language');
select tests.expect_true(format('select app_private.event_gaps(%L) = array[]::text[]', :'evs_b'),
  'unknown language and subtitles are valid answers');
select tests.expect_true(format('select app_private.event_gaps(%L) = array[]::text[]', :'eve_d'),
  'a format without a required block has no module gap');
select tests.expect_true(format('select app_private.event_gaps(%L) = array[]::text[]', :'eve_ok'),
  'an opening with the visit mode "unknown" is complete');

select tests.as_user(:'uid_e');
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'eve_a', :'ee1'),
  1, 'E selects an opening without the visit mode');
select tests.expect_error(format('select public.submit_first_publication(%L, %L, %L, %L, true, true)', :'pe', :'re1', :'ee1', :'eve_a'),
  'DK002', 'an opening without the visit mode cannot be submitted', 'event.visit_mode');
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'eve_ok', :'ee1'),
  1, 'E selects a complete opening');

-- A complete pair is handed in
select public.submit_first_publication(:'pe', :'re1', :'ee1', :'eve_ok', true, true);
select tests.expect_count(format($q$select id from public.publication_audit where entity_id in (%L, %L) and action = 'submit_for_review'$q$, :'pe', :'ee1'),
  2, 'the pair is handed in');
select tests.as_superuser();
select tests.expect_true(format($q$select app_private.is_submitted('profile', %L, %L) and app_private.is_submitted('event', %L, %L)$q$, :'pe', :'re1', :'ee1', :'eve_ok'),
  'is_submitted is true for a handed-in pair');

-- Withdrawing
select tests.as_anon();
select tests.expect_error(format('select public.withdraw_submission(%L, %L)', :'pe', :'re1'),
  '42501', 'anon cannot execute withdraw_submission');
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.withdraw_submission(%L, %L)', :'pe', :'re1'),
  '42501', 'another owner cannot withdraw E''s submission');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.withdraw_submission(%L, %L)', :'pe', :'re1'),
  '42501', 'the founder cannot withdraw an owner''s submission');
select tests.as_user(:'uid_e');
select tests.expect_error(format('select public.withdraw_submission(%L, %L)', :'pe', gen_random_uuid()),
  'DK001', 'a stale profile revision cannot be withdrawn');
select tests.expect_count(format($q$select id from public.publication_audit where entity_id in (%L, %L) and action = 'withdraw'$q$, :'pe', :'ee1'),
  0, 'refused withdrawals leave no audit row');
select public.withdraw_submission(:'pe', :'re1');
select tests.expect_count(format($q$select id from public.publication_audit where entity_id in (%L, %L) and action = 'withdraw'$q$, :'pe', :'ee1'),
  2, 'the withdrawal is audited for profile and event');
select public.withdraw_submission(:'pe', :'re1');
select tests.expect_count(format($q$select id from public.publication_audit where entity_id in (%L, %L) and action = 'withdraw'$q$, :'pe', :'ee1'),
  2, 'withdrawing twice adds nothing');
select tests.as_superuser();
select tests.expect_true(format($q$select not app_private.is_submitted('profile', %L, %L) and not app_private.is_submitted('event', %L, %L)$q$, :'pe', :'re1', :'ee1', :'eve_ok'),
  'after the withdrawal nothing is handed in');

-- The founder cannot decide a withdrawn submission
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.approve_first_publication(%L, %L, %L, %L)', :'pe', :'re1', :'ee1', :'eve_ok'),
  'DK003', 'a withdrawn submission cannot be approved');
select tests.expect_error(format('select public.request_profile_changes(%L, %L, %L, %L)', :'pe', :'re1', 'Is the venue right?', :'eve_ok'),
  'DK003', 'a withdrawn submission cannot get a question');
select tests.as_superuser();
select tests.expect_true(format($q$select first_approved_revision_id is null and publication_state = 'private' from public.profiles where id = %L$q$, :'pe'),
  'a refused approval of a withdrawn submission leaves the profile private');

-- The unchanged revisions can be handed in again
select tests.as_user(:'uid_e');
select public.submit_first_publication(:'pe', :'re1', :'ee1', :'eve_ok', true, true);
select tests.as_superuser();
select tests.expect_true(format($q$select app_private.is_submitted('profile', %L, %L) and app_private.is_submitted('event', %L, %L)$q$, :'pe', :'re1', :'ee1', :'eve_ok'),
  'a withdrawn pair can be handed in again');

-- A question ends the owner's right to withdraw
select tests.as_user(:'uid_f');
select public.request_profile_changes(:'pe', :'re1', 'Is the venue right?', :'eve_ok');
select tests.as_user(:'uid_e');
select tests.expect_error(format('select public.withdraw_submission(%L, %L)', :'pe', :'re1'),
  'DK003', 'a submission with a question cannot be withdrawn');

-- After the first approval there is nothing to withdraw
select tests.as_user(:'uid_d');
select tests.expect_error(format('select public.withdraw_submission(%L, %L)', :'pc', :'rc1'),
  'DK003', 'an approved profile cannot be withdrawn');
select tests.as_superuser();

-- ===========================================================================
-- 7g. Changing a live profile: declarations and discarding a draft (Slice 10)
-- ===========================================================================
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.publish_profile(%L, %L, %L)', :'pa', :'r2', :'r2'),
  '22023', 'publishing without the declarations is refused (defaults)');
select tests.expect_error(format('select public.publish_profile(%L, %L, %L, true, false)', :'pa', :'r2', :'r2'),
  '22023', 'publishing needs the second declaration');
select tests.expect_error(format('select public.publish_profile(%L, %L, %L, false, true)', :'pa', :'r2', :'r2'),
  '22023', 'publishing needs the first declaration');

select tests.expect_affected(
  format($q$insert into public.profile_revisions (profile_id, name, short_intro, public_contact, profile_image_use_id, created_by) values (%L, 'Discard me', 'Will be thrown away', 'x@example.test', %L, %L)$q$, :'pa', :'use_a', :'uid_a'),
  1, 'A starts a new draft of the live profile');
select id as rd from public.profile_revisions where profile_id = :'pa' and name = 'Discard me' \gset
select tests.expect_affected(format('update public.profiles set draft_revision_id = %L where id = %L', :'rd', :'pa'),
  1, 'A points the draft at the new revision');

select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.discard_profile_draft(%L, %L)', :'pa', :'rd'),
  '42501', 'B cannot discard A''s draft');
select tests.as_anon();
select tests.expect_error(format('select public.discard_profile_draft(%L, %L)', :'pa', :'rd'),
  '42501', 'anon cannot execute discard_profile_draft');
select tests.as_user(:'uid_e');
select tests.expect_error(format('select public.discard_profile_draft(%L, %L)', :'pe', :'re1'),
  'DK003', 'a profile that never went live has no draft to discard');

select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.discard_profile_draft(%L, %L)', :'pa', gen_random_uuid()),
  'DK001', 'a stale draft expectation is refused');
select public.discard_profile_draft(:'pa', :'rd');
select tests.expect_count(format('select id from public.profile_revisions where id = %L', :'rd'), 0,
  'the discarded draft row is gone');
select tests.expect_true(format('select draft_revision_id = published_revision_id from public.profiles where id = %L', :'pa'),
  'the draft pointer is back on the published revision');
select tests.expect_count(format('select id from public.profile_revisions where id = %L', :'r2'), 1,
  'the published revision is untouched');
select tests.expect_error(format('select public.discard_profile_draft(%L, %L)', :'pa', :'rd'),
  'DK003', 'discarding twice finds nothing to discard');
select tests.as_superuser();
select tests.expect_true(format($q$select count(*) = 1 from public.publication_audit where entity_id = %L and revision_id = %L and action = 'discard_draft'$q$, :'pa', :'rd'),
  'discarding leaves an audit row');

-- ===========================================================================
-- 7h. Discarding the draft of an event that was never published (Slice 11)
-- ===========================================================================
-- The Storage service sets this itself for its deletes; on a real Supabase stack a
-- direct delete is otherwise refused by storage.protect_delete().
select set_config('storage.allow_delete_query', 'true', false);
select tests.as_user(:'uid_a');
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'discard-me-event')$q$, :'pa'),
  1, 'A creates an event to throw away');
select id as ed from public.events where slug = 'discard-me-event' \gset
select tests.new_event_image_use(:'ed', false) as use_ed \gset
select tests.ev_insert(:'ed', :'use_ed') as evd \gset
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'evd', :'ed'),
  1, 'A selects the draft of the throw-away event');
select a.private_object_path as path_ed
  from public.media_assets a join public.media_uses u on u.asset_id = a.id
 where u.id = :'use_ed' \gset
select tests.expect_affected(format($q$insert into storage.objects (bucket_id, name) values ('private-media', %L)$q$, :'path_ed'),
  1, 'the original of the draft image is uploaded');
select tests.expect_affected(format($q$delete from storage.objects where bucket_id = 'private-media' and name = %L$q$, :'path_ed'),
  0, 'a file that an image use still refers to cannot be deleted');

select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.discard_event_draft(%L, %L)', :'ed', :'evd'),
  '42501', 'B cannot discard A''s event draft');
select tests.expect_affected(format($q$delete from storage.objects where bucket_id = 'private-media' and name = %L$q$, :'path_ed'),
  0, 'B cannot delete A''s file');
select tests.as_anon();
select tests.expect_error(format('select public.discard_event_draft(%L, %L)', :'ed', :'evd'),
  '42501', 'anon cannot execute discard_event_draft');

select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.discard_event_draft(%L, %L)', :'e3', gen_random_uuid()),
  'DK003', 'a published event cannot be discarded');
select tests.expect_error(format('select public.discard_event_draft(%L, %L)', :'ed', gen_random_uuid()),
  'DK001', 'a stale draft expectation is refused');

-- Submitted: refused while the submission stands and after any confirmation.
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'submitted-event')$q$, :'pa'),
  1, 'A creates an event that will be submitted');
select id as es from public.events where slug = 'submitted-event' \gset
select tests.new_event_image_use(:'es', false) as use_es \gset
select tests.ev_insert(:'es', :'use_es') as evs \gset
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'evs', :'es'),
  1, 'A selects its draft');
select tests.as_superuser();
insert into public.publication_audit (actor_id, entity_type, entity_id, revision_id, action)
values (:'uid_a', 'event', :'es', :'evs', 'submit_for_review');
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.discard_event_draft(%L, %L)', :'es', :'evs'),
  'DK003', 'an event in review cannot be discarded');
select tests.as_superuser();
insert into public.publication_audit (actor_id, entity_type, entity_id, revision_id, action)
values (:'uid_a', 'event', :'es', :'evs', 'withdraw');
update public.event_revisions set confirmed_at = now(), confirmed_by = :'uid_a' where id = :'evs';
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.discard_event_draft(%L, %L)', :'es', :'evs'),
  'DK003', 'an event that was submitted before cannot be discarded (frozen revision)');

-- The throw-away event goes, with its revisions, image rows and file.
select public.discard_event_draft(:'ed', :'evd') as gone \gset
select tests.expect_true(format($q$select %L::text[] = array[%L]$q$, :'gone', :'path_ed'),
  'the function returns the path of the file that is no longer referenced');
select tests.expect_count(format('select id from public.events where id = %L', :'ed'), 0,
  'the event is gone');
select tests.expect_count(format('select id from public.event_revisions where event_id = %L', :'ed'), 0,
  'its revisions are gone');
select tests.expect_count(format('select id from public.media_uses where id = %L', :'use_ed'), 0,
  'its image use is gone');
select tests.expect_count(format('select a.id from public.media_assets a where a.private_object_path = %L', :'path_ed'), 0,
  'its image asset is gone');
select tests.expect_affected(format($q$delete from storage.objects where bucket_id = 'private-media' and name = %L$q$, :'path_ed'),
  1, 'the file of the discarded draft can now be deleted by its owner');
select tests.expect_error(format('select public.discard_event_draft(%L, %L)', :'ed', :'evd'),
  '42501', 'discarding twice finds nothing');
select tests.as_superuser();
select set_config('storage.allow_delete_query', 'false', false);
select tests.expect_true(format($q$select count(*) = 1 from public.publication_audit where entity_id = %L and revision_id = %L and action = 'discard_draft'$q$, :'ed', :'evd'),
  'discarding leaves an audit row');
select tests.expect_count(format('select id from public.events where id = any (%L::uuid[])', array[:'e3'::uuid]), 1,
  'other events are untouched');

-- ===========================================================================
-- 7i. Changing a live event (Slice 12): declarations and discarding changes
-- ===========================================================================
select tests.as_user(:'uid_a');
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'live-change-event')$q$, :'pa'),
  1, 'A creates an event that will go live');
select id as el from public.events where slug = 'live-change-event' \gset
select tests.new_event_image_use(:'el', true) as use_l1 \gset
select tests.ev_insert(:'el', :'use_l1') as evl1 \gset
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'evl1', :'el'),
  1, 'A selects the first draft');
select tests.as_superuser();
update public.media_uses set public_object_path = 'public/events/' || id where id = :'use_l1';
select tests.as_user(:'uid_f');
select public.approve_first_event(:'el', :'evl1');
select tests.as_user(:'uid_a');
select public.publish_event(:'el', :'evl1', null, 0, 'scheduled', true, true);

-- A change to the live event: a new draft that carries its own picture.
select tests.new_event_image_use(:'el', true) as use_l2 \gset
select tests.ev_insert(:'el', :'use_l2', '{"title":"Changed Title"}') as evl2 \gset
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'evl2', :'el'),
  1, 'A selects the changed draft of the live event');
select a.private_object_path as path_l2
  from public.media_assets a join public.media_uses u on u.asset_id = a.id
 where u.id = :'use_l2' \gset

select tests.expect_error(format($q$select public.publish_event(%L, %L, %L, 1, 'scheduled')$q$, :'el', :'evl2', :'evl1'),
  '22023', 'changes to a live event need both declarations too');
select tests.expect_error(format($q$select public.publish_event(%L, %L, %L, 1, 'scheduled', true, false)$q$, :'el', :'evl2', :'evl1'),
  '22023', 'one declaration is not enough for changes either');

select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.discard_event_changes(%L, %L)', :'el', :'evl2'),
  '42501', 'B cannot discard A''s changes');
select tests.as_anon();
select tests.expect_error(format('select public.discard_event_changes(%L, %L)', :'el', :'evl2'),
  '42501', 'anon cannot execute discard_event_changes');

select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.discard_event_changes(%L, %L)', :'el', gen_random_uuid()),
  'DK001', 'a stale draft expectation is refused');
select public.discard_event_changes(:'el', :'evl2') as gone_l \gset
select tests.expect_true(format($q$select %L::text[] = array[%L]$q$, :'gone_l', :'path_l2'),
  'the function returns the original of the picture that only the draft used');
select tests.as_superuser();
select tests.expect_true(format($q$select draft_revision_id = published_revision_id and published_revision_id = %L from public.events where id = %L$q$, :'evl1', :'el'),
  'the draft pointer is back on the published revision');
select tests.expect_count(format('select id from public.event_revisions where id = %L', :'evl2'), 0,
  'the discarded draft row is gone');
select tests.expect_count(format('select id from public.event_revisions where id = %L', :'evl1'), 1,
  'the published revision is untouched');
select tests.expect_count(format('select id from public.media_uses where id = %L', :'use_l2'), 0,
  'the picture use of the draft is gone');
select tests.expect_count(format('select id from public.media_uses where id = %L', :'use_l1'), 1,
  'the picture use of the public version stays');
select tests.expect_true(format($q$select count(*) = 1 from public.publication_audit where entity_id = %L and revision_id = %L and action = 'discard_draft'$q$, :'el', :'evl2'),
  'discarding the changes leaves an audit row');
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.discard_event_changes(%L, %L)', :'el', :'evl2'),
  'DK003', 'discarding twice finds nothing to discard');
select tests.expect_error(format('select public.discard_event_changes(%L, %L)', :'el', :'evl1'),
  'DK003', 'the published revision itself cannot be discarded');
select tests.as_superuser();

-- ===========================================================================
-- 7j. A page must not publish a stand of the draft that it did not show
-- ===========================================================================
select tests.as_user(:'uid_a');
select tests.new_event_image_use(:'el', true) as use_l3 \gset
select tests.ev_insert(:'el', :'use_l3', '{"title":"Third Title"}') as evl3 \gset
select tests.expect_affected(format('update public.events set draft_revision_id = %L where id = %L', :'evl3', :'el'),
  1, 'A selects a third draft of the live event');
select content_version as v0 from public.event_revisions where id = :'evl3' \gset
select tests.expect_true(format('select %s = 1', :'v0'), 'a new revision starts at version 1');

select tests.expect_affected(format($q$update public.event_revisions set description = 'Saved in a second tab' where id = %L$q$, :'evl3'),
  1, 'the draft is edited in place');
select content_version as v1 from public.event_revisions where id = :'evl3' \gset
select tests.expect_true(format('select %s = %s + 1', :'v1', :'v0'), 'a change of content raises the version');

select tests.expect_affected(format($q$update public.event_revisions set description = 'Saved in a second tab' where id = %L$q$, :'evl3'),
  1, 'saving the same content again');
select tests.expect_true(format('select content_version = %s from public.event_revisions where id = %L', :'v1', :'evl3'),
  'the same content leaves the version as it is');
select tests.expect_error(format($q$update public.event_revisions set content_version = 99 where id = %L$q$, :'evl3'),
  '42501', 'an owner cannot set the version');

select state_version as sv from public.events where id = :'el' \gset
select tests.expect_error(format($q$select public.publish_event(%L, %L, %L, %s, 'scheduled', true, true, %s)$q$, :'el', :'evl3', :'evl1', :'sv', :'v0'),
  'DK001', 'a page that showed the older stand of the draft publishes nothing');
select tests.expect_true(format('select published_revision_id = %L from public.events where id = %L', :'evl1', :'el'),
  'the public revision did not change');
select public.publish_event(:'el', :'evl3', :'evl1', :'sv', 'scheduled', true, true, :'v1');
select tests.expect_true(format('select published_revision_id = %L from public.events where id = %L', :'evl3', :'el'),
  'the page that showed the current stand publishes it');
select tests.as_superuser();

-- ===========================================================================
-- 10. Capture runs (Welle 2, Slice 1): flyer and text reading
-- ===========================================================================
-- One open run per profile (migration 20261207100000): every run of this
-- section gets a profile of its own, except run1 (profile pa, linked below).
select tests.as_user(:'uid_f');
select public.provision_profile_owner(:'uid_a', 'cap-owner-2', 'Capture 2') as pc2 \gset
select public.provision_profile_owner(:'uid_a', 'cap-owner-3', 'Capture 3') as pc3 \gset
select public.provision_profile_owner(:'uid_a', 'cap-owner-4', 'Capture 4') as pc4 \gset
select public.provision_profile_owner(:'uid_a', 'cap-owner-5', 'Capture 5') as pc5 \gset
select public.provision_profile_owner(:'uid_a', 'cap-owner-6', 'Capture 6') as pc6 \gset
select public.provision_profile_owner(:'uid_a', 'cap-owner-7', 'Capture 7') as pc7 \gset
select public.provision_profile_owner(:'uid_a', 'cap-owner-8', 'Capture 8') as pc8 \gset
select public.provision_profile_owner(:'uid_a', 'cap-owner-9', 'Capture 9') as pc9 \gset

select tests.as_superuser();
insert into public.media_assets (uploader_id, private_object_path, mime_type)
values (:'uid_a', :'uid_a' || '/cap-1.jpg', 'image/jpeg') returning id as ca1 \gset
insert into public.media_assets (uploader_id, private_object_path, mime_type)
values (:'uid_a', :'uid_a' || '/cap-2.png', 'image/png') returning id as ca2 \gset
insert into public.media_assets (uploader_id, private_object_path, mime_type)
values (:'uid_a', :'uid_a' || '/cap-3.webp', 'image/webp') returning id as ca3 \gset
insert into public.media_assets (uploader_id, private_object_path, mime_type)
values (:'uid_a', :'uid_a' || '/cap-4.jpg', 'image/jpeg') returning id as ca4 \gset
insert into public.media_assets (uploader_id, private_object_path, mime_type)
values (:'uid_b', :'uid_b' || '/cap-b.jpg', 'image/jpeg') returning id as cb1 \gset

-- Input checks
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.create_capture_run(%L, %L::uuid[], null)', :'pa', '{}'),
  '22023', 'a reading needs a flyer or a text', 'no_input');
select tests.expect_error(format('select public.create_capture_run(%L, %L::uuid[], %L)', :'pa', '{}', '   '),
  '22023', 'a blank text is no input', 'no_input');
select tests.expect_error(format('select public.create_capture_run(%L, array[%L,%L,%L,%L]::uuid[], null)', :'pa', :'ca1', :'ca2', :'ca3', :'ca4'),
  '22023', 'at most three flyers', 'too_many_images');
select tests.expect_error(format('select public.create_capture_run(%L, %L::uuid[], repeat(%L, 20001))', :'pa', '{}', 'x'),
  '22023', 'the text has a limit', 'text_too_long');
select tests.expect_error(format('select public.create_capture_run(%L, array[%L]::uuid[], null)', :'pa', :'cb1'),
  '22023', 'a flyer of another user is refused', 'asset_invalid');
select tests.expect_error(format('select public.create_capture_run(%L, array[%L,%L]::uuid[], null)', :'pa', :'ca1', :'ca1'),
  '22023', 'the same flyer twice is refused', 'asset_invalid');
select tests.expect_error(format('select public.create_capture_run(%L, array[%L]::uuid[], null)', :'pb', :'ca1'),
  '42501', 'a profile of another owner is refused');
select tests.as_anon();
select tests.expect_error(format('select public.create_capture_run(%L, %L::uuid[], %L)', :'pa', '{}', 'Text'),
  '42501', 'anon cannot start a reading');

-- Starting a reading
select tests.as_user(:'uid_a');
select public.create_capture_run(:'pa', array[:'ca1', :'ca2']::uuid[], '  Fr 20.11., Einlass 21 Uhr  ') as run1 \gset
select public.create_capture_run(:'pc2', '{}'::uuid[], 'Only a text') as run2 \gset
select public.create_capture_run(:'pc3', array[:'ca3']::uuid[], null) as run3 \gset
select tests.expect_true(format($q$select status = 'queued' and source_text = 'Fr 20.11., Einlass 21 Uhr' and attempts = 0 and result is null from public.capture_runs where id = %L$q$, :'run1'),
  'a new run is queued and keeps the trimmed text');
select tests.expect_true(format($q$select count(*) = 2 and min(position) = 1 and max(position) = 2 from public.capture_run_flyers where run_id = %L$q$, :'run1'),
  'the flyers keep their order');
select tests.expect_count('select id from public.capture_runs', 3, 'A sees the own runs');

-- Access
select tests.as_user(:'uid_b');
select tests.expect_count('select id from public.capture_runs', 0, 'B sees no run of A');
select tests.expect_count('select run_id from public.capture_run_flyers', 0, 'B sees no flyer link of A');
select tests.as_superuser();
select tests.as_user(:'uid_f');
select tests.expect_count('select id from public.capture_runs', 0, 'the founder has no read access to the material');
select tests.as_anon();
select tests.expect_error('select id from public.capture_runs', '42501', 'anon cannot read runs');
select tests.as_user(:'uid_a');
select tests.expect_error(format('insert into public.capture_runs (owner_id, profile_id, source_text) values (%L, %L, %L)', :'uid_a', :'pa', 'x'),
  '42501', 'no direct insert of a run');
select tests.expect_error(format($q$update public.capture_runs set status = 'done' where id = %L$q$, :'run1'),
  '42501', 'no direct update of a run');
select tests.expect_error(format('delete from public.capture_runs where id = %L', :'run1'),
  '42501', 'no direct delete of a run');
select tests.expect_error(format('insert into public.capture_run_flyers (run_id, position, asset_id) values (%L, 3, %L)', :'run1', :'ca3'),
  '42501', 'no direct insert of a flyer link');
select tests.expect_error(format('select public.claim_capture_run(%L)', :'run1'),
  '42501', 'an owner cannot claim a run');
select tests.expect_error(format($q$select public.finish_capture_run(%L, 'done', '{}'::jsonb, 'm', null)$q$, :'run1'),
  '42501', 'an owner cannot finish a run');
select tests.expect_error('select public.purge_capture_runs()', '42501', 'an owner cannot purge');

-- The worker (service role)
select tests.as_superuser();
set role service_role;
select tests.expect_true(format($q$select status = 'running' and attempts = 1 and claimed_at is not null from public.claim_capture_run(%L)$q$, :'run1'),
  'the worker claims a queued run');
select tests.expect_true(format('select id is null from public.claim_capture_run(%L)', :'run1'),
  'a run that is running is not claimed twice');
select tests.expect_true(format('select id is null from public.claim_capture_run(%L)', '00000000-0000-0000-0000-000000000000'),
  'an unknown run is not claimed');
select tests.expect_error(format($q$select public.finish_capture_run(%L, 'running', null, 'm', null)$q$, :'run1'),
  '22023', 'a run cannot be finished as running');
select tests.expect_true(format($q$select public.finish_capture_run(%L, 'done', '{"fields":{"title":{"value":"x"}}}'::jsonb, 'test-model', null)$q$, :'run1'),
  'the worker finishes the run with a result');
select tests.expect_true(format($q$select not public.finish_capture_run(%L, 'done', '{}'::jsonb, 'm', null)$q$, :'run1'),
  'a finished run cannot be finished again');
select tests.expect_true(format('select id is null from public.claim_capture_run(%L)', :'run1'),
  'a finished run is not claimed');
-- empty, failed and the checks
select public.claim_capture_run(:'run2');
select tests.expect_error(format($q$select public.finish_capture_run(%L, 'done', null, 'm', null)$q$, :'run2'),
  '23514', 'a finished reading needs a result');
select tests.expect_error(format($q$select public.finish_capture_run(%L, 'failed', null, 'm', 'bogus')$q$, :'run2'),
  '23514', 'a failure needs a known code');
select tests.expect_true(format($q$select public.finish_capture_run(%L, 'empty', null, 'test-model', null)$q$, :'run2'),
  'a reading that found nothing ends as empty');
select tests.expect_true(format($q$select status = 'empty' and result is null and finished_at is not null from public.capture_runs where id = %L$q$, :'run2'),
  'the empty run has no result');
-- stale claims and attempts
select public.claim_capture_run(:'run3');
select tests.expect_true(format('select id is null from public.claim_capture_run(%L)', :'run3'),
  'a recent claim of another worker blocks');
reset role;
update public.capture_runs set claimed_at = now() - interval '11 minutes' where id = :'run3';
set role service_role;
select tests.expect_true(format('select attempts = 2 from public.claim_capture_run(%L)', :'run3'),
  'a stale claim can be taken over');
reset role;
update public.capture_runs set claimed_at = now() - interval '11 minutes' where id = :'run3';
set role service_role;
select tests.expect_true(format('select attempts = 3 from public.claim_capture_run(%L)', :'run3'),
  'the third attempt is the last');
reset role;
update public.capture_runs set claimed_at = now() - interval '11 minutes' where id = :'run3';
set role service_role;
select tests.expect_true(format('select id is null from public.claim_capture_run(%L)', :'run3'),
  'no fourth attempt');
reset role;
select tests.expect_true(format($q$select status = 'failed' and error_code = 'too_many_attempts' and finished_at is not null from public.capture_runs where id = %L$q$, :'run3'),
  'the run ends as failed after three attempts');

-- The owner sees the outcome
select tests.as_user(:'uid_a');
select tests.expect_true(format($q$select result #>> '{fields,title,value}' = 'x' and model = 'test-model' from public.capture_runs where id = %L$q$, :'run1'),
  'the owner reads the result');
select tests.expect_true(format($q$select status = 'failed' and error_code = 'too_many_attempts' from public.capture_runs where id = %L$q$, :'run3'),
  'the owner reads the failure');

-- Linking to an event draft
select tests.as_user(:'uid_a');
insert into public.events (organizer_id, slug) values (:'pc3', 'capture-failed-run-event') returning id as el3 \gset
select tests.expect_error(format('select public.link_capture_run_event(%L, %L)', :'run3', :'el3'),
  'DK003', 'a failed run cannot be linked');
select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.link_capture_run_event(%L, %L)', :'run1', :'el'),
  '42501', 'B cannot link the run of A');
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.link_capture_run_event(%L, %L)', :'run1', '00000000-0000-0000-0000-000000000000'),
  '42501', 'an unknown event cannot be linked');
select public.link_capture_run_event(:'run1', :'el');
select tests.expect_true(format('select event_id = %L and event_linked_at is not null from public.capture_runs where id = %L', :'el', :'run1'),
  'the run is linked to the event');
select tests.expect_error(format('select public.link_capture_run_event(%L, %L)', :'run1', :'el'),
  'DK003', 'a run is linked once');

-- Every change of the event draft counts as a change of the material
select tests.as_superuser();
alter table public.capture_runs disable trigger capture_runs_touch_updated_at;
update public.capture_runs set updated_at = now() - interval '40 days' where id = :'run1';
alter table public.capture_runs enable trigger capture_runs_touch_updated_at;
select tests.expect_true(format($q$select updated_at < now() - interval '39 days' from public.capture_runs where id = %L$q$, :'run1'), 'fixture: the run looks 40 days old');
select tests.as_user(:'uid_a');
select tests.new_event_image_use(:'el', true) as use_c1 \gset
select tests.ev_insert(:'el', :'use_c1', '{"title":"Capture touch"}') as evc1 \gset
select tests.as_superuser();
select tests.expect_true(format('select updated_at > now() - interval ''1 minute'' from public.capture_runs where id = %L', :'run1'),
  'a new draft revision of the event renews the retention clock');

-- Retention
select tests.expect_count(format('select 1 from public.event_revisions where id = %L', :'evc1'), 1,
  'the extra revision exists (fixture check)');
set role service_role;
select tests.expect_true($q$select cardinality(public.purge_capture_runs()) = 2$q$,
  'purge removes the run whose event is published and returns its two files');
reset role;
select tests.expect_count(format('select id from public.capture_runs where id = %L', :'run1'), 0,
  'the run of a published event is gone');
select tests.expect_count(format('select run_id from public.capture_run_flyers where run_id = %L', :'run1'), 0,
  'its flyer links are gone');
select tests.expect_count(format('select id from public.media_assets where id in (%L, %L)', :'ca1', :'ca2'), 0,
  'its unused originals are gone');
select tests.expect_count(format('select id from public.capture_runs where id in (%L, %L)', :'run2', :'run3'), 2,
  'recent unlinked runs stay');

-- Old runs go; a flyer chosen as event image stays
select tests.as_user(:'uid_a');
select public.create_capture_run(:'pc4', array[:'ca4']::uuid[], null) as run4 \gset
insert into public.media_uses (asset_id, event_id, role, alt_text)
values (:'ca4', :'el', 'event_image', 'Chosen flyer');
select tests.as_superuser();
alter table public.capture_runs disable trigger capture_runs_touch_updated_at;
update public.capture_runs set updated_at = now() - interval '31 days' where id in (:'run2', :'run4');
alter table public.capture_runs enable trigger capture_runs_touch_updated_at;
set role service_role;
select tests.expect_true($q$select cardinality(public.purge_capture_runs()) = 0$q$,
  'old runs go, but no file that is used as event image');
reset role;
select tests.expect_count(format('select id from public.capture_runs where id in (%L, %L)', :'run2', :'run4'), 0,
  'runs older than 30 days are gone');
select tests.expect_count(format('select id from public.media_assets where id = %L', :'ca4'), 1,
  'a flyer chosen as event image is kept');

-- Throwing a run away
select tests.as_user(:'uid_a');
select public.create_capture_run(:'pc5', '{}'::uuid[], 'Discard me') as run5 \gset
select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.discard_capture_run(%L)', :'run5'), '42501',
  'B cannot discard the run of A');
select tests.as_user(:'uid_a');
select tests.expect_true(format('select cardinality(public.discard_capture_run(%L)) = 0', :'run5'),
  'the owner discards a text-only run');
select tests.expect_count(format('select id from public.capture_runs where id = %L', :'run5'), 0,
  'the discarded run is gone');
select tests.expect_error(format('select public.discard_capture_run(%L)', :'run5'), '42501',
  'a discarded run cannot be discarded again');
select tests.as_superuser();
insert into public.media_assets (uploader_id, private_object_path, mime_type)
values (:'uid_a', :'uid_a' || '/cap-5.jpg', 'image/jpeg') returning id as ca5 \gset
select tests.as_user(:'uid_a');
select public.create_capture_run(:'pc6', array[:'ca5']::uuid[], null) as run6 \gset
select tests.expect_true(format($q$select public.discard_capture_run(%L) = array[%L]$q$, :'run6', :'uid_a' || '/cap-5.jpg'),
  'discarding returns the path of the original that nobody uses any more');
select tests.as_superuser();

-- One open run per profile
select tests.as_user(:'uid_a');
select public.create_capture_run(:'pc5', '{}'::uuid[], 'First') as run5b \gset
select tests.expect_error(format('select public.create_capture_run(%L, %L::uuid[], %L)', :'pc5', '{}', 'Second'),
  'DK003', 'a second open run of the same profile is refused', 'run_open');
select tests.as_superuser();
select tests.expect_error(format('insert into public.capture_runs (owner_id, profile_id, source_text) values (%L, %L, %L)', :'uid_a', :'pc5', 'Race'),
  '23505', 'the index refuses a second open run even without the function');
select tests.as_user(:'uid_a');
select tests.expect_true(format('select cardinality(public.discard_capture_run(%L)) = 0', :'run5b'),
  'the open run is thrown away');
select public.create_capture_run(:'pc5', '{}'::uuid[], 'Again') as run5c \gset
select tests.expect_ok(format('select public.discard_capture_run(%L)', :'run5c'),
  'after throwing the open run away a new one can start');

-- Try again after a failure
select tests.as_user(:'uid_a');
select public.create_capture_run(:'pc6', '{}'::uuid[], 'Retry me') as run6r \gset
select tests.expect_error(format('select public.retry_capture_run(%L)', :'run6r'), 'DK003',
  'a run that did not fail cannot be retried');
select tests.as_superuser();
select public.claim_capture_run(:'run6r');
select public.finish_capture_run(:'run6r', 'failed', null, 'test-model', 'provider_unavailable');
select tests.as_user(:'uid_b');
select tests.expect_error(format('select public.retry_capture_run(%L)', :'run6r'), '42501',
  'B cannot retry the run of A');
select tests.as_anon();
select tests.expect_error(format('select public.retry_capture_run(%L)', :'run6r'), '42501',
  'anon cannot retry a run');
select tests.as_user(:'uid_a');
select public.retry_capture_run(:'run6r');
select tests.expect_true(format($q$select status = 'queued' and attempts = 0 and error_code is null and finished_at is null and claimed_at is null from public.capture_runs where id = %L$q$, :'run6r'),
  'a failed run goes back to the queue with fresh attempts');
select tests.expect_error(format('select public.retry_capture_run(%L)', :'run6r'), 'DK003',
  'a queued run cannot be retried again');
select tests.expect_ok(format('select public.discard_capture_run(%L)', :'run6r'), 'cleanup: the retried run is thrown away');

-- Originals that nobody uses go after a day
select tests.as_superuser();
insert into public.media_assets (uploader_id, private_object_path, mime_type, created_at)
values (:'uid_a', :'uid_a' || '/orphan-old.jpg', 'image/jpeg', now() - interval '2 days');
insert into public.media_assets (uploader_id, private_object_path, mime_type)
values (:'uid_a', :'uid_a' || '/orphan-new.jpg', 'image/jpeg');
insert into public.media_assets (uploader_id, private_object_path, mime_type, created_at)
values (:'uid_a', :'uid_a' || '/orphan-used.jpg', 'image/jpeg', now() - interval '2 days')
returning id as ou \gset
insert into public.media_uses (asset_id, event_id, role, alt_text)
values (:'ou', :'el', 'event_image', 'Used');
insert into public.media_assets (uploader_id, private_object_path, mime_type, created_at)
values (:'uid_a', :'uid_a' || '/orphan-flyer.jpg', 'image/jpeg', now() - interval '2 days')
returning id as of \gset
select tests.as_user(:'uid_a');
select public.create_capture_run(:'pc5', array[:'of']::uuid[], null) as run5d \gset
select tests.as_superuser();
set role service_role;
select tests.expect_true(format($q$select public.purge_capture_runs() = array[%L]$q$, :'uid_a' || '/orphan-old.jpg'),
  'the purge removes an abandoned original and returns only its path');
reset role;
select tests.expect_count(format('select id from public.media_assets where private_object_path in (%L, %L, %L)', :'uid_a' || '/orphan-new.jpg', :'uid_a' || '/orphan-used.jpg', :'uid_a' || '/orphan-flyer.jpg'), 3,
  'a new original, a used one and one linked to a run stay');
select tests.as_user(:'uid_a');
select tests.expect_true(format('select cardinality(public.discard_capture_run(%L)) = 1', :'run5d'),
  'cleanup: the run with the flyer is thrown away');
select tests.as_superuser();

-- ===========================================================================
-- 10b. Worker support (Welle 2, Slice 2): release and the call of the function
-- ===========================================================================
select tests.as_user(:'uid_a');
select public.create_capture_run(:'pc7', '{}'::uuid[], 'Release me') as run7 \gset
select tests.expect_error(format('select public.release_capture_run(%L)', :'run7'), '42501',
  'an owner cannot release a run');
select tests.as_anon();
select tests.expect_error(format('select public.release_capture_run(%L)', :'run7'), '42501',
  'anon cannot release a run');
select tests.as_superuser();
set role service_role;
select tests.expect_true(format('select not public.release_capture_run(%L)', :'run7'),
  'a run that is only queued is not released');
select public.claim_capture_run(:'run7');
select tests.expect_true(format('select public.release_capture_run(%L)', :'run7'),
  'a running run goes back to the queue');
reset role;
select tests.expect_true(format($q$select status = 'queued' and claimed_at is null and attempts = 1 and finished_at is null from public.capture_runs where id = %L$q$, :'run7'),
  'the released run is queued, keeps its attempt count and has no claim');
set role service_role;
select tests.expect_true(format('select attempts = 2 from public.claim_capture_run(%L)', :'run7'),
  'a released run is claimed again with the next attempt');
select public.finish_capture_run(:'run7', 'empty', null, 'test-model', null);
select tests.expect_true(format('select not public.release_capture_run(%L)', :'run7'),
  'a finished run is not released');
reset role;

-- Nobody but the database owner calls the Edge Function.
select tests.expect_true($q$
  select not has_function_privilege('anon', 'app_private.call_capture_worker(text)', 'EXECUTE')
     and not has_function_privilege('authenticated', 'app_private.call_capture_worker(text)', 'EXECUTE')
     and not has_function_privilege('service_role', 'app_private.call_capture_worker(text)', 'EXECUTE')
     and has_function_privilege('service_role', 'public.release_capture_run(uuid)', 'EXECUTE')
     and not has_function_privilege('authenticated', 'public.release_capture_run(uuid)', 'EXECUTE')
     and not has_function_privilege('anon', 'public.release_capture_run(uuid)', 'EXECUTE')
$q$, 'execute rights of the worker support functions');
select tests.as_user(:'uid_a');
select tests.expect_error($q$select app_private.call_capture_worker('sweep')$q$, '42501',
  'a signed-in user cannot trigger the worker');
select tests.as_superuser();
select tests.expect_error($q$select app_private.call_capture_worker('drop')$q$, '22023',
  'an unknown action is refused');

-- Without Vault secrets (or without pg_net and Vault at all, as on the plain
-- PostgreSQL of scripts/test-rls.sh) the call does nothing and does not fail
-- (the script stops at the first error).
select app_private.call_capture_worker('sweep');
select app_private.call_capture_worker('purge');
select (to_regnamespace('net') is null and to_regnamespace('vault') is null) as stub_mode \gset

-- Pending runs: none that is old enough, so nothing to sweep.
update public.capture_runs set status = 'failed', error_code = 'provider_error', finished_at = now()
 where status in ('queued', 'running');
select tests.as_user(:'uid_a');
select public.create_capture_run(:'pc8', '{}'::uuid[], 'Pending') as run8 \gset
select tests.as_superuser();
alter table public.capture_runs disable trigger capture_runs_touch_updated_at;
update public.capture_runs set updated_at = now() - interval '30 seconds' where id = :'run8';
alter table public.capture_runs enable trigger capture_runs_touch_updated_at;

\if :stub_mode
-- With stand-ins for pg_net and Vault the logic can be seen.
create schema net;
create schema vault;
create table tests.net_calls (url text, headers jsonb, body jsonb);
create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds integer)
returns bigint language sql as $$
  insert into tests.net_calls values (url, headers, body) returning 1::bigint
$$;
create table vault.secrets_stub (name text primary key, decrypted_secret text);
create view vault.decrypted_secrets as select name, decrypted_secret from vault.secrets_stub;

select app_private.call_capture_worker('sweep');
select tests.expect_count('select 1 from tests.net_calls', 0,
  'pending run but no Vault secrets: no call');

insert into vault.secrets_stub values
  ('capture_worker_url', 'https://worker.example.test/functions/v1/capture-worker'),
  ('capture_worker_secret', 'secret-value-for-the-test-0123456789');
select app_private.call_capture_worker('sweep');
select tests.expect_true($q$
  select count(*) = 1
     and bool_and(url = 'https://worker.example.test/functions/v1/capture-worker')
     and bool_and(body = '{"action": "sweep"}'::jsonb)
     and bool_and(headers ->> 'x-worker-secret' = 'secret-value-for-the-test-0123456789')
     and bool_and(headers ->> 'Content-Type' = 'application/json')
    from tests.net_calls
$q$, 'an old pending run makes the sweep call the function with the secret');

-- A run that stalled while running counts as pending too.
delete from tests.net_calls;
update public.capture_runs set status = 'failed', error_code = 'provider_error', finished_at = now()
 where status in ('queued', 'running');
select tests.as_user(:'uid_a');
select public.create_capture_run(:'pc9', '{}'::uuid[], 'Stalled') as run9 \gset
select tests.as_superuser();
set role service_role;
select public.claim_capture_run(:'run9');
reset role;
select app_private.call_capture_worker('sweep');
select tests.expect_count('select 1 from tests.net_calls', 0, 'a fresh claim is not swept');
update public.capture_runs set claimed_at = now() - interval '11 minutes' where id = :'run9';
select app_private.call_capture_worker('sweep');
select tests.expect_count('select 1 from tests.net_calls', 1, 'a stale claim is swept');

delete from tests.net_calls;
select app_private.call_capture_worker('purge');
select tests.expect_true($q$select count(*) = 1 and bool_and(body = '{"action": "purge"}'::jsonb) from tests.net_calls$q$,
  'the purge call needs no pending run');

drop schema net cascade;
drop schema vault cascade;
drop table tests.net_calls;
\else
-- On a real Supabase stack pg_net and Vault exist. The call must be accepted
-- by the real http_post (argument names and types); the request goes to a
-- port nobody listens on and is dropped by pg_net.
select vault.create_secret('http://127.0.0.1:9/capture-worker', 'capture_worker_url') is not null as ok_url \gset
select vault.create_secret('secret-value-for-the-test-0123456789', 'capture_worker_secret') is not null as ok_secret \gset
select tests.expect_true('select ' || (:'ok_url'::boolean and :'ok_secret'::boolean)::text, 'fixture: Vault secrets created');
select app_private.call_capture_worker('sweep');
select app_private.call_capture_worker('purge');
select tests.expect_true('select true', 'the real pg_net accepts the call of the sweep and the purge');
delete from vault.secrets where name in ('capture_worker_url', 'capture_worker_secret');
\endif

-- ===========================================================================
-- 11. Prepared profiles: assignment to an e-mail address (FDB-07b/c, ORG-101/102)
-- ===========================================================================
\set uid_g 'a1000000-0000-0000-0000-0000000000a1'
\set uid_h 'a2000000-0000-0000-0000-0000000000a2'
\set uid_m 'a3000000-0000-0000-0000-0000000000a3'
select tests.as_superuser();
-- G is the person a profile is prepared for. The address is not confirmed yet.
insert into auth.users (id, email, email_confirmed_at) values
  (:'uid_g', 'prep.g@example.test', null),
  (:'uid_h', 'other-h@example.test', now()),
  (:'uid_m', 'multi@example.test', now());

-- The founder prepares profiles in his own account.
select tests.as_user(:'uid_f');
select public.provision_profile_owner(:'uid_f', 'prep-one', 'Prep One') as pp1 \gset
select public.provision_profile_owner(:'uid_f', 'prep-two', 'Prep Two') as pp2 \gset
select public.provision_profile_owner(:'uid_f', 'prep-three', 'Prep Three') as pp3 \gset
select public.provision_profile_owner(:'uid_f', 'prep-four', 'Prep Four') as pp4 \gset
select public.provision_profile_owner(:'uid_f', 'prep-five', 'Prep Five') as pp5 \gset
select public.provision_profile_owner(:'uid_f', 'prep-six', 'Prep Six') as pp6 \gset
select public.provision_profile_owner(:'uid_f', 'prep-self', 'Prep Self') as pp7 \gset
-- A fresh draft that belongs to someone else (not submitted, no image, no event).
select public.provision_profile_owner(:'uid_h', 'other-owned', 'Other Owned') as pq \gset

-- 11a. Who may assign
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pp1', 'prep.g@example.test'),
  '42501', 'an organizer cannot assign a profile');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pa', 'prep.g@example.test'),
  '42501', 'an organizer cannot assign the own profile either');
select tests.as_anon();
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pp1', 'prep.g@example.test'),
  '42501', 'anon cannot assign a profile');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pq', 'prep.g@example.test'),
  '42501', 'the founder cannot assign a profile he does not own');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', gen_random_uuid(), 'prep.g@example.test'),
  'P0002', 'an unknown profile is not found');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pp1', 'not-an-address'),
  '22023', 'an invalid address is refused');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pp1', '  '),
  '22023', 'an empty address is refused');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pp1', 'a b@example.test'),
  '22023', 'an address with a space is refused');

-- 11b. Which profiles can be assigned
select tests.expect_affected(format($q$insert into public.events (organizer_id, slug) values (%L, 'prep-three-night')$q$, :'pp3'),
  1, 'the founder creates an event on a prepared profile');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pp3', 'prep.g@example.test'),
  'DK003', 'a profile with an event is not assigned');
select draft_revision_id as rp4 from public.profiles where id = :'pp4' \gset
select tests.new_profile_image_use(:'pp4', true) as use_p4 \gset
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pp4', 'prep.g@example.test'),
  'DK003', 'a profile with an image is not assigned');
select tests.as_superuser();
insert into public.publication_audit (actor_id, entity_type, entity_id, action)
values (:'uid_f', 'profile', :'pp5', 'submit_for_review');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pp5', 'prep.g@example.test'),
  'DK003', 'a submitted profile is not assigned');
select tests.expect_count('select id from public.profile_assignments', 0,
  'the refused assignments left no row');

-- 11c. Assigning: lower case address, token only as a hash
select public.assign_profile_to_email(:'pp1', '  Prep.G@Example.TEST ') as tok1 \gset
select tests.expect_true(format($q$select length(%L) = 64$q$, :'tok1'), 'the token is returned once');
select tests.as_superuser();
select tests.expect_true(format($q$
  select a.email = 'prep.g@example.test' and a.status = 'pending'
     and a.token_hash = encode(sha256(convert_to(%L, 'UTF8')), 'hex')
     and a.token_hash <> %L
     and a.token_expires_at between now() + interval '29 days' and now() + interval '31 days'
     and a.claimed_at is null and a.accepted_at is null
    from public.profile_assignments a where a.profile_id = %L$q$, :'tok1', :'tok1', :'pp1'),
  'the address is normalized, only the hash of the token is stored, the link lasts 30 days');
select tests.expect_true(format($q$select not exists (select 1 from public.profile_assignments where token_hash = %L)$q$, :'tok1'),
  'the token itself is not stored');
select tests.expect_true(format($q$select count(*) = 1 from public.publication_audit where entity_id = %L and action = 'assign_profile'$q$, :'pp1'),
  'assigning is logged');
select tests.as_user(:'uid_f');

-- A wrong address is corrected by assigning again; the old link stops working.
select public.assign_profile_to_email(:'pp1', 'wrong@example.test') as tok_old \gset
select public.assign_profile_to_email(:'pp1', 'prep.g@example.test') as tok2 \gset
select tests.expect_true(format($q$select %L <> %L and %L <> %L$q$, :'tok_old', :'tok2', :'tok1', :'tok2'), 'every assignment gets a new token');
select tests.expect_count(format('select 1 from public.profile_assignments where profile_id = %L', :'pp1'), 1,
  'one assignment per profile');
select tests.expect_true(format($q$select email = 'prep.g@example.test' from public.profile_assignments where profile_id = %L$q$, :'pp1'),
  'the new address replaces the old one');
select tests.expect_true(format($q$select count(*) = 3 from public.publication_audit where entity_id = %L and action = 'assign_profile'$q$, :'pp1'),
  'each assignment is logged');

-- 11d. The invitation preview (before sign-in)
select tests.as_anon();
select tests.expect_true(format($q$select public.invitation_preview(%L) = 'Prep One'$q$, :'tok2'),
  'anon sees the profile name for a valid token');
select tests.expect_true(format($q$select public.invitation_preview(%L) is null$q$, :'tok1'), 'a replaced token shows nothing');
select tests.expect_true(format($q$select public.invitation_preview(%L) is null$q$, :'tok_old'), 'the first token shows nothing');
select tests.expect_true($q$select public.invitation_preview('nonsense') is null$q$, 'an unknown token shows nothing');
select tests.expect_true($q$select public.invitation_preview(null) is null$q$, 'a missing token shows nothing');
select tests.expect_true($q$select public.invitation_preview('') is null$q$, 'an empty token shows nothing');
select tests.as_superuser();
update public.profile_assignments set token_expires_at = now() - interval '1 second' where profile_id = :'pp1';
select tests.as_anon();
select tests.expect_true(format($q$select public.invitation_preview(%L) is null$q$, :'tok2'), 'an expired token shows nothing');
select tests.as_superuser();
update public.profile_assignments set token_expires_at = now() + interval '30 days' where profile_id = :'pp1';

-- 11e. Reading the assignments
select tests.as_user(:'uid_f');
select tests.expect_count('select id from public.profile_assignments', 1, 'the founder reads the assignments');
select tests.as_user(:'uid_a');
select tests.expect_count('select id from public.profile_assignments', 0, 'another organizer sees no assignment');
select tests.as_user(:'uid_g');
select tests.expect_count('select id from public.profile_assignments', 0, 'the assigned person sees nothing before the takeover');
select tests.expect_error('select token_hash from public.profile_assignments', '42501', 'nobody reads the token hash');
select tests.expect_error('select assigned_by from public.profile_assignments', '42501', 'nobody reads the account ids');
select tests.expect_error(format($q$insert into public.profile_assignments (profile_id, email, assigned_by) values (%L, 'x@example.test', %L)$q$, :'pp2', :'uid_g'),
  '42501', 'a client cannot insert an assignment');
select tests.expect_error(format($q$update public.profile_assignments set status = 'accepted' where profile_id = %L$q$, :'pp1'),
  '42501', 'a client cannot update an assignment');
select tests.expect_error('delete from public.profile_assignments', '42501', 'a client cannot delete an assignment');
select tests.as_user(:'uid_f');
select tests.expect_error(format($q$update public.profile_assignments set email = 'x@example.test' where profile_id = %L$q$, :'pp1'),
  '42501', 'not even the founder updates an assignment directly');
select tests.as_anon();
select tests.expect_error('select id from public.profile_assignments', '42501', 'anon cannot read assignments');

-- 11f. Taking over
select tests.as_anon();
select tests.expect_error('select public.claim_prepared_profile()', '42501', 'anon cannot claim');
select tests.as_user(:'uid_h');
select tests.expect_true('select public.claim_prepared_profile() = 0', 'a different address takes over nothing');
select tests.as_user(:'uid_g');
select tests.expect_true('select public.claim_prepared_profile() = 0', 'an unconfirmed address takes over nothing');
select tests.as_superuser();
select tests.expect_true(format($q$select owner_id = %L from public.profiles where id = %L$q$, :'uid_f', :'pp1'),
  'the profile still belongs to the founder');
select tests.expect_true(format($q$select status = 'pending' from public.profile_assignments where profile_id = %L$q$, :'pp1'),
  'the assignment is still pending');
update auth.users set email_confirmed_at = now() where id = :'uid_g';
select tests.as_user(:'uid_g');
select tests.expect_true('select public.claim_prepared_profile() = 1', 'the confirmed address takes the profile over');
select tests.expect_true('select public.claim_prepared_profile() = 0', 'a second claim takes over nothing');
select tests.as_superuser();
select tests.expect_true(format($q$
  select p.owner_id = %L and a.status = 'claimed' and a.claimed_by = %L
     and a.claimed_at is not null and a.token_hash is null and a.token_expires_at is null
    from public.profiles p join public.profile_assignments a on a.profile_id = p.id
   where p.id = %L$q$, :'uid_g', :'uid_g', :'pp1'),
  'ownership moved, the assignment is claimed and the token is gone');
select tests.expect_true(format($q$select count(*) = 1 from public.publication_audit where entity_id = %L and action = 'claim_profile' and actor_id = %L$q$, :'pp1', :'uid_g'),
  'the takeover is logged with the new owner as actor');
select tests.expect_true(format($q$select count(*) = 0 from public.profiles where id <> %L and owner_id = %L$q$, :'pp1', :'uid_g'),
  'nothing else moved to the new owner');
select tests.as_anon();
select tests.expect_true(format($q$select public.invitation_preview(%L) is null$q$, :'tok2'), 'the invitation shows nothing after the takeover');

-- The new owner works on the draft; the founder no longer does.
select tests.as_user(:'uid_g');
select tests.expect_count($q$select id from public.my_profiles where slug = 'prep-one'$q$, 1, 'the new owner sees the profile');
select tests.expect_count('select id from public.profile_assignments', 1, 'the new owner reads the own assignment');
select draft_revision_id as rp1 from public.profiles where id = :'pp1' \gset
select tests.expect_affected(format($q$update public.profile_revisions set short_intro = 'Edited by G' where id = %L$q$, :'rp1'),
  1, 'the new owner edits the draft');
select tests.as_user(:'uid_f');
select tests.expect_count($q$select id from public.my_profiles where slug = 'prep-one'$q$, 0, 'the founder no longer owns the profile');
select tests.expect_affected(format($q$update public.profile_revisions set short_intro = 'Edited by F' where id = %L$q$, :'rp1'),
  0, 'the founder can no longer edit the draft');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pp1', 'other-h@example.test'),
  '42501', 'the founder cannot assign a profile that was taken over');
select tests.expect_count('select id from public.profile_assignments', 1, 'the founder still sees the assignment');
select tests.as_user(:'uid_a');
select tests.expect_count('select id from public.profile_assignments', 0, 'another organizer still sees no assignment');

-- 11g. Accepting
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.accept_prepared_profile(%L)', :'pp2'), 'DK003',
  'a profile that is not assigned cannot be accepted');
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.accept_prepared_profile(%L)', :'pp1'), '42501',
  'another organizer cannot accept');
select tests.as_anon();
select tests.expect_error(format('select public.accept_prepared_profile(%L)', :'pp1'), '42501',
  'anon cannot accept');
select tests.as_user(:'uid_g');
select tests.expect_error(format('select public.accept_prepared_profile(%L)', :'pa'), '42501',
  'accepting a profile of someone else looks like not allowed');
select tests.expect_ok(format('select public.accept_prepared_profile(%L)', :'pp1'), 'the new owner accepts the profile');
select tests.expect_error(format('select public.accept_prepared_profile(%L)', :'pp1'), 'DK003',
  'accepting twice is refused');
select tests.expect_true(format($q$select status = 'accepted' and accepted_at is not null from public.profile_assignments where profile_id = %L$q$, :'pp1'),
  'the assignment is accepted');
select tests.as_superuser();
select tests.expect_true(format($q$select count(*) = 1 from public.publication_audit where entity_id = %L and action = 'accept_profile' and actor_id = %L$q$, :'pp1', :'uid_g'),
  'accepting is logged');

-- 11h. One address, several profiles; the founder's own address
select tests.as_user(:'uid_f');
select public.assign_profile_to_email(:'pp2', 'multi@example.test') is not null as ok2 \gset
select public.assign_profile_to_email(:'pp6', 'multi@example.test') is not null as ok6 \gset
select public.assign_profile_to_email(:'pp7', 'founder@example.test') is not null as ok7 \gset
select tests.expect_count($q$select id from public.profile_assignments where status = 'pending'$q$, 3,
  'three assignments are pending');
select tests.expect_true('select public.claim_prepared_profile() = 0', 'the founder does not take over a profile that is already his');
select tests.as_user(:'uid_m');
select tests.expect_true('select public.claim_prepared_profile() = 2', 'one address takes over every profile assigned to it');
select tests.as_superuser();
select tests.expect_count(format($q$select 1 from public.profiles where owner_id = %L$q$, :'uid_m'), 2,
  'the profiles of that address moved');
select tests.expect_true(format($q$select status = 'pending' from public.profile_assignments where profile_id = %L$q$, :'pp7'),
  'the founder''s own assignment stays pending');

-- 11h2. "Das ist nicht mein Projekt" (ORG-102a to c)
-- uid_m took over pp2 and pp6 in 11h; pp1 was accepted by uid_g; pp7 is the
-- founder's own pending assignment.
select tests.as_user(:'uid_a');
select tests.expect_error(format('select public.decline_prepared_profile(%L)', :'pp2'), '42501',
  'another organizer cannot decline');
select tests.as_anon();
select tests.expect_error(format('select public.decline_prepared_profile(%L)', :'pp2'), '42501',
  'anon cannot decline');
select tests.as_user(:'uid_f');
select tests.expect_error(format('select public.decline_prepared_profile(%L)', :'pp2'), '42501',
  'the founder cannot decline for the person');
select tests.as_user(:'uid_m');
select tests.expect_error(format('select public.decline_prepared_profile(%L)', :'pp7'), '42501',
  'a profile of someone else looks like not allowed');
select tests.expect_error(format('select public.decline_prepared_profile(%L)', :'pq'), '42501',
  'a profile without assignment of someone else looks like not allowed');
select tests.as_user(:'uid_g');
select tests.expect_error(format('select public.decline_prepared_profile(%L)', :'pp1'), 'DK003',
  'an accepted profile cannot be declined any more');
select tests.as_user(:'uid_m');
select tests.expect_true(format('select public.decline_prepared_profile(%L) = %L', :'pp2', 'Prep Two'),
  'the person declines and gets the draft name back');
select tests.expect_true(format('select public.decline_prepared_profile(%L) = %L', :'pp2', 'Prep Two'),
  'declining twice is harmless and returns the same name');
select tests.expect_count(format($q$select id from public.my_profiles where id = %L$q$, :'pp2'), 0,
  'the person no longer owns the declined profile');
select tests.expect_count(format($q$select id from public.my_profiles where id = %L$q$, :'pp6'), 1,
  'the other prepared profile of that address stays with the person');
select tests.expect_error(format('select public.accept_prepared_profile(%L)', :'pp2'), '42501',
  'a declined profile cannot be accepted by the person');
select tests.expect_true('select public.claim_prepared_profile() = 0',
  'a declined profile is not taken over again');
select tests.as_user(:'uid_f');
select tests.expect_count(format($q$select id from public.my_profiles where id = %L$q$, :'pp2'), 1,
  'the profile is back with the founder');
select tests.expect_true(format($q$select status = 'declined' and declined_at is not null and claimed_at is not null from public.profile_assignments where profile_id = %L$q$, :'pp2'),
  'the assignment is declined with a date');
select tests.expect_error(format('select public.assign_profile_to_email(%L, %L)', :'pp2', 'multi@example.test'), 'DK003',
  'a declined profile is not assigned again');
select tests.expect_error(format('select public.decline_prepared_profile(%L)', :'pp2'), 'DK003',
  'the founder, now owner again, has nothing to decline');
select tests.as_superuser();
select tests.expect_true(format($q$select count(*) = 1 from public.publication_audit where entity_id = %L and action = 'decline_profile' and actor_id = %L$q$, :'pp2', :'uid_m'),
  'declining is logged once, with the person as actor');
select tests.expect_true(format($q$select token_hash is null and claimed_by = %L from public.profile_assignments where profile_id = %L$q$, :'uid_m', :'pp2'),
  'no token is left and the person stays recorded');
select tests.expect_error(format($q$update public.profile_assignments set status = 'declined', declined_at = null where profile_id = %L$q$, :'pp6'),
  '23514', 'a declined assignment needs its date');
select tests.as_superuser();

-- 11i. Table rules
select tests.expect_error(format($q$insert into public.profile_assignments (profile_id, email, token_hash, assigned_by)
  values (%L, 'Upper@Example.test', repeat('a', 64), %L)$q$, :'pp4', :'uid_f'),
  '23514', 'the address must be lower case');
select tests.expect_error(format($q$insert into public.profile_assignments (profile_id, email, token_hash, assigned_by)
  values (%L, 'no-at-sign', repeat('a', 64), %L)$q$, :'pp4', :'uid_f'),
  '23514', 'the address must look like an address');
select tests.expect_error(format($q$insert into public.profile_assignments (profile_id, email, assigned_by)
  values (%L, 'a@example.test', %L)$q$, :'pp4', :'uid_f'),
  '23514', 'a pending assignment needs a token');
select tests.expect_error(format($q$insert into public.profile_assignments (profile_id, email, token_hash, assigned_by)
  values (%L, 'a@example.test', repeat('b', 64), %L)$q$, :'pp1', :'uid_f'),
  '23505', 'a profile has one assignment');
select tests.expect_error($q$update public.publication_audit set action = 'assign_profile' where action = 'claim_profile'$q$,
  '55000', 'the audit rows stay append-only');

-- ===========================================================================
-- Summary
-- ===========================================================================
\o
\t off
select format('%s assertions passed', count(*)) as result from tests.results;
