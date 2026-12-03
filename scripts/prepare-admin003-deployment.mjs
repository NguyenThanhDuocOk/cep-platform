import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checksum, historyArray, reviewedSql, withoutTransaction } from './prepare-admin002-deployment.mjs';

const version = '20261203100000';
const name = 'admin_roles_audit';

export function prepareAdmin003Deployment({ rollback = false } = {}) {
  const migration = reviewedSql(`migrations/${version}_${name}.sql`, '4831d1b4b5bed84f0055225dcdc4448930d080e05c79b187a6f0992e8e0d7705');
  const body = withoutTransaction(migration);
  const history = historyArray(body, '$cep_admin003_history$');
  const opening = `-- ADMIN-003 Supabase Development ${rollback ? 'feature disable' : 'deployment'}.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
set local search_path = pg_catalog;
lock table supabase_migrations.schema_migrations in share row exclusive mode;
select pg_advisory_xact_lock(204002, 1);
`;

  if (rollback) {
    const disable = reviewedSql('rollback/admin003.sql', '90ba3ecc3b31364bf81869a0f49ffa47d18ec396d4d9fcf32b2ffae7ed832bb0');
    return `${opening}
do $cep_admin003_rollback$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
     or to_regclass('cep_wiki.preview_users') is null
     or to_regprocedure('public.admin_dashboard_metrics(boolean)') is null
     or to_regprocedure('public.admin_account(text)') is null
     or to_regprocedure('public.set_user_role(uuid,text,boolean)') is not null
     or (select max(version) from supabase_migrations.schema_migrations) is distinct from '${version}'
     or not exists (select 1 from supabase_migrations.schema_migrations
       where version = '${version}' and name = '${name}' and statements = ${history}) then
    raise exception 'Unexpected ADMIN-003 feature disable target';
  end if;
end;
$cep_admin003_rollback$;
${withoutTransaction(disable)}
commit;
`;
  }

  const baseline = reviewedSql('deployment/admin003-baseline.sql', 'df6574c61746d90d69008c75e14700d472e1ec5a5530b587a4920ec4cf01e8c3');
  return `${opening}
${baseline}
${body}

do $$
declare endpoint record;
begin
  for endpoint in select * from (values
    ('public.admin_role_catalog(text,integer)', 's'),
    ('public.admin_audit_history(text,text,text,text,text,integer)', 's'),
    ('public.set_user_role(uuid,text,boolean,text,boolean)', 'v')
  ) as rpc(signature, volatility) loop
    if not exists (select 1 from pg_proc p
      where p.oid = to_regprocedure(endpoint.signature) and p.prosecdef
        and p.provolatile::text = endpoint.volatility
        and p.proowner = current_user::regrole and p.proconfig = array['search_path=""']
        and has_function_privilege('authenticated', p.oid, 'execute')
        and not has_function_privilege('anon', p.oid, 'execute')
        and not has_function_privilege('service_role', p.oid, 'execute')
        and not exists (select 1 from aclexplode(p.proacl) acl
          where acl.privilege_type = 'EXECUTE' and acl.grantee not in (p.proowner, 'authenticated'::regrole))) then
      raise exception 'Unexpected ADMIN-003 RPC grants or settings: %', endpoint.signature;
    end if;
  end loop;
  if to_regprocedure('public.set_user_role(uuid,text,boolean)') is not null
     or not exists (select 1 from pg_attribute where attrelid = 'cep_core.rbac_audit_logs'::regclass
       and attname = 'reason' and atttypid = 'text'::regtype and not attisdropped) then
    raise exception 'Unexpected ADMIN-003 role mutation or audit contract';
  end if;
end;
$$;

insert into supabase_migrations.schema_migrations(version, name, statements)
values ('${version}', '${name}', ${history});
commit;
`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const [first, ...rest] = process.argv.slice(2);
    const rollback = first === '--rollback';
    const args = rollback ? rest : process.argv.slice(2);
    const sql = prepareAdmin003Deployment({ rollback });
    if (!args.length) process.stdout.write(sql);
    else if (args.length === 2 && args[0] === '--check') {
      if (checksum(readFileSync(args[1])) !== checksum(sql)) throw new Error('Generated SQL SHA-256 mismatch');
      console.log(`PASS ${checksum(sql)}  ${args[1]}`);
    } else throw new Error('Usage: node prepare-admin003-deployment.mjs [--rollback] [--check SQL_FILE]');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
