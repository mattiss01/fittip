-- A log is written once per save id (ADR-044 decision 6).
--
-- Proved here: who may read and write; a repeated save returns the first
-- answer and writes nothing, for a new log and a correction, and after the log
-- was deleted; a refused save leaves its id free; the same id belongs to each
-- person separately. Two tries at once are in the concurrency harness.

begin;

create extension if not exists pgtap with schema extensions;
select plan(21);

select has_table('public', 'completion_saves', 'the saves are kept');
select ok(
  (select relrowsecurity from pg_class
    where oid = 'public.completion_saves'::regclass),
  'row level security is on'
);
select policies_are(
  'public', 'completion_saves', array['completion_saves_owner_select'],
  'one policy: its owner reads'
);
select table_privs_are(
  'public', 'completion_saves', 'authenticated', array['SELECT'],
  'a signed-in person only reads'
);
select table_privs_are(
  'public', 'completion_saves', 'anon', array[]::text[],
  'nobody signed out reaches the table'
);
select function_privs_are(
  'public', 'apply_completion_change_once',
  array['uuid', 'text', 'uuid', 'bigint', 'jsonb'],
  'authenticated', array['EXECUTE'], 'a signed-in person may save'
);
select function_privs_are(
  'public', 'apply_completion_change_once',
  array['uuid', 'text', 'uuid', 'bigint', 'jsonb'],
  'anon', array[]::text[], 'nobody signed out may'
);

insert into auth.users (id, email) values
  ('c5000000-0000-4000-8000-000000000001', 'saves-one@example.test'),
  ('c5000000-0000-4000-8000-000000000002', 'saves-two@example.test');
insert into public.profiles (user_id, timezone_name) values
  ('c5000000-0000-4000-8000-000000000001', 'UTC'),
  ('c5000000-0000-4000-8000-000000000002', 'UTC');

create function pg_temp.training(p_note text)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'status', 'unplanned',
    'actualLocalDate', ((clock_timestamp() at time zone 'UTC')::date)::text,
    'title', 'Run', 'sport', 'Running', 'note', p_note,
    'activities', '[]'::jsonb
  )
$$;

create temporary table receipt (name text, completion_id uuid, revision bigint, result text);
grant all on receipt to public;

set local role authenticated;
set local request.jwt.claims to
  '{"sub":"c5000000-0000-4000-8000-000000000001","role":"authenticated"}';

insert into receipt select 'first', (r).* from (
  select public.apply_completion_change_once(
    'c5a00000-0000-4000-8000-000000000001', 'create', null, null,
    pg_temp.training('one')) as r) s;
insert into receipt select 'again', (r).* from (
  select public.apply_completion_change_once(
    'c5a00000-0000-4000-8000-000000000001', 'create', null, null,
    pg_temp.training('one')) as r) s;
select is(
  (select completion_id from receipt where name = 'again'),
  (select completion_id from receipt where name = 'first'),
  'the same save answers with the same log'
);
select is(
  (select count(*) from public.completions), 1::bigint,
  'and writes no second one'
);

insert into receipt select 'alike', (r).* from (
  select public.apply_completion_change_once(
    'c5a00000-0000-4000-8000-000000000002', 'create', null, null,
    pg_temp.training('one')) as r) s;
select is(
  (select count(*) from public.completions), 2::bigint,
  'training done twice alike is two saves and two logs'
);

insert into receipt select 'edit', (r).* from (
  select public.apply_completion_change_once(
    'c5a00000-0000-4000-8000-000000000003', 'edit',
    (select completion_id from receipt where name = 'first'), 0,
    pg_temp.training('corrected')) as r) s;
insert into receipt select 'edit again', (r).* from (
  select public.apply_completion_change_once(
    'c5a00000-0000-4000-8000-000000000003', 'edit',
    (select completion_id from receipt where name = 'first'), 0,
    pg_temp.training('corrected')) as r) s;
select results_eq(
  $$select revision, result from receipt where name in ('edit', 'edit again')$$,
  $$values (1::bigint, 'updated'), (1::bigint, 'updated')$$,
  'a repeated correction is answered, not refused as changed'
);
select is(
  (select note || ' ' || revision from public.completions
    where id = (select completion_id from receipt where name = 'first')),
  'corrected 1', 'and is applied once'
);
select throws_ok(
  $$select public.apply_completion_change_once(
    'c5a00000-0000-4000-8000-000000000004', 'edit',
    (select completion_id from receipt where name = 'first'), 0,
    pg_temp.training('stale'))$$,
  'PT409', null, 'another correction of what was read before is refused'
);

select throws_ok(
  $$select public.apply_completion_change_once(
    'c5a00000-0000-4000-8000-000000000005', 'create', null, null,
    pg_temp.training('one') || '{"actualLocalDate":"2999-01-01"}'::jsonb)$$,
  'PT430', null, 'the log''s own rules still apply'
);
select lives_ok(
  $$select public.apply_completion_change_once(
    'c5a00000-0000-4000-8000-000000000005', 'create', null, null,
    pg_temp.training('three'))$$,
  'and what they refused leaves its save id free'
);
select throws_ok(
  $$select public.apply_completion_change_once(
    'c5a00000-0000-4000-8000-000000000006', 'delete',
    (select completion_id from receipt where name = 'first'), 1, null)$$,
  '22023', null, 'it deletes nothing'
);

select public.apply_completion_change(
  'delete', (select completion_id from receipt where name = 'alike'), 0, null);
select public.apply_completion_change_once(
  'c5a00000-0000-4000-8000-000000000002', 'create', null, null,
  pg_temp.training('one'));
select is(
  (select count(*) from public.completions), 2::bigint,
  'a late repeat does not bring a deleted log back'
);
select throws_ok(
  $$insert into public.completion_saves
    (user_id, save_id, completion_id, revision, result)
    values ('c5000000-0000-4000-8000-000000000001', gen_random_uuid(),
      gen_random_uuid(), 0, 'created')$$,
  '42501', null, 'nobody writes a save by hand'
);

set local request.jwt.claims to
  '{"sub":"c5000000-0000-4000-8000-000000000002","role":"authenticated"}';
select is(
  (select count(*) from public.completion_saves), 0::bigint,
  'another person sees none of them'
);
select isnt(
  (select (public.apply_completion_change_once(
    'c5a00000-0000-4000-8000-000000000001', 'create', null, null,
    pg_temp.training('theirs'))).completion_id),
  (select completion_id from receipt where name = 'first'),
  'and the same id used by them is their own save'
);

reset role;
delete from public.profiles
where user_id = 'c5000000-0000-4000-8000-000000000001';
select is(
  (select count(*) from public.completion_saves
    where user_id = 'c5000000-0000-4000-8000-000000000001'),
  0::bigint, 'the saves go with the person'
);

select * from finish();
rollback;
