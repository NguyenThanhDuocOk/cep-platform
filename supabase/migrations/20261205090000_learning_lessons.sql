-- One introductory course per track. A published edition stays readable during revision.
create table public.learning_lessons (
  id uuid primary key default gen_random_uuid(),
  previous_id uuid references public.learning_lessons,
  author_id uuid not null default auth.uid(),
  track text not null check (track in ('hsk','hskk','csca','ielts')),
  language text not null check (language in ('vi','en','zh-cn')),
  chapter text not null check (length(trim(chapter)) between 1 and 120),
  title text not null check (length(trim(title)) between 1 and 180),
  objective text not null check (length(trim(objective)) between 1 and 600),
  body text not null check (length(trim(body)) between 1 and 16000),
  source text not null check (length(trim(source)) between 1 and 500),
  pdf text, video text, audio text,
  status text not null default 'draft' check (status in ('draft','review','published','archived')),
  created_at timestamptz not null default now()
);
alter table public.learning_lessons enable row level security;
revoke all on public.learning_lessons from public, anon, authenticated;
grant select (id,track,language,chapter,title,objective,body,source,pdf,video,audio,status,created_at)
  on public.learning_lessons to anon;
grant select on public.learning_lessons to authenticated;
grant insert (previous_id,track,language,chapter,title,objective,body,source) on public.learning_lessons to authenticated;
create policy learning_published on public.learning_lessons for select using (status = 'published');
create policy learning_staff on public.learning_lessons for select to authenticated
  using (cep_core.has_permission('learning.read_staff'));
create policy learning_draft on public.learning_lessons for insert to authenticated
  with check (cep_core.has_permission('learning.edit') and author_id = auth.uid() and status = 'draft'
    and pdf is null and video is null and audio is null);
create index learning_catalog on public.learning_lessons(track,chapter,created_at) where status='published';

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('learning','learning',false,52428800,array['application/pdf','video/mp4','audio/mpeg']);
create policy learning_upload on storage.objects for insert to authenticated with check (
  bucket_id='learning' and cep_core.has_permission('learning.edit') and exists (
    select 1 from public.learning_lessons l where l.author_id=auth.uid() and l.status='draft'
    and name in (l.id::text||'/document.pdf',l.id::text||'/lesson.mp4',l.id::text||'/audio.mp3')
  )
);
create policy learning_media_read on storage.objects for select to anon, authenticated using (
  bucket_id='learning' and exists (select 1 from public.learning_lessons l where name in (l.pdf,l.video,l.audio))
);
create policy learning_draft_uploads on storage.objects for select to authenticated using (
  bucket_id='learning' and exists (select 1 from public.learning_lessons l
    where l.author_id=auth.uid() and l.status='draft' and l.id::text=split_part(name,'/',1))
);

-- Access storage metadata and change editorial state in one transaction.
create function public.learning_transition(lesson_id uuid, operation text, attachments text[] default '{}')
returns void language plpgsql security definer set search_path='' as $$
declare
  item public.learning_lessons;
  prior public.learning_lessons;
  file_name text;
begin
  select * into strict item from public.learning_lessons where id=lesson_id for update;
  if operation='submit' and item.status='draft' and item.author_id=auth.uid()
     and cep_core.has_permission('learning.edit') then
    if item.previous_id is not null then
      select * into strict prior from public.learning_lessons where id=item.previous_id and status='published'
        and track=item.track and language=item.language;
    end if;
    foreach file_name in array attachments loop
      if file_name not in ('document.pdf','lesson.mp4','audio.mp3') or not exists (
        select 1 from storage.objects where bucket_id='learning' and name=item.id::text||'/'||file_name
      ) then raise exception 'Invalid attachment'; end if;
    end loop;
    update public.learning_lessons set status='review',
      pdf=case when 'document.pdf'=any(attachments) then id::text||'/document.pdf' else prior.pdf end,
      video=case when 'lesson.mp4'=any(attachments) then id::text||'/lesson.mp4' else prior.video end,
      audio=case when 'audio.mp3'=any(attachments) then id::text||'/audio.mp3' else prior.audio end
      where id=item.id;
  elsif operation in ('publish','reject') and item.status='review' and item.author_id<>auth.uid()
     and cep_core.has_permission('learning.publish') then
    if operation='publish' and item.previous_id is not null then
      update public.learning_lessons set status='archived' where id=item.previous_id and status='published';
      if not found then raise exception 'Superseded revision'; end if;
    end if;
    update public.learning_lessons set status=case operation when 'publish' then 'published' else 'archived' end where id=item.id;
  else raise exception 'Denied' using errcode='42501'; end if;
end $$;
revoke all on function public.learning_transition(uuid,text,text[]) from public,anon;
grant execute on function public.learning_transition(uuid,text,text[]) to authenticated;
