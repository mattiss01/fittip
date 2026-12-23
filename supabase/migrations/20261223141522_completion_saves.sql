-- A log the iPhone app sends has an id of its own (ADR-044 decision 6).
--
-- A phone can lose the answer to a save that arrived, or give up on one still
-- running. It then sends the same log again under the same id, and gets the
-- first one's answer instead of a second log. Comparing contents instead could
-- take two alike logs for one, and could not stop two tries writing at once.
--
-- A row holds no training: which save became which log, and at which revision.
-- It stays when the log is deleted, or a late retry would write the deleted
-- log again; so it names the log without a foreign key. It goes with the
-- account (ADR-039).

create table public.completion_saves (
  user_id uuid not null,
  save_id uuid not null,
  completion_id uuid not null,
  revision bigint not null,
  result text not null,
  created_at timestamptz not null default now(),
  constraint completion_saves_pkey primary key (user_id, save_id),
  constraint completion_saves_user_id_fkey
    foreign key (user_id)
    references public.profiles (user_id)
    on delete cascade,
  constraint completion_saves_result_check
    check (result in ('created', 'updated'))
);

revoke all privileges on table public.completion_saves
  from public, anon, authenticated, service_role;
-- Read by its owner, and written by the function below alone.
grant select on table public.completion_saves to authenticated;

alter table public.completion_saves enable row level security;

create policy completion_saves_owner_select
  on public.completion_saves
  for select to authenticated using ((select auth.uid()) = user_id);

comment on table public.completion_saves is
  'ADR-044: the saves the iPhone app has made, so one sent twice writes one log.';

-- `apply_completion_change`, once per save id. Every rule of that function
-- applies unchanged, and what it refuses leaves no save behind, so a refused
-- log can be corrected and sent again.
create function public.apply_completion_change_once(
  p_save_id uuid,
  p_operation text,
  p_completion_id uuid default null,
  p_expected_revision bigint default null,
  p_completion jsonb default null
)
returns public.completion_receipt
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_receipt public.completion_receipt;
begin
  if v_user_id is null then
    raise exception using errcode = '42501',
      message = 'An authenticated FitTip user is required.';
  end if;
  if p_save_id is null or p_operation is null
    or p_operation not in ('create', 'edit')
  then
    raise exception using errcode = '22023', message = 'Invalid completion change.';
  end if;

  -- A second try waits here until the first has finished either way.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || p_save_id::text, 0));

  select save.completion_id, save.revision, save.result into v_receipt
  from public.completion_saves save
  where save.user_id = v_user_id and save.save_id = p_save_id;
  if found then
    return v_receipt;
  end if;

  v_receipt := public.apply_completion_change(
    p_operation, p_completion_id, p_expected_revision, p_completion);
  insert into public.completion_saves (
    user_id, save_id, completion_id, revision, result
  ) values (
    v_user_id, p_save_id, v_receipt.completion_id, v_receipt.revision,
    v_receipt.result
  );
  return v_receipt;
end;
$$;

revoke all privileges on function public.apply_completion_change_once(
  uuid, text, uuid, bigint, jsonb) from public, anon, service_role;
grant execute on function public.apply_completion_change_once(
  uuid, text, uuid, bigint, jsonb) to authenticated;
