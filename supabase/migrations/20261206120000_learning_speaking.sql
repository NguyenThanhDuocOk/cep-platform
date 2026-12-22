alter table public.learning_attempts add column audio_path text;
alter table public.learning_attempts add constraint learning_attempt_audio_path
  check (audio_path is null or length(audio_path) between 1 and 500);
grant select (audio_path) on public.learning_attempts to authenticated;

create policy learning_speaking_upload on storage.objects for insert to authenticated
  with check (bucket_id='learning'
    and name like (auth.uid()::text || '/submissions/%')
    and lower(name) like '%.webm');
create policy learning_speaking_read on storage.objects for select to authenticated
  using (bucket_id='learning' and (
    name like (auth.uid()::text || '/submissions/%')
    or cep_core.has_permission('learning.publish')
  ));

create function public.learning_record_audio(course text, lesson text, action text, response text,
  expected_attempt integer, recording text default null) returns void
language plpgsql security definer set search_path='' as $$
declare
  student uuid := auth.uid();
  lesson_title text := '';
  latest public.learning_attempts;
begin
  if student is null or not cep_core.has_permission('learning.study') then
    raise exception 'Denied' using errcode='42501';
  end if;
  if lesson <> 'sample' then
    select title into strict lesson_title from public.learning_lessons
      where id=lesson::uuid and id::text=lesson and track=course and status='published' for share;
  end if;
  if recording is not null and (recording not like student::text || '/submissions/%.webm'
    or not exists (select 1 from storage.objects where bucket_id='learning' and name=recording)) then
    raise exception 'Invalid recording';
  end if;
  insert into public.learning_progress(student_id,track,lesson_key,title,completed)
    values(student,course,lesson,lesson_title,action='complete')
    on conflict (student_id,track,lesson_key) do update
      set completed=case when action='submit' then learning_progress.completed else excluded.completed end,
          updated_at=now();
  if action='submit' then
    select * into latest from public.learning_attempts
      where student_id=student and track=course and lesson_key=lesson order by attempt desc limit 1;
    if expected_attempt is distinct from coalesce(latest.attempt,0)
      or (latest.id is not null and latest.graded_at is null)
      or (response is null or response !~ '[^[:space:]]') and recording is null then
      raise exception 'Invalid attempt';
    end if;
    insert into public.learning_attempts(student_id,track,lesson_key,attempt,answer,audio_path)
      values(student,course,lesson,expected_attempt+1,coalesce(nullif(btrim(response),''),'[Audio response]'),recording);
  elsif action not in ('start','complete') then raise exception 'Invalid action';
  end if;
end $$;

revoke all on function public.learning_record_audio(text,text,text,text,integer,text) from public,anon;
grant execute on function public.learning_record_audio(text,text,text,text,integer,text) to authenticated;
