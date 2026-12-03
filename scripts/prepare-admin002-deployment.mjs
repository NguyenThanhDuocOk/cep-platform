import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const version = '20261202150000';
const name = 'admin_accounts';
export const checksum = data => createHash('sha256').update(data).digest('hex');

export function reviewedSql(path, sha256) {
  const sql = readFileSync(new URL(`../supabase/${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  if (checksum(sql) !== sha256) throw new Error(`Reviewed SHA-256 mismatch: ${path}`);
  return sql;
}

export function withoutTransaction(sql) {
  return sql.replace(/^(?:--[^\n]*\n)*begin;\s*/i, '').replace(/\s*commit;\s*$/i, '');
}

export function historyArray(body, tag = '$cep_admin002_history$') {
  // This checksum-pinned migration uses line comments, single quotes and $$-quoted function bodies.
  const statement = /(?:--[^\n]*\n|\$\$[\s\S]*?\$\$|'(?:''|[^'])*'|[^'$;-]|-(?!-))+;/g;
  const statements = body.match(statement);
  if (!statements || body.replace(statement, '').trim() || body.includes(tag)) {
    throw new Error('Unexpected migration SQL statement layout');
  }
  return `array[${statements.map(sql => `${tag}${sql.trim()}${tag}`).join(',\n')}]::text[]`;
}

export function prepareAdmin002Deployment({ rollback = false } = {}) {
  const migration = reviewedSql(`migrations/${version}_${name}.sql`, 'f6701b5e2bcde845fc6f211d538d817b610b36ead31ae72bba9feda70ba7876a');
  const body = withoutTransaction(migration);
  const history = historyArray(body);
  const opening = `-- ADMIN-002 Supabase Development ${rollback ? 'feature disable' : 'deployment'}.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
set local search_path = pg_catalog;
lock table supabase_migrations.schema_migrations in share row exclusive mode;
`;
  const closing = `notify pgrst, 'reload schema';
commit;
`;

  if (rollback) {
    const disable = reviewedSql('rollback/admin002.sql', 'b6d3503acfc5c09c4b77eb63fff0541f8abc542506714a94080f9bdd8ddaaebb');
    return `${opening}
do $cep_admin002_rollback$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
     or to_regclass('cep_wiki.preview_users') is null
     or to_regprocedure('public.admin_dashboard_metrics(boolean)') is null
     or to_regclass('cep_core.accounts') is null or to_regclass('cep_core.account_audit') is null
     or (select max(version) from supabase_migrations.schema_migrations) is distinct from '${version}'
     or not exists (select 1 from supabase_migrations.schema_migrations
                    where version = '${version}' and name = '${name}' and statements = ${history}) then
    raise exception 'Unexpected ADMIN-002 feature disable target';
  end if;
end;
$cep_admin002_rollback$;
${withoutTransaction(disable)}
${closing}`;
  }

  const baseline = reviewedSql('deployment/admin002-baseline.sql', 'fb4164ad51915dcaaac5e953abc07fd37584a31335a9d3ed0c34772167060b56');
  return `${opening}
${baseline}
${body}

do $$
declare endpoint record;
begin
  for endpoint in select * from (values
    ('public.admin_accounts(text,text,text,text,text,integer)', 'authenticated'),
    ('public.admin_account(text)', 'authenticated'),
    ('public.admin_account_update(text,text,text,text)', 'authenticated'),
    ('public.admin_account_lock(text,boolean,text)', 'authenticated'),
    ('public.admin_account_request(uuid,text,text,text)', 'service_role'),
    ('public.admin_account_finish(bigint,uuid,uuid,boolean)', 'service_role')
  ) as rpc(signature, caller) loop
    if not exists (select 1 from pg_proc p
      where p.oid = to_regprocedure(endpoint.signature) and p.prosecdef
        and p.proowner = current_user::regrole and p.proconfig = array['search_path=""']
        and has_function_privilege(endpoint.caller, p.oid, 'execute')
        and not exists (select 1 from unnest(array['anon','authenticated','service_role']) as runtime(role)
          where runtime.role <> endpoint.caller and has_function_privilege(runtime.role, p.oid, 'execute'))
        and not exists (select 1 from aclexplode(p.proacl) acl
          where acl.privilege_type = 'EXECUTE' and acl.grantee not in (p.proowner, endpoint.caller::regrole))) then
      raise exception 'Unexpected ADMIN-002 RPC grants or settings: %', endpoint.signature;
    end if;
  end loop;
  if exists (select 1 from auth.users u left join cep_core.accounts a on a.user_id = u.id
    where (a.user_id is not null) is distinct from (
      nullif(u.email, '') is not null
      and (u.raw_app_meta_data->>'cep_account_type') is distinct from 'development_preview'
      and not exists (select 1 from cep_core.excluded_users e where e.user_id = u.id))) then
    raise exception 'ADMIN-002 backfill does not match eligible accounts';
  end if;
end;
$$;

insert into supabase_migrations.schema_migrations(version, name, statements)
values ('${version}', '${name}', ${history});
${closing}`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [first, ...rest] = process.argv.slice(2);
    const rollback = first === '--rollback';
    const args = rollback ? rest : process.argv.slice(2);
    const sql = prepareAdmin002Deployment({ rollback });
    if (!args.length) process.stdout.write(sql);
    else if (args.length === 2 && args[0] === '--check') {
      if (checksum(readFileSync(args[1])) !== checksum(sql)) throw new Error('Generated SQL SHA-256 mismatch');
      console.log(`PASS ${checksum(sql)}  ${args[1]}`);
    } else throw new Error('Usage: node prepare-admin002-deployment.mjs [--rollback] [--check SQL_FILE]');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
