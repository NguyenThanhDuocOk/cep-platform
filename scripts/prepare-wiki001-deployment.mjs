import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checksum, historyArray, reviewedSql, withoutTransaction } from './prepare-admin002-deployment.mjs';

const version = '20261207100000';
const name = 'wiki_cms';
export function prepareWiki001Deployment() {
  const migration = reviewedSql('migrations/20261207100000_wiki_cms.sql',
    'f1d0428c18a81abff9f9431021eb0492491e46f395e0d1b61188d0d902d74ae1');
  const body = withoutTransaction(migration);
  const history = historyArray(body, '$cep_wiki001_history$');
  return `-- WIKI-001 Development. Apply only after explicit approval.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '60s';
set local search_path = pg_catalog;
lock table supabase_migrations.schema_migrations in share row exclusive mode;
select pg_advisory_xact_lock(204002, 1);
do $$
begin
  if current_database() <> 'postgres' or current_user <> 'postgres'
    or to_regclass('cep_wiki.preview_users') is null
    or to_regprocedure('public.set_user_role(uuid,text,boolean,text,boolean)') is null
    or to_regprocedure('public.admin_dashboard_metrics(boolean)') is null
    or to_regprocedure('public.admin_account(text)') is null
    or to_regprocedure('public.transition_university_revision(uuid,public.university_revision_status,text)') is null
    or to_regprocedure('public.wiki_save_draft(text,uuid,timestamptz,jsonb,jsonb)') is not null
    or (select array_agg(version || ':' || name order by version) from supabase_migrations.schema_migrations)
      is distinct from array['20261130063458:university_wiki', '20261130074003:development_preview',
        '20261201090000:shared_profile_rbac', '20261202090000:admin_dashboard_metrics',
        '20261202150000:admin_accounts', '20261203100000:admin_roles_audit'] then
    raise exception 'Unexpected pre-WIKI-001 Development baseline';
  end if;
end;
$$;
${body}
insert into supabase_migrations.schema_migrations(version, name, statements)
values ('${version}', '${name}', ${history});
do $$
declare
  signature text;
begin
  foreach signature in array array[
    'public.wiki_save_draft(text,uuid,timestamptz,jsonb,jsonb)', 'public.wiki_copy_draft(text,uuid)',
    'public.wiki_add_reference(text,text,jsonb,uuid)', 'public.wiki_list_universities(text,text,uuid,integer)',
    'public.wiki_get_revision(text,uuid)', 'public.wiki_review_revision(uuid,timestamptz,text,text)',
    'public.transition_university_revision(uuid,public.university_revision_status,text)'
  ] loop
    if not exists (select 1 from pg_proc p where p.oid = to_regprocedure(signature)
      and p.proowner = current_user::regrole and p.proconfig = array['search_path=""']
      and has_function_privilege('authenticated', p.oid, 'execute')
      and not has_function_privilege('anon', p.oid, 'execute')
      and not has_function_privilege('service_role', p.oid, 'execute')
      and not exists (select 1 from aclexplode(p.proacl) acl
        where acl.privilege_type = 'EXECUTE' and acl.grantee not in (p.proowner, 'authenticated'::regrole))) then
      raise exception 'Unexpected Wiki endpoint settings: %', signature;
    end if;
  end loop;
  if has_function_privilege('authenticated',
    'cep_wiki.transition_university_revision(uuid,public.university_revision_status,text)', 'execute')
    or exists (select 1 from public.university_revisions where development_sample and status = 'published') then
    raise exception 'Unexpected Wiki editorial boundary';
  end if;
end;
$$;
commit;
`;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const sql = prepareWiki001Deployment();
    const args = process.argv.slice(2);
    if (!args.length) process.stdout.write(sql);
    else if (args.length === 2 && args[0] === '--output') {
      writeFileSync(args[1], sql, 'utf8');
      console.log('Wrote WIKI-001 SQL SHA-256 ' + checksum(sql));
    }
    else if (args.length === 2 && args[0] === '--check') {
      if (checksum(readFileSync(args[1])) !== checksum(sql)) throw new Error('Generated SQL SHA-256 mismatch');
      console.log('PASS WIKI-001 SQL SHA-256 ' + checksum(sql));
    } else throw new Error('Usage: node prepare-wiki001-deployment.mjs [--output SQL_FILE | --check SQL_FILE]');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
