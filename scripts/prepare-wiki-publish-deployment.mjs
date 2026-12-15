import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checksum, historyArray, reviewedSql, withoutTransaction } from './prepare-admin002-deployment.mjs';

// Pinned after isolated functional and deployment regression. Any edit requires review and re-pinning.
const reviewed = {"migrations/20261215100000_wiki_self_review.sql": "6e1979c348ecf6b4e5a97e80b2da664ac94c17ea58559a871707c6789d677dd4", "migrations/20261215110000_wiki_immediate_publish.sql": "9223aaa7e5a10bbc69fb8201a01719f0a413521aab35d5558304691492c3c2de", "deployment/wikipublish-baseline.sql": "9e42f8946bca956481565dc6f99628c079339cc8358d43fd67d8ef8a5de9922e", "deployment/wikipublish-postflight.sql": "0c4459125fad41a837c9aa091e4ecbfb1d47d22760d686560e2db7529e9b287b"};
export function prepareWikiPublishDeployment() {
  const read = (path) => reviewedSql(path, reviewed[path]);
  const migrations = Object.keys(reviewed)
    .filter((path) => path.startsWith('migrations/'))
    .map((path) => {
      const [, version, name] = path.match(/\/(\d+)_(.*)\.sql$/);
      const body = withoutTransaction(read(path));
      return `${body}\ninsert into supabase_migrations.schema_migrations(version,name,statements)
values ('${version}','${name}',${historyArray(body, '$cep_wikipublish_history$')});`;
    })
    .join('\n');
  return `-- Wiki Publish Development. Requires NEW explicit approval and verified encrypted recovery point.
begin isolation level repeatable read;
set local lock_timeout='5s';
set local statement_timeout='60s';
set local search_path=pg_catalog;
lock table supabase_migrations.schema_migrations in share row exclusive mode;
select pg_advisory_xact_lock(204002,1);
${read('deployment/wikipublish-baseline.sql')}
create temporary table cep_publish_data_snapshot(schema_name text,table_name text,digest text) on commit drop;
create temporary table cep_publish_functions on commit drop as
 select oid,proowner,proacl,prosecdef,proconfig from pg_proc;
create temporary table cep_publish_rls on commit drop as select oid,relrowsecurity,relforcerowsecurity from pg_class;
create temporary table cep_publish_policies on commit drop as select * from pg_policy;
do $$ declare t record; d text; begin
 for t in select n.nspname,c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
 where n.nspname in ('auth','public','cep_core','cep_wiki','storage') and c.relkind in ('r','p') loop
 execute format('select md5(coalesce(string_agg(v,chr(10) order by v),'''')) from (select to_jsonb(x)::text v from %I.%I x) q',t.nspname,t.relname) into d;
 insert into cep_publish_data_snapshot values(t.nspname,t.relname,d);
 end loop;
end; $$;
${migrations}
${read('deployment/wikipublish-postflight.sql')}
do $$ declare t record; d text; begin
 for t in select * from cep_publish_data_snapshot loop
 execute format('select md5(coalesce(string_agg(v,chr(10) order by v),'''')) from (select to_jsonb(x)::text v from %I.%I x) q',t.schema_name,t.table_name) into d;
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
    const sql = prepareWikiPublishDeployment();
    const [mode, file] = process.argv.slice(2);
    if (mode === '--output' && file) writeFileSync(file, sql, 'utf8');
    else if (mode === '--check' && file) {
      if (checksum(readFileSync(file)) !== checksum(sql)) throw Error('Generated SQL SHA-256 mismatch');
    } else throw Error('Usage: node scripts/prepare-wiki-publish-deployment.mjs --output|--check SQL_FILE');
    console.log('PASS Wiki Publish SQL SHA-256 ' + checksum(sql));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
