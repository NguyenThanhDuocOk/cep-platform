-- ADMIN-001 dashboard metrics. Development deployment requires Lead authorization.
begin;

create function public.admin_dashboard_metrics(include_platform boolean default true) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  platform_allowed boolean;
  platform jsonb;
  wiki jsonb;
begin
  if not cep_core.has_permission('admin.access') then
    raise exception 'Admin dashboard access denied' using errcode = '42501';
  end if;

  platform_allowed := cep_core.has_permission('core.roles.manage') and exists (
    select 1 from cep_core.user_roles
    where user_id = auth.uid() and role_code = 'super_admin'
  );

  if include_platform is true and platform_allowed then
    with accounts as (
      select u.id, u.created_at, u.email_confirmed_at is not null as verified
      from auth.users u
      where nullif(u.email, '') is not null
        and (u.raw_app_meta_data->>'cep_account_type') is distinct from 'development_preview'
        and not exists (select 1 from cep_core.excluded_users e where e.user_id = u.id)
    ), account_counts as (
      select jsonb_build_object(
        'total', count(*),
        'verified', count(*) filter (where verified),
        'students', count(*) filter (where exists (
          select 1 from cep_core.user_roles r where r.user_id = accounts.id and r.role_code = 'student'
        )),
        'staff', count(*) filter (where exists (
          select 1 from cep_core.user_roles r
          join cep_core.role_permissions p on p.role_code = r.role_code
          where r.user_id = accounts.id and p.permission_code = 'admin.access'
        ))
      ) as metrics from accounts
    ), registrations as (
      select a.id, a.created_at, a.verified, p.display_name
      from (select * from accounts where created_at is not null order by created_at desc, id desc limit 5) a
      left join public.profiles p on p.id = a.id
    ), activity as (
      select a.id, a.created_at, a.entity, a.action
      from cep_core.rbac_audit_logs a
      where a.entity in ('roles', 'permissions', 'role_permissions', 'user_roles')
        and not exists (
          select 1 from (values (a.actor_id), (case when a.entity = 'user_roles'
            then coalesce(a.new_value->>'user_id', a.old_value->>'user_id')::uuid end)) as subject(id)
          where exists (select 1 from cep_core.excluded_users e where e.user_id = subject.id)
             or exists (select 1 from auth.users u where u.id = subject.id
                        and u.raw_app_meta_data->>'cep_account_type' = 'development_preview')
        )
      order by a.id desc limit 5
    )
    select jsonb_build_object(
      'counts', account_counts.metrics,
      'registrations', coalesce((select jsonb_agg(jsonb_build_object('at', created_at, 'name', display_name, 'verified', verified)
                                                order by created_at desc nulls last, id desc) from registrations), '[]'::jsonb),
      'audit', coalesce((select jsonb_agg(jsonb_build_object('at', created_at, 'entity', entity, 'action', action)
                                       order by id desc) from activity), '[]'::jsonb)
    ) into platform from account_counts;
  end if;

  if platform_allowed or cep_core.has_permission('wiki.read_staff') then
    select jsonb_build_object(
      'universities', count(distinct university_id),
      'published', count(*) filter (where status = 'published'),
      'pending_review', count(*) filter (where status = 'pending_review'),
      'draft', count(*) filter (where status = 'draft')
    ) into wiki
    from public.university_revisions where not development_sample;
  end if;

  return jsonb_build_object('platform', platform, 'wiki', wiki);
end;
$$;

revoke all on function public.admin_dashboard_metrics(boolean) from public, anon, authenticated, service_role;
grant execute on function public.admin_dashboard_metrics(boolean) to authenticated;

commit;
