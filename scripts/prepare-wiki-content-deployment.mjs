import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checksum, historyArray, reviewedSql, withoutTransaction } from './prepare-admin002-deployment.mjs';

// Pinned after isolated functional and deployment regression. Any edit requires review and re-pinning.
const reviewed = {
  'migrations/20261217100000_wiki_content_management.sql':
    '96b736bdaa5df703cfc515371b0c8c0c982ce5847d24c48adc1f58765b3569a5',
  'deployment/wikicontent-baseline.sql':
    'dd59729ddb89e0fb3c0500b92ac42ab5c29dfc57ac08a48ad0301e5056e9dea8',
  'deployment/wikicontent-postflight.sql':
    '46a915a8372b0665b81295aefc23f470ac98eb14400de835548ab9c1a657187a',
};
export function prepareWikiContentDeployment() {
  const read = (path) => reviewedSql(path, reviewed[path]);
  const migrations = Object.keys(reviewed)
    .filter((path) => path.startsWith('migrations/'))
    .map((path) => {
      const [, version, name] = path.match(/\/(\d+)_(.*)\.sql$/);
      const body = withoutTransaction(read(path));
      return `${body}\ninsert into supabase_migrations.schema_migrations(version,name,statements)
values ('${version}','${name}',${historyArray(body, '$cep_wikicontent_history$')});`;
    })
    .join('\n');
  return `-- Wiki Content Development. Requires NEW explicit approval and verified encrypted recovery point.
begin isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='60s';
set local search_path=pg_catalog;
lock table supabase_migrations.schema_migrations in share row exclusive mode;
select pg_advisory_xact_lock(204002,1);
${read('deployment/wikicontent-baseline.sql')}
create temporary table cep_publish_data_snapshot(schema_name text,table_name text,digest text) on commit drop;
create temporary table cep_publish_functions on commit drop as
 select oid,proowner,proacl,prosecdef,proconfig from pg_proc;
create temporary table cep_publish_rls on commit drop as select oid,relrowsecurity,relforcerowsecurity from pg_class;
create temporary table cep_publish_policies on commit drop as select * from pg_policy;
do $$ declare t record; d text; begin
 for t in select n.nspname,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname in ('auth','public','cep_core','cep_wiki','storage') and c.relkind in ('r','p') loop
 execute format('select md5(coalesce(string_agg(v,chr(10) order by v),'''')) from (select (to_jsonb(x)-%L::text[])::text v from %I.%I x) q',array[]::text[],t.nspname,t.relname) into d;
 insert into cep_publish_data_snapshot values(t.nspname,t.relname,d);
 end loop;
end; $$;
${migrations}
${read('deployment/wikicontent-postflight.sql')}
do $$ declare t record; d text; begin
 for t in select * from cep_publish_data_snapshot loop
 execute format('select md5(coalesce(string_agg(v,chr(10) order by v),'''')) from (select (to_jsonb(x)-%L::text[])::text v from %I.%I x) q',case when t.schema_name='public' and t.table_name='universities' then array['cms_visibility','cms_restore_revision_id']
  when t.schema_name='cep_wiki' and t.table_name='media_assets' then array['cms_managed','cleanup_pending'] else array[]::text[] end,
  t.schema_name,t.table_name) into d;
 if d is distinct from t.digest then raise exception 'Application/Auth/Storage data changed during migration'; end if;
 end loop;
 if exists(select 1 from cep_publish_functions f left join pg_proc p using(oid) where p.oid is null or
   row(f.proowner,f.proacl,f.prosecdef,f.proconfig) is distinct from row(p.proowner,p.proacl,p.prosecdef,p.proconfig))
 or exists(select 1 from cep_publish_rls r left join pg_class c using(oid) where c.oid is null or
   row(r.relrowsecurity,r.relforcerowsecurity) is distinct from row(c.relrowsecurity,c.relforcerowsecurity))
 or exists((select * from cep_publish_policies except select * from pg_policy) union all
   (select * from pg_policy except select * from cep_publish_policies))
 then raise exception 'Existing permissions/RLS changed during migration'; end if;
end; $$;
notify pgrst,'reload schema';
commit;
`;
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const sql = prepareWikiContentDeployment();
    const [mode, file] = process.argv.slice(2);
    if (mode === '--output' && file) writeFileSync(file, sql, 'utf8');
    else if (mode === '--check' && file) {
      if (checksum(readFileSync(file)) !== checksum(sql)) throw Error('Generated SQL SHA-256 mismatch');
    } else throw Error('Usage: node scripts/prepare-wiki-content-deployment.mjs --output|--check SQL_FILE');
    console.log('PASS Wiki Content SQL SHA-256 ' + checksum(sql));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
