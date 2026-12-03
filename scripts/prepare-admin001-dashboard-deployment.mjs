import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const version = '20261202090000';
const name = 'admin_dashboard_metrics';
const reviewedSha256 = 'a0d45e242437c02bdb3552c227e618addc5d914d26b2431fc3910cc63f615a18';
const historyQuote = '$cep_admin001_history$';

export function prepareAdmin001Deployment() {
  const url = new URL(`../supabase/migrations/${version}_${name}.sql`, import.meta.url);
  const source = readFileSync(url, 'utf8').replace(/\r\n/g, '\n');
  if (createHash('sha256').update(source).digest('hex') !== reviewedSha256) {
    throw new Error('The ADMIN-001 migration does not match the reviewed SHA-256');
  }

  // The reviewed file has one dollar-quoted function followed by REVOKE and GRANT.
  const body = source.replace(/^--[^\n]*\nbegin;\s*/i, '').replace(/\s*commit;\s*$/i, '');
  const functionEnd = body.indexOf('\n$$;') + 4;
  const statements = [body.slice(0, functionEnd), ...body.slice(functionEnd).trim().split('\n')];
  const history = statements.map(statement => `${historyQuote}${statement}${historyQuote}`).join(',\n');

  return `-- Generated from ${version}_${name}.sql for Supabase Development only.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
lock table supabase_migrations.schema_migrations in share row exclusive mode;

do $$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
     or to_regclass('cep_wiki.preview_users') is null then
    raise exception 'Development Preview prerequisite or deployment role is missing';
  end if;
  if (select array_agg(version || ':' || name order by version) from supabase_migrations.schema_migrations)
     is distinct from array['20261130063458:university_wiki','20261130074003:development_preview','20261201090000:shared_profile_rbac'] then
    raise exception 'Unexpected Development migration history';
  end if;
  if to_regprocedure('public.admin_dashboard_metrics(boolean)') is not null
     or to_regprocedure('cep_core.has_permission(text)') is null
     or to_regclass('cep_core.excluded_users') is null
     or to_regclass('cep_core.rbac_audit_logs') is null
     or to_regclass('cep_core.user_roles') is null
     or to_regclass('cep_core.role_permissions') is null
     or to_regclass('public.profiles') is null
     or to_regclass('public.university_revisions') is null
     or to_regclass('auth.users') is null then
    raise exception 'Dashboard RPC already exists or a schema prerequisite is missing';
  end if;
end;
$$;

${body}

do $$
declare rpc regprocedure := 'public.admin_dashboard_metrics(boolean)'::regprocedure;
begin
  if not exists (
    select 1 from pg_proc p
    where p.oid = rpc and p.prosecdef and p.provolatile = 's'
      and p.proowner = current_user::regrole and p.proconfig = array['search_path=""']
      and not exists (
        select 1 from aclexplode(p.proacl) acl
        where acl.privilege_type = 'EXECUTE' and acl.grantee not in (p.proowner, 'authenticated'::regrole)
      )
  ) or not has_function_privilege('authenticated', rpc, 'EXECUTE')
    or has_function_privilege('anon', rpc, 'EXECUTE')
    or has_function_privilege('service_role', rpc, 'EXECUTE') then
    raise exception 'Unexpected dashboard RPC owner, settings or EXECUTE grants';
  end if;
end;
$$;

insert into supabase_migrations.schema_migrations(version, name, statements)
values ('${version}', '${name}', array[${history}]::text[]);
notify pgrst, 'reload schema';
commit;
`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  process.stdout.write(prepareAdmin001Deployment());
}
