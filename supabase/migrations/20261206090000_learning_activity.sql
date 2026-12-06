-- An attempt belongs to a specific published edition or the built-in sample.
create table public.learning_progress (
  student_id uuid not null references auth.users on delete cascade,
  track text not null check (track in ('hsk','hskk','csca','ielts')),
  lesson_key text not null,
  title text not null,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (student_id, track, lesson_key)
);

create table public.learning_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null,
  track text not null,
  lesson_key text not null,
  attempt integer not null check (attempt > 0),
  answer text not null check (length(btrim(answer)) between 1 and 5000),
  submitted_at timestamptz not null default now(),
  score integer check (score between 0 and 100),
  feedback text check (length(btrim(feedback)) between 1 and 2000),
  graded_at timestamptz,
  grader_id uuid references auth.users on delete set null,
  foreign key (student_id,track,lesson_key)
    references public.learning_progress on delete cascade,
  unique (student_id,track,lesson_key,attempt)
);
create index learning_pending on public.learning_attempts(submitted_at) where graded_at is null;
alter table public.learning_progress enable row level security;
alter table public.learning_attempts enable row level security;
revoke all on public.learning_progress, public.learning_attempts from public, anon, authenticated;
grant select on public.learning_progress to authenticated;
grant select (id,student_id,track,lesson_key,attempt,answer,submitted_at,score,feedback,graded_at)
  on public.learning_attempts to authenticated;
create policy personal_progress on public.learning_progress for select to authenticated
  using (student_id=auth.uid() and cep_core.has_permission('learning.study'));
create policy personal_attempts on public.learning_attempts for select to authenticated
  using (student_id=auth.uid() and cep_core.has_permission('learning.study'));

-- Serialize changes per student and lesson. A repeated submission cannot create a second attempt.
create function public.learning_record(course text, lesson text, action text, response text default null,
  expected_attempt integer default null) returns void language plpgsql security definer set search_path='' as $$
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
  elsif action not in ('start','complete') then raise exception 'Invalid action';
  end if;
end $$;

-- Only pending work is exposed to a reviewer. Student identities stay private.
create function public.learning_queue()
returns table (id uuid, track text, lesson_key text, title text, body text, attempt integer,
  answer text, submitted_at timestamptz)
language sql stable security definer set search_path='' as $$
  select a.id,a.track,a.lesson_key,p.title,l.body,a.attempt,a.answer,a.submitted_at
  from public.learning_attempts a join public.learning_progress p using(student_id,track,lesson_key)
  left join public.learning_lessons l on l.id::text=a.lesson_key
  where a.graded_at is null and a.student_id<>auth.uid() and cep_core.has_permission('learning.publish')
  order by a.submitted_at,a.id limit 50
$$;

create function public.learning_grade(submission uuid, points integer, comments text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if points is null or comments is null or comments !~ '[^[:space:]]' then raise exception 'Invalid grade'; end if;
  update public.learning_attempts set score=points,feedback=btrim(comments),graded_at=now(),grader_id=auth.uid()
    where id=submission and graded_at is null and student_id<>auth.uid()
      and cep_core.has_permission('learning.publish');
  if not found then raise exception 'Denied' using errcode='42501'; end if;
end $$;
revoke all on function public.learning_record(text,text,text,text,integer), public.learning_queue(),
  public.learning_grade(uuid,integer,text) from public,anon;
grant execute on function public.learning_record(text,text,text,text,integer), public.learning_queue(),
  public.learning_grade(uuid,integer,text) to authenticated;
