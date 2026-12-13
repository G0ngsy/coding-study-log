-- A versioned per-user snapshot keeps draft + attempts atomic across devices.
-- No service-role key is needed by the application.
begin;
create table public.learning_states (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision integer not null check (revision > 0),
  document jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.learning_states enable row level security;
alter table public.learning_states force row level security;
revoke all on public.learning_states from public, anon, authenticated;
grant select, insert, update on public.learning_states to authenticated;
create policy learning_select_own on public.learning_states for select to authenticated using ((select auth.uid()) = user_id);
create policy learning_insert_own on public.learning_states for insert to authenticated with check ((select auth.uid()) = user_id);
create policy learning_update_own on public.learning_states for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create function public.validate_learning_document(doc jsonb) returns void
language plpgsql set search_path = '' as $$
declare r jsonb; a jsonb; q text; ev jsonb; draft jsonb; seen text[] := '{}'; attempts_seen text[]; dates_seen text[] := '{}'; identity text;
begin
  if jsonb_typeof(doc) is distinct from 'object' or doc->'version' is distinct from '1'::jsonb or jsonb_typeof(doc->'records') is distinct from 'array' or octet_length(doc::text)>5242880 then raise exception 'Invalid learning document' using errcode='22023'; end if;
  if jsonb_array_length(doc->'records')>2000 then raise exception 'Too many records' using errcode='22023'; end if;
  for r in select value from jsonb_array_elements(doc->'records') loop
    if jsonb_typeof(r) is distinct from 'object' or jsonb_typeof(r->'id') is distinct from 'string' or r->>'lessonId' is distinct from 'python-loops-v1' or jsonb_typeof(r->'notes') is distinct from 'string' or jsonb_typeof(r->'attempts') is distinct from 'array' or jsonb_array_length(r->'attempts')=0 or jsonb_typeof(r->'date') is distinct from 'string' then raise exception 'Invalid study record' using errcode='22023'; end if;
    if r->>'date' !~ '^\d{4}-\d{2}-\d{2}$' or (r->>'date')::date::text <> r->>'date' then raise exception 'Invalid date' using errcode='22023'; end if;
    if r->'minutes' is distinct from 'null'::jsonb and (jsonb_typeof(r->'minutes') is distinct from 'number' or (r->>'minutes')::numeric not between 1 and 1440 or (r->>'minutes')::numeric <> trunc((r->>'minutes')::numeric)) then raise exception 'Invalid duration' using errcode='22023'; end if;
    identity := r->>'id';
    if identity=any(seen) or r->>'date'=any(dates_seen) then raise exception 'Duplicate record' using errcode='22023'; end if;
    seen:=array_append(seen,identity);dates_seen:=array_append(dates_seen,r->>'date');attempts_seen:='{}';
    for a in select value from jsonb_array_elements(r->'attempts') loop
      if jsonb_typeof(a) is distinct from 'object' or jsonb_typeof(a->'id') is distinct from 'string' or jsonb_typeof(a->'createdAt') is distinct from 'string' or coalesce(a->>'type','') not in ('initial','retry','review') or a->>'id'=any(attempts_seen) then raise exception 'Invalid attempt' using errcode='22023'; end if;
      perform (a->>'createdAt')::timestamptz;
      if cardinality(attempts_seen)=0 and a->>'type'<>'initial' or cardinality(attempts_seen)>0 and a->>'type'='initial' then raise exception 'Invalid attempt order' using errcode='22023'; end if;
      attempts_seen:=array_append(attempts_seen,a->>'id');
      for q in select unnest(array['predict-1','predict-2','write','review','interview']) loop
        ev:=a->'evaluations'->q;
        if jsonb_typeof(a->'answers'->q) is distinct from 'string' or length(trim(a->'answers'->>q))=0 or jsonb_typeof(ev) is distinct from 'object' or coalesce(ev->>'outcome','') not in ('pending','correct','incorrect') or jsonb_typeof(ev->'feedback') is distinct from 'string' or jsonb_typeof(ev->'reason') is distinct from 'string' or jsonb_typeof(ev->'corrected') is distinct from 'string' or jsonb_typeof(ev->'resolved') is distinct from 'boolean' then raise exception 'Invalid answer or evaluation' using errcode='22023'; end if;
        if ev->'score' is distinct from 'null'::jsonb and (jsonb_typeof(ev->'score') is distinct from 'number' or (ev->>'score')::numeric not between 0 and 100) then raise exception 'Invalid score' using errcode='22023'; end if;
      end loop;
    end loop;
  end loop;
  draft:=doc->'draft';
  if draft is null then raise exception 'Missing draft' using errcode='22023'; end if;
  if draft <> 'null'::jsonb then
    if jsonb_typeof(draft) is distinct from 'object' or coalesce(draft->>'type','') not in ('initial','retry','review') or jsonb_typeof(draft->'date') is distinct from 'string' or jsonb_typeof(draft->'minutes') is distinct from 'string' or jsonb_typeof(draft->'notes') is distinct from 'string' or jsonb_typeof(draft->'savedAt') is distinct from 'string' then raise exception 'Invalid draft' using errcode='22023'; end if;
    for q in select unnest(array['predict-1','predict-2','write','review','interview']) loop
      if jsonb_typeof(draft->'answers'->q) is distinct from 'string' then raise exception 'Invalid draft answer' using errcode='22023'; end if;
    end loop;
  end if;
end; $$;

create function public.guard_learning_state() returns trigger
language plpgsql set search_path = '' as $$
declare old_record jsonb; new_record jsonb; old_attempt jsonb; new_attempt jsonb;
begin
  perform public.validate_learning_document(new.document);
  if new.document->'revision' is distinct from to_jsonb(new.revision) then raise exception 'Revision mismatch' using errcode='22023'; end if;
  if tg_op='INSERT' then
    if new.revision<>1 then raise exception 'Initial revision must be 1' using errcode='40001'; end if;
  else
    if new.user_id<>old.user_id or new.revision<>old.revision+1 then raise exception 'Revision conflict' using errcode='40001'; end if;
    for old_record in select value from jsonb_array_elements(old.document->'records') loop
      select value into new_record from jsonb_array_elements(new.document->'records') where value->>'id'=old_record->>'id';
      -- A whole session may be explicitly deleted; individual original attempts cannot.
      if new_record is null then continue; end if;
      if new_record->'date' is distinct from old_record->'date' or new_record->'lessonId' is distinct from old_record->'lessonId' then raise exception 'Original session identity is immutable' using errcode='22023'; end if;
      for old_attempt in select value from jsonb_array_elements(old_record->'attempts') loop
        select value into new_attempt from jsonb_array_elements(new_record->'attempts') where value->>'id'=old_attempt->>'id';
        if new_attempt is null or (new_attempt - 'evaluations') is distinct from (old_attempt - 'evaluations') then raise exception 'Submitted answers are immutable' using errcode='22023'; end if;
      end loop;
    end loop;
  end if;
  new.updated_at:=now(); return new;
end; $$;
create trigger guard_learning_state before insert or update on public.learning_states for each row execute function public.guard_learning_state();

create function public.save_learning_state(expected_revision integer, next_document jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare result jsonb; owner_id uuid:=auth.uid();
begin
  if owner_id is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if expected_revision<0 or expected_revision is null then raise exception 'Invalid revision' using errcode='22023'; end if;
  if expected_revision=0 then
    insert into public.learning_states(user_id,revision,document) values(owner_id,1,jsonb_set(next_document,'{revision}','1'::jsonb)) on conflict (user_id) do nothing returning document into result;
  else
    update public.learning_states set revision=expected_revision+1,document=jsonb_set(next_document,'{revision}',to_jsonb(expected_revision+1)) where user_id=owner_id and revision=expected_revision returning document into result;
  end if;
  if result is null then raise exception 'Record changed on another device' using errcode='40001'; end if;
  return result;
end; $$;
revoke all on function public.validate_learning_document(jsonb), public.guard_learning_state(), public.save_learning_state(integer,jsonb) from public, anon;
grant execute on function public.validate_learning_document(jsonb), public.guard_learning_state(), public.save_learning_state(integer,jsonb) to authenticated;
commit;
