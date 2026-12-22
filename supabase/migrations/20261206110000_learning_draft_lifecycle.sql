create function public.learning_archive_draft(lesson_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  update public.learning_lessons
  set status='archived'
  where id=lesson_id and author_id=auth.uid() and status='draft'
    and cep_core.has_permission('learning.edit');
  return found;
end $$;

revoke all on function public.learning_archive_draft(uuid) from public, anon;
grant execute on function public.learning_archive_draft(uuid) to authenticated;
