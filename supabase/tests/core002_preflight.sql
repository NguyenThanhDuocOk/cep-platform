-- READ ONLY. Run on the intended project before any remote migration.
-- Keep results (especially UUIDs) private. Compare definitions to the checked-in
-- Wiki migration and, in Development only, db003_preview.sql.
select n.nspname as schema_name, c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','cep_wiki','cep_core') and c.relkind='r'
order by 1,2;
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname in ('public','cep_wiki','cep_core') order by 1,2,3;
select n.nspname, p.proname, pg_get_functiondef(p.oid), p.proacl
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('cep_wiki','cep_core') or
  (n.nspname='public' and p.proname in ('transition_university_revision','current_permissions','set_user_role'))
order by 1,2;
select n.nspname, c.relname, t.tgname, pg_get_triggerdef(t.oid)
from pg_trigger t join pg_class c on c.oid=t.tgrelid
join pg_namespace n on n.oid=c.relnamespace
where not t.tgisinternal and (n.nspname in ('public','cep_wiki','cep_core')
  or (n.nspname='auth' and c.relname='users')) order by 1,2,3;
select s.user_id, s.role, u.email_confirmed_at is not null as confirmed,
  u.raw_app_meta_data->>'cep_account_type' = 'development_preview' as marked_preview
from cep_wiki.staff_roles s join auth.users u on u.id=s.user_id order by 1,2;
select count(*) as auth_accounts from auth.users;
select to_regclass('cep_wiki.preview_users') as development_preview_table;
-- If the last result is non-null, additionally execute the following SELECT:
-- select p.user_id, s.role from cep_wiki.preview_users p left join cep_wiki.staff_roles s using(user_id);
-- Verify the dedicated Preview UUID matches CEP_WIKI_PREVIEW_USER_ID privately.

select table_schema, table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema in ('public','cep_wiki','cep_core') order by 1,2,3,4;
select table_schema, table_name, column_name, grantee, privilege_type
from information_schema.role_column_grants
where table_schema in ('public','cep_wiki','cep_core') order by 1,2,3,4,5;
