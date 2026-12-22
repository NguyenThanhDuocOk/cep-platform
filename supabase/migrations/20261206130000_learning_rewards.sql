create table public.learning_learner_stats (
  student_id uuid primary key references auth.users on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  streak_days integer not null default 0 check (streak_days >= 0),
  last_activity_date date,
  updated_at timestamptz not null default now()
);
alter table public.learning_learner_stats enable row level security;
revoke all on public.learning_learner_stats from public, anon, authenticated;
grant select on public.learning_learner_stats to authenticated;
create policy personal_learning_stats on public.learning_learner_stats for select to authenticated
  using (student_id=auth.uid() and cep_core.has_permission('learning.study'));

create or replace function public.learning_record(course text, lesson text, action text, response text default null,
  expected_attempt integer default null) returns void language plpgsql security definer set search_path='' as $$
declare
  student uuid := auth.uid();
  lesson_title text := '';
  latest public.learning_attempts;
  was_completed boolean := false;
  earned integer := 0;
begin
  if student is null or not cep_core.has_permission('learning.study') then
    raise exception 'Denied' using errcode='42501';
  end if;
  if lesson <> 'sample' then
    select title into strict lesson_title from public.learning_lessons
      where id=lesson::uuid and id::text=lesson and track=course and status='published' for share;
  end if;
  select completed into was_completed from public.learning_progress
    where student_id=student and track=course and lesson_key=lesson;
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
      or response !~ '[^[:space:]]' then raise exception 'Invalid attempt'; end if;
    insert into public.learning_attempts(student_id,track,lesson_key,attempt,answer)
      values(student,course,lesson,expected_attempt+1,btrim(response));
    earned := 5;
  elsif action='complete' and not coalesce(was_completed,false) then
    earned := 10;
  elsif action not in ('start','complete') then raise exception 'Invalid action';
  end if;
  if earned > 0 then
    insert into public.learning_learner_stats(student_id,xp,streak_days,last_activity_date)
      values(student,earned,1,current_date)
      on conflict (student_id) do update set
        xp=learning_learner_stats.xp + earned,
        streak_days=case
          when learning_learner_stats.last_activity_date=current_date then learning_learner_stats.streak_days
          when learning_learner_stats.last_activity_date=current_date-1 then learning_learner_stats.streak_days+1
          else 1 end,
        last_activity_date=current_date, updated_at=now();
  end if;
end $$;
revoke all on function public.learning_record(text,text,text,text,integer) from public,anon;
grant execute on function public.learning_record(text,text,text,text,integer) to authenticated;

