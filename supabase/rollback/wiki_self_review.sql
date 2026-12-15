-- Restore independent editorial decisions; preserves all existing content and audit.
-- No data writes, role grants, RLS changes or demo publication.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';

create or replace function cep_wiki.transition_university_revision(
  target_revision uuid,
  next_status public.university_revision_status,
  review_note text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  school public.universities%rowtype;
  revision public.university_revisions%rowtype;
begin
  if actor is null or not cep_wiki.has_staff_role() then
    raise exception 'University Wiki staff access required' using errcode = '42501';
  end if;

  select u.* into school
  from public.universities u
  join public.university_revisions r on r.university_id = u.id
  where r.id = target_revision
  for update of u;

  if not found then
    raise exception 'University revision does not exist' using errcode = 'P0002';
  end if;

  select * into strict revision from public.university_revisions where id = target_revision for update;
  case next_status
    when 'pending_review' then
      if not cep_wiki.has_staff_role('editor') or revision.status <> 'draft' then
        raise exception 'An editor can submit a draft for review' using errcode = '42501';
      end if;
    when 'published', 'rejected' then
      if not cep_wiki.has_staff_role('publisher') or revision.status <> 'pending_review' then
        raise exception 'A publisher can decide a pending review' using errcode = '42501';
      end if;
    when 'archived' then
      if not cep_wiki.has_staff_role('publisher') or revision.status <> 'published' then
        raise exception 'A publisher can archive a published revision' using errcode = '42501';
      end if;
    else
      raise exception 'Unsupported review transition' using errcode = '22023';
  end case;

  if next_status = 'published' then
    -- Existing audit events record revision creation, draft edits and submission.
    if exists (
      select 1 from public.content_reviews cr
      where cr.revision_id = target_revision and cr.actor_id = actor
        and (cr.action in ('created', 'inserted', 'updated', 'deleted')
          or (cr.action = 'transition' and cr.to_status = 'pending_review'))
    ) then
      raise exception 'Contributors cannot publish their own revision' using errcode = '42501';
    end if;
    if revision.development_sample then
      raise exception 'Development samples cannot be published' using errcode = '23514';
    end if;
    if not exists (
      select 1 from public.university_translations where revision_id = target_revision and locale = 'vi'
    ) or not exists (
      select 1 from public.content_sources where revision_id = target_revision and verified_at is not null
    ) then
      raise exception 'A Vietnamese title and at least one verified source are required for publication'
        using errcode = '23514';
    end if;

    if school.published_revision_id is not null then
      update public.university_revisions set status = 'archived' where id = school.published_revision_id;
      insert into public.content_reviews (revision_id, actor_id, action, from_status, to_status)
      values (school.published_revision_id, actor, 'transition', 'published', 'archived');
    end if;
  end if;

  update public.university_revisions
  set status = next_status,
      published_at = case when next_status = 'published' then clock_timestamp() else revision.published_at end
  where id = target_revision;

  if next_status = 'published' then
    update public.universities set published_revision_id = target_revision where id = school.id;
  elsif next_status = 'archived' then
    update public.universities set published_revision_id = null where id = school.id;
  end if;

  insert into public.content_reviews (revision_id, actor_id, action, from_status, to_status, note)
  values (target_revision, actor, 'transition', revision.status, next_status, nullif(btrim(review_note), ''));
end;
$$;

create or replace function public.transition_university_revision(target_revision uuid, next_status public.university_revision_status, review_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not cep_wiki.has_staff_role() then
    raise exception 'Wiki staff access required' using errcode = '42501';
  end if;
  if next_status in ('published', 'rejected') then
    if not cep_wiki.has_staff_role('publisher') then
      raise exception 'Wiki publisher access required' using errcode = '42501';
    end if;
    perform 1 from public.universities u join public.university_revisions r on r.university_id = u.id
      where r.id = target_revision for update of u;
    if exists (select 1 from public.content_reviews where revision_id = target_revision and actor_id = auth.uid()
      and (action in ('created', 'inserted', 'updated', 'deleted') or to_status = 'pending_review')) then
      raise exception 'Contributors cannot decide their own revision' using errcode = '42501';
    end if;
    if next_status = 'published'
      and not exists (select 1 from public.content_reviews where revision_id = target_revision and action = 'approved') then
      raise exception 'The revision needs editorial approval' using errcode = '55000';
    end if;
  end if;
  perform cep_wiki.transition_university_revision(target_revision, next_status, review_note);
end;
$$;

create or replace function public.wiki_review_revision(target uuid, expected_updated_at timestamptz, operation text, note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  selected public.university_revisions;
begin
  if not cep_wiki.has_staff_role(case when operation = 'submit' then 'editor' else 'publisher' end) then
    raise exception 'Wiki editorial access required' using errcode = '42501';
  end if;
  if operation not in ('submit', 'approve', 'reject', 'publish') or operation is null
    or length(coalesce(note, '')) > 500 then
    raise exception 'Invalid review decision' using errcode = '22023';
  end if;
  perform 1 from public.universities u join public.university_revisions r on r.university_id = u.id
    where r.id = target for update of u;
  select * into selected from public.university_revisions where id = target for update;
  if not found or exists (
    select 1 from public.university_revisions where university_id = selected.university_id and development_sample
  ) then
    raise exception 'Real Wiki revision required' using errcode = '42501';
  end if;
  if expected_updated_at is distinct from selected.updated_at then
    raise exception 'Revision was changed' using errcode = '40001';
  end if;
  if operation in ('approve', 'reject', 'publish') and exists (
    select 1 from public.content_reviews where revision_id = target and actor_id = auth.uid()
      and (action in ('created', 'inserted', 'updated', 'deleted') or to_status = 'pending_review')
  ) then
    raise exception 'Contributors cannot decide their own revision' using errcode = '42501';
  end if;
  if operation in ('submit', 'approve') and (
    not exists (select 1 from public.university_translations where revision_id = target and locale = 'vi')
    or not exists (select 1 from public.content_sources where revision_id = target and verified_at is not null)
  ) then
    raise exception 'A Vietnamese name and a verified source are required' using errcode = '23514';
  end if;
  if operation = 'approve' then
    if selected.status <> 'pending_review' then
      raise exception 'Pending review is required' using errcode = '55000';
    end if;
    insert into public.content_reviews (revision_id, actor_id, action, entity_table, entity_id, note)
      values (target, auth.uid(), 'approved', 'university_revisions', target, nullif(btrim(note), ''));
    update public.university_revisions set updated_at = clock_timestamp() where id = target;
  else
    perform public.transition_university_revision(target, (case operation
      when 'submit' then 'pending_review' when 'reject' then 'rejected' when 'publish' then 'published'
    end)::public.university_revision_status, note);
  end if;
end;
$$;

create or replace function public.wiki_v1_capabilities() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select case when cep_wiki.has_staff_role() then jsonb_build_object('rankings', true, 'translation', true, 'media', true) else null end;
$$;

-- CREATE OR REPLACE preserves owners and existing ACLs. Keep the legacy implementation private.
revoke all on function cep_wiki.transition_university_revision(uuid, public.university_revision_status, text) from public, anon, authenticated, service_role;
notify pgrst, 'reload schema';
commit;
