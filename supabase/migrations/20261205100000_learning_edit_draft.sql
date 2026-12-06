alter table public.learning_lessons add column draft_version integer not null default 1;

create function public.learning_edit_draft(
  lesson_id uuid, expected_version integer, new_chapter text, new_title text,
  new_objective text, new_source text, new_body text
) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.learning_lessons
  set chapter = new_chapter, title = new_title, objective = new_objective,
      source = new_source, body = new_body, draft_version = draft_version + 1
  where id = lesson_id and author_id = auth.uid() and status = 'draft'
    and draft_version = expected_version and cep_core.has_permission('learning.edit');
  return found;
end $$;

revoke all on function public.learning_edit_draft(uuid,integer,text,text,text,text,text) from public, anon;
grant execute on function public.learning_edit_draft(uuid,integer,text,text,text,text,text) to authenticated;
