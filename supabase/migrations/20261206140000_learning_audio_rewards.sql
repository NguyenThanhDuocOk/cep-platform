alter table public.learning_attempts add column audio_xp_awarded boolean not null default false;

create function public.learning_award_audio(course text, lesson text, attempt_number integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  student uuid := auth.uid();
  changed integer;
begin
  if student is null or not cep_core.has_permission('learning.study') then
    raise exception 'Denied' using errcode='42501';
  end if;
  update public.learning_attempts set audio_xp_awarded=true
    where student_id=student and track=course and lesson_key=lesson
      and attempt=attempt_number and audio_path is not null and not audio_xp_awarded;
  get diagnostics changed = row_count;
  if changed > 0 then
    insert into public.learning_learner_stats(student_id,xp,streak_days,last_activity_date)
      values(student,5,1,current_date)
      on conflict (student_id) do update set
        xp=learning_learner_stats.xp + 5,
        streak_days=case
          when learning_learner_stats.last_activity_date=current_date then learning_learner_stats.streak_days
          when learning_learner_stats.last_activity_date=current_date-1 then learning_learner_stats.streak_days+1
          else 1 end,
        last_activity_date=current_date, updated_at=now();
  end if;
  return changed > 0;
end $$;
revoke all on function public.learning_award_audio(text,text,integer) from public,anon;
grant execute on function public.learning_award_audio(text,text,integer) to authenticated;
