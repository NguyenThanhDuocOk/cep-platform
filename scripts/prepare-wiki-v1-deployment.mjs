import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { checksum, historyArray, reviewedSql, withoutTransaction } from './prepare-admin002-deployment.mjs';

// Pinned after isolated functional and deployment regression. Any edit requires review and re-pinning.
const reviewed = {
  'migrations/20261212100000_wiki_v1_editor.sql':
    '8e4092196188e4f5937f40a7e936433d1c161cefdd96a19e09c83d0b5bc0f142',
  'migrations/20261212110000_wiki_bulk_import.sql':
    '256b83edd3d89649a44161b98f69e4c9511553e0002dab137128e8ab2383510e',
  'migrations/20261212120000_wiki_media.sql':
    '3e5d8650cb18e8a3a52dd16fe82cf48eaec763b27d09f528a5554987d2399e03',
  'migrations/20261212130000_wiki_member_research.sql':
    '4ac6a4aaf258986522f946de7047fb3a401a1ce9b488296f0ed3a8a75b7f0275',
  'deployment/wikiv1-baseline.sql': '344ebf89e18e6b09bf68ac94c0d326503e99dbf6b9b60bcd6af45ea7216853ae',
  'deployment/wikiv1-postflight.sql': '870bef7a610becdd6828df6048390225ee60b8177abd6e355401dad94d25463a',
};
export function prepareWikiV1Deployment() {
  const read = (path) => reviewedSql(path, reviewed[path]);
  const migrations = Object.keys(reviewed)
    .filter((path) => path.startsWith('migrations/'))
    .map((path) => {
      const [, version, name] = path.match(/\/(\d+)_(.*)\.sql$/);
      const body = withoutTransaction(read(path));
      return `${body}\ninsert into supabase_migrations.schema_migrations(version,name,statements)
values ('${version}','${name}',${historyArray(body, '$cep_wikiv1_history$')});`;
    })
    .join('\n');
  return `-- Wiki V1 Development. Requires NEW explicit approval and verified encrypted recovery point.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
set local search_path=pg_catalog;
lock table supabase_migrations.schema_migrations in share row exclusive mode;
select pg_advisory_xact_lock(204002,1);
${read('deployment/wikiv1-baseline.sql')}
create temporary table cep_wikiv1_published on commit drop as
  select u.id,u.published_revision_id,r.status,r.updated_at from public.universities u
    join public.university_revisions r on r.id=u.published_revision_id;
${migrations}
${read('deployment/wikiv1-postflight.sql')}
do $$ begin
  if exists(select 1 from cep_wikiv1_published p left join public.universities u using(id)
    left join public.university_revisions r on r.id=u.published_revision_id
    where u.id is null or p.published_revision_id is distinct from u.published_revision_id
      or p.status is distinct from r.status or p.updated_at is distinct from r.updated_at) then
    raise exception 'Existing published university changed';
  end if;
end; $$;
notify pgrst,'reload schema';
commit;
`;
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const sql = prepareWikiV1Deployment();
    const [mode, file] = process.argv.slice(2);
    if (mode === '--output' && file) writeFileSync(file, sql, 'utf8');
    else if (mode === '--check' && file) {
      if (checksum(readFileSync(file)) !== checksum(sql)) throw Error('Generated SQL SHA-256 mismatch');
    } else throw Error('Usage: node scripts/prepare-wiki-v1-deployment.mjs --output|--check SQL_FILE');
    console.log('PASS Wiki V1 SQL SHA-256 ' + checksum(sql));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
