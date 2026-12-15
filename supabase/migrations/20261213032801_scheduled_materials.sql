-- Backward-compatible extension: the original example and version-1 answers remain valid.
begin;
create function public.valid_learning_strings(items jsonb, max_items integer, max_length integer) returns boolean
language sql immutable set search_path='' as $$
  select case when jsonb_typeof(items)='array' then jsonb_array_length(items) between 1 and max_items and
    not exists(select 1 from jsonb_array_elements(items) as e(v) where jsonb_typeof(v)<>'string' or length(trim(v#>>'{}')) not between 1 and max_length) else false end;
$$;

create function public.validate_material_lesson(material jsonb) returns void
language plpgsql set search_path='' as $$
declare q jsonb; qid text; expected_stage integer; seen text[]:='{}'; field text;
begin
  if jsonb_typeof(material) is distinct from 'object' or coalesce(material->>'id','') !~ '^lesson-[a-zA-Z0-9-]{1,93}$' then raise exception 'Invalid material ID' using errcode='22023'; end if;
  if coalesce(material->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' or (material->>'date')::date::text<>material->>'date' then raise exception 'Invalid material date' using errcode='22023'; end if;
  foreach field in array array['title','language','conceptNotes','exampleCode','exampleOutput'] loop
    if jsonb_typeof(material->field) is distinct from 'string' or length(trim(material->>field)) not between 1 and 20000 then raise exception 'Missing material content: %',field using errcode='22023'; end if;
  end loop;
  if length(material->>'title')>160 or length(material->>'language')>40 or not public.valid_learning_strings(material->'concepts',10,80) then raise exception 'Invalid material metadata' using errcode='22023'; end if;
  if jsonb_typeof(material->'questions') is distinct from 'array' or jsonb_array_length(material->'questions')<>5 then raise exception 'Exactly five questions are required' using errcode='22023'; end if;
  for q in select value from jsonb_array_elements(material->'questions') loop
    qid:=q->>'id';
    if qid is null or qid not in ('predict-1','predict-2','write','review','interview') or qid=any(seen) then raise exception 'Invalid question ID' using errcode='22023'; end if;
    seen:=array_append(seen,qid);expected_stage:=case when qid like 'predict-%' then 2 when qid='write' then 3 else 4 end;
    if q->'stage' is distinct from to_jsonb(expected_stage) or not public.valid_learning_strings(q->'hints',5,2000) then raise exception 'Invalid stage or hints' using errcode='22023'; end if;
    foreach field in array array['title','prompt','answer','rubric'] loop
      if jsonb_typeof(q->field) is distinct from 'string' or length(trim(q->>field)) not between 1 and 20000 then raise exception 'Missing question content: %',field using errcode='22023'; end if;
    end loop;
    if length(q->>'title')>160 or jsonb_typeof(q->'code') is distinct from 'string' or length(q->>'code')>20000 then raise exception 'Invalid question code' using errcode='22023'; end if;
    if expected_stage=2 and (length(trim(q->>'code'))=0 or coalesce(q->>'expectedOutput','')<>'') then raise exception 'Prediction output must be hidden' using errcode='22023'; end if;
    foreach field in array array['inputData','requirements','expectedOutput'] loop
      if q ? field and (jsonb_typeof(q->field) is distinct from 'string' or length(q->>field)>20000) then raise exception 'Invalid question field' using errcode='22023'; end if;
      if qid='write' and (jsonb_typeof(q->field) is distinct from 'string' or length(trim(q->>field))=0) then raise exception 'Writing input, requirements and expected output are required' using errcode='22023'; end if;
    end loop;
  end loop;
end; $$;

create or replace function public.validate_learning_document(doc jsonb) returns void
language plpgsql set search_path='' as $$
declare r jsonb; a jsonb; ev jsonb; q text; draft jsonb; material jsonb; catalog jsonb; found_material jsonb;
  seen text[]:='{}'; pairs text[]:='{}'; attempts_seen text[]; material_ids text[]:=array['python-loops-v1']; material_dates text[]:='{}';
begin
  if jsonb_typeof(doc) is distinct from 'object' or doc->'version' is distinct from '1'::jsonb or jsonb_typeof(doc->'records') is distinct from 'array' or octet_length(doc::text)>5242880 then raise exception 'Invalid learning document' using errcode='22023'; end if;
  catalog:=coalesce(doc->'lessons','[]'::jsonb);
  if jsonb_typeof(catalog) is distinct from 'array' or jsonb_array_length(catalog)>1000 then raise exception 'Invalid material catalog' using errcode='22023'; end if;
  for material in select value from jsonb_array_elements(catalog) loop
    perform public.validate_material_lesson(material);
    if material->>'id'=any(material_ids) or material->>'date'=any(material_dates) then raise exception 'Duplicate material ID or date' using errcode='22023'; end if;
    material_ids:=array_append(material_ids,material->>'id');material_dates:=array_append(material_dates,material->>'date');
  end loop;
  if jsonb_array_length(doc->'records')>2000 then raise exception 'Too many records' using errcode='22023'; end if;
  for r in select value from jsonb_array_elements(doc->'records') loop
    if jsonb_typeof(r) is distinct from 'object' or jsonb_typeof(r->'id') is distinct from 'string' or r->>'lessonId' is null or not(r->>'lessonId'=any(material_ids)) or jsonb_typeof(r->'notes') is distinct from 'string' or jsonb_typeof(r->'attempts') is distinct from 'array' or jsonb_array_length(r->'attempts')=0 then raise exception 'Invalid study record' using errcode='22023'; end if;
    if coalesce(r->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' or (r->>'date')::date::text<>r->>'date' then raise exception 'Invalid date' using errcode='22023'; end if;
    select value into found_material from jsonb_array_elements(catalog) where value->>'id'=r->>'lessonId';
    if found_material is not null and found_material->'date' is distinct from r->'date' then raise exception 'Scheduled date mismatch' using errcode='22023'; end if;
    if r->'minutes' is distinct from 'null'::jsonb and (jsonb_typeof(r->'minutes') is distinct from 'number' or (r->>'minutes')::numeric not between 1 and 1440 or (r->>'minutes')::numeric<>trunc((r->>'minutes')::numeric)) then raise exception 'Invalid duration' using errcode='22023'; end if;
    if r->>'id'=any(seen) or ((r->>'lessonId')||'/'||(r->>'date'))=any(pairs) then raise exception 'Duplicate record' using errcode='22023'; end if;
    seen:=array_append(seen,r->>'id');pairs:=array_append(pairs,(r->>'lessonId')||'/'||(r->>'date'));attempts_seen:='{}';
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
  draft:=doc->'draft';if draft is null then raise exception 'Missing draft' using errcode='22023'; end if;
  if draft<>'null'::jsonb then
    if jsonb_typeof(draft) is distinct from 'object' or coalesce(draft->>'type','') not in ('initial','retry','review') or jsonb_typeof(draft->'date') is distinct from 'string' or jsonb_typeof(draft->'minutes') is distinct from 'string' or jsonb_typeof(draft->'notes') is distinct from 'string' or jsonb_typeof(draft->'savedAt') is distinct from 'string' then raise exception 'Invalid draft' using errcode='22023'; end if;
    if not(coalesce(draft->>'lessonId','python-loops-v1')=any(material_ids)) then raise exception 'Unknown draft material' using errcode='22023'; end if;
    select value into found_material from jsonb_array_elements(catalog) where value->>'id'=draft->>'lessonId';
    if found_material is not null and found_material->'date' is distinct from draft->'date' then raise exception 'Scheduled draft date mismatch' using errcode='22023'; end if;
    for q in select unnest(array['predict-1','predict-2','write','review','interview']) loop
      if jsonb_typeof(draft->'answers'->q) is distinct from 'string' then raise exception 'Invalid draft answer' using errcode='22023'; end if;
    end loop;
  end if;
end; $$;

create or replace function public.guard_learning_state() returns trigger
language plpgsql set search_path='' as $$
declare old_record jsonb; new_record jsonb; old_attempt jsonb; new_attempt jsonb; old_material jsonb; new_material jsonb;
begin
  perform public.validate_learning_document(new.document);
  if new.document->'revision' is distinct from to_jsonb(new.revision) then raise exception 'Revision mismatch' using errcode='22023'; end if;
  if tg_op='INSERT' then
    if new.revision<>1 then raise exception 'Initial revision must be 1' using errcode='40001'; end if;
  else
    if new.user_id<>old.user_id or new.revision<>old.revision+1 then raise exception 'Revision conflict' using errcode='40001'; end if;
    if jsonb_array_length(coalesce(old.document->'lessons','[]'::jsonb))>0 and not(new.document ? 'lessons') then raise exception 'Reload the updated application before saving' using errcode='40001'; end if;
    for old_material in select value from jsonb_array_elements(coalesce(old.document->'lessons','[]'::jsonb)) loop
      select value into new_material from jsonb_array_elements(coalesce(new.document->'lessons','[]'::jsonb)) where value->>'id'=old_material->>'id';
      if new_material is not null and new_material is distinct from old_material then raise exception 'Registered material is immutable' using errcode='22023'; end if;
      if new_material is null and (old.document->'draft'->>'lessonId'=old_material->>'id' or exists(select 1 from jsonb_array_elements(old.document->'records') where value->>'lessonId'=old_material->>'id')) then raise exception 'Used material cannot be removed' using errcode='22023'; end if;
    end loop;
    for old_record in select value from jsonb_array_elements(old.document->'records') loop
      select value into new_record from jsonb_array_elements(new.document->'records') where value->>'id'=old_record->>'id';
      if new_record is null then continue; end if;
      if new_record->'date' is distinct from old_record->'date' or new_record->'lessonId' is distinct from old_record->'lessonId' then raise exception 'Original session identity is immutable' using errcode='22023'; end if;
      for old_attempt in select value from jsonb_array_elements(old_record->'attempts') loop
        select value into new_attempt from jsonb_array_elements(new_record->'attempts') where value->>'id'=old_attempt->>'id';
        if new_attempt is null or (new_attempt-'evaluations') is distinct from (old_attempt-'evaluations') then raise exception 'Submitted answers are immutable' using errcode='22023'; end if;
      end loop;
    end loop;
  end if;
  new.updated_at:=now();return new;
end; $$;
revoke all on function public.valid_learning_strings(jsonb,integer,integer),public.validate_material_lesson(jsonb) from public,anon;
grant execute on function public.valid_learning_strings(jsonb,integer,integer),public.validate_material_lesson(jsonb) to authenticated;
commit;
