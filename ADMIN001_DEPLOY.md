# ADMIN-001 dashboard RPC · Supabase Development

Target project `ljsdatzmtqltlevobzif`. Migration `20261202090000_admin_dashboard_metrics.sql` is read-only at runtime. It returns aggregate counts and up to five projected activity items per list. Account statistics and activity require an eligible Super Admin with `admin.access` and `core.roles.manage`. Wiki scope requires eligible Wiki staff with `admin.access` and `wiki.read_staff`, or Super Admin. Development Preview accounts and sample revisions are excluded.

## Before deployment

1. Run the read-only commands below in CMD. Enter the Development database password at the PostgreSQL prompt. Expect `postgres` for the database and role, a present `cep_wiki.preview_users` table, and an empty `dashboard_rpc` column. The ledger must contain exactly the three versions recorded below. Stop on drift or a partially applied deployment.
2. Capture a fresh encrypted recovery point covering Auth, `public`, `cep_core`, `cep_wiki`, and `supabase_migrations`. Run the backup command below. The runner prompts for the Development password and a separate archive passphrase. Record `Verified recovery point` and both PASS lines before applying the migration. [Supabase backups](https://supabase.com/docs/guides/platform/backups)

```bat
powershell.exe -NoProfile -File "E:\CEP-BACKUPS\CORE002C1-tools\Run-Core002C1.ps1" -Admin001
```

```bat
cd /d E:\CEP-PLATFORM
set "CEP_ADMIN001_DB=host=aws-1-ap-southeast-2.pooler.supabase.com port=5432 dbname=postgres user=postgres.ljsdatzmtqltlevobzif sslmode=require connect_timeout=8"
"E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN001_DB%" -c "BEGIN READ ONLY; SELECT current_database(), current_user, to_regclass('cep_wiki.preview_users') AS development_preview, to_regprocedure('public.admin_dashboard_metrics(boolean)') AS dashboard_rpc; SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version; ROLLBACK;"
```

| Version | Name |
| --- | --- |
| `20261130063458` | `university_wiki` |
| `20261130074003` | `development_preview` |
| `20261201090000` | `shared_profile_rbac` |

## Deploy the approved migration

With the same CMD session and target, run this after preflight and backup verification. The generator verifies the migration’s SHA-256 with LF line endings. The SQL checks the target schema and ledger, creates the function and restrictive grants, and records its three statements in the same transaction. The Development-only Preview migration remains recorded. [Supabase migration history](https://supabase.com/docs/guides/deployment/database-migrations)

```bat
node scripts\prepare-admin001-dashboard-deployment.mjs > "%TEMP%\cep-admin001-20261202090000.sql" && "E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN001_DB%" -f "%TEMP%\cep-admin001-20261202090000.sql"
```

## Live verification

Current acceptance evidence is recorded in the [Admin Center verification matrix](ADMIN003_DEPLOY.md#3-complete-live-acceptance-with-approved-accounts).

Run the following as a read-only query in `psql` or the Supabase SQL Editor. Expect one history row with three statements. The function must be stable and security definer, owned by `postgres`, with an empty search path and API execution granted only to `authenticated`.

```sql
begin read only;
select version, name, cardinality(statements) as statement_count
from supabase_migrations.schema_migrations where version = '20261202090000';
select p.proowner::regrole as owner, p.provolatile, p.prosecdef, p.proconfig,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_execute,
       has_function_privilege('anon', p.oid, 'EXECUTE') as guest_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') as service_role_execute
from pg_proc p where p.oid = to_regprocedure('public.admin_dashboard_metrics(boolean)');

with official_accounts as (
  select u.id, u.email_confirmed_at from auth.users u
  where nullif(u.email, '') is not null
    and (u.raw_app_meta_data->>'cep_account_type') is distinct from 'development_preview'
    and not exists (select 1 from cep_core.excluded_users e where e.user_id = u.id)
)
select count(*) as total, count(email_confirmed_at) as verified,
       count(*) filter (where exists (select 1 from cep_core.user_roles r
         where r.user_id = a.id and r.role_code = 'student')) as students,
       count(*) filter (where exists (select 1 from cep_core.user_roles r
         join cep_core.role_permissions p on p.role_code = r.role_code
         where r.user_id = a.id and p.permission_code = 'admin.access')) as staff
from official_accounts a;
select count(distinct university_id) as universities,
       count(*) filter (where status = 'published') as published,
       count(*) filter (where status = 'pending_review') as in_review,
       count(*) filter (where status = 'draft') as draft
from public.university_revisions where not development_sample;
rollback;
```

Use approved sessions for the live UI on `/en/admin/`, `/vi/admin/` and `/zh-cn/admin/`. Verify the endpoint status as well as the UI. A stale PostgREST schema cache can temporarily serve the Wiki fallback, so verify Super Admin data from the deployed RPC.

| Session | Expected result |
| --- | --- |
| Guest | Admin route redirects to sign-in. Direct RPC execution is denied. |
| Student | Admin route is inaccessible. Direct RPC returns `42501`. |
| Development Preview | Admin access remains blocked. Direct RPC execution returns `42501` if the excluded account has a token. |
| Wiki staff | Dashboard and Wiki page show the four Wiki counts. A direct RPC with `include_platform=true` returns `platform: null`. |
| Super Admin | All eight counts match the read-only baseline. Recent registrations and RBAC activity are newest first, capped at five each, and show only the approved fields. `include_platform=false` omits account counts and activity. |

Confirm that the RPC contains no account email addresses, account identifiers, Auth metadata, actor IDs, or raw audit payloads. Keep ADMIN-001 open until the Lead signs off on live Dashboard acceptance.

## Rollback

If an error occurs before `COMMIT`, the connection closes on error and rolls back the function and history write together. If the connection drops around `COMMIT`, repeat the read-only preflight and check whether both the function and history row exist before considering a retry.

After commit, get Lead approval before rollback. The SQL below targets the RPC and its history row. It stops if the target no longer matches the Development schema or a later migration has been applied. `RESTRICT` keeps dependencies intact. The application returns to the Wiki fallback and shows unavailable for Super Admin aggregates.

```sql
begin;
set local lock_timeout = '5s';
lock table supabase_migrations.schema_migrations in share row exclusive mode;
do $$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
     or to_regclass('cep_wiki.preview_users') is null
     or (select max(version) from supabase_migrations.schema_migrations) is distinct from '20261202090000'
     or not exists (select 1 from supabase_migrations.schema_migrations
                    where version = '20261202090000' and name = 'admin_dashboard_metrics' and cardinality(statements) = 3) then
    raise exception 'Unexpected ADMIN-001 rollback target';
  end if;
end;
$$;
drop function public.admin_dashboard_metrics(boolean) restrict;
delete from supabase_migrations.schema_migrations
where version = '20261202090000' and name = 'admin_dashboard_metrics';
notify pgrst, 'reload schema';
commit;
```
