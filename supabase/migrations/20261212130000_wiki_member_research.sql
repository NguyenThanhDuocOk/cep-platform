begin;
create table public.saved_universities (
  user_id uuid not null references auth.users(id) on delete cascade,
  university_id uuid not null references public.universities(id),
  saved_at timestamptz not null default clock_timestamp(),
  primary key(user_id,university_id)
);
create table public.university_research (
  user_id uuid not null references auth.users(id) on delete cascade,
  university_id uuid not null references public.universities(id),
  viewed_at timestamptz not null default clock_timestamp(),
  primary key(user_id,university_id)
);
alter table public.saved_universities enable row level security;
alter table public.university_research enable row level security;
revoke all on public.saved_universities,public.university_research from public,anon,authenticated,service_role;
grant select on public.saved_universities,public.university_research to authenticated;
create policy own_saved on public.saved_universities for select to authenticated
  using(user_id=auth.uid() and cep_core.has_permission('core.profile.read'));
create policy own_research on public.university_research for select to authenticated
  using(user_id=auth.uid() and cep_core.has_permission('core.profile.read'));
create function public.wiki_saved_universities() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not cep_core.has_permission('core.profile.read') then raise exception 'CEP member required' using errcode='42501'; end if;
  return jsonb_build_object('user_id',auth.uid(),'saved',coalesce((
    select jsonb_agg(jsonb_build_object('slug',u.slug,'at',s.saved_at) order by s.saved_at desc)
      from public.saved_universities s join public.universities u on u.id=s.university_id
      where s.user_id=auth.uid() and cep_wiki.is_published_revision(u.published_revision_id)), '[]'),
    'recent',coalesce((select jsonb_agg(to_jsonb(r) order by r.at desc) from (
      select u.slug,v.viewed_at as at from public.university_research v join public.universities u on u.id=v.university_id
      where v.user_id=auth.uid() and cep_wiki.is_published_revision(u.published_revision_id)
      order by v.viewed_at desc limit 12) r),'[]'));
end;
$$;
create function public.wiki_save_university(school_slug text, operation text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare school_id uuid;
begin
  if not cep_core.has_permission('core.profile.read') then raise exception 'CEP member required' using errcode='42501'; end if;
  if operation not in ('save','remove','visit') or operation is null then raise exception 'Invalid saved university operation' using errcode='22023'; end if;
  select id into school_id from public.universities where slug=school_slug and cep_wiki.is_published_revision(published_revision_id);
  if not found then raise exception 'Published university required' using errcode='P0002'; end if;
  if operation='save' then
    insert into public.saved_universities(user_id,university_id) values(auth.uid(),school_id) on conflict do nothing;
  elsif operation='remove' then
    delete from public.saved_universities where user_id=auth.uid() and university_id=school_id;
  else
    insert into public.university_research(user_id,university_id) values(auth.uid(),school_id)
      on conflict(user_id,university_id) do update set viewed_at=clock_timestamp();
  end if;
  return public.wiki_saved_universities();
end;
$$;
revoke all on function public.wiki_saved_universities(),public.wiki_save_university(text,text) from public,anon,authenticated,service_role;
grant execute on function public.wiki_saved_universities(),public.wiki_save_university(text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
