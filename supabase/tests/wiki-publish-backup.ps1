param([switch]$ContentManagement)
$ErrorActionPreference = 'Stop'
$repo = 'E:\CEP-PLATFORM'
$toolPath = 'E:\CEP-BACKUPS\CORE002C1-tools'
$bin = 'E:\PostgresSQL\bin'
$qaRoot = Join-Path $repo '.qa'
$mode = if ($ContentManagement) {'wikicontent'} else {'wikipublish'}
$label = $mode.ToUpperInvariant()
$scratchPrefix = "$mode-backup-smoke-"
$scratch = Join-Path $qaRoot ($scratchPrefix + [guid]::NewGuid().ToString('N'))
$fixture = Join-Path $scratch 'fixture'
$sourceCluster = Join-Path $scratch 'source'
$testTools = Join-Path $scratch 'tools'
$started = $false

function Invoke-Check([string]$program, [string[]]$inputs) {
    & $program @inputs
    if ($LASTEXITCODE -ne 0) { throw "Fixture command failed ($LASTEXITCODE)." }
}

try {
    New-Item -ItemType Directory -Path $scratch,$fixture,$testTools | Out-Null
    $previewId = '00000000-0000-4000-8000-00000000f001'
    $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
    $listener.Start()
    try { $port = $listener.LocalEndpoint.Port } finally { $listener.Stop() }
    Invoke-Check "$bin\initdb.exe" @('-D',$sourceCluster,'-U','postgres','--auth=trust','--no-locale','--encoding=UTF8')
    $process = Start-Process -FilePath "$bin\pg_ctl.exe" -ArgumentList @('-D', $sourceCluster, '-l', (Join-Path $scratch 'source-server.log'), '-o', "`"-h 127.0.0.1 -p $port`"", '-w', 'start') -WindowStyle Hidden -PassThru
    if (!$process.WaitForExit(25000) -or $process.ExitCode -ne 0) { throw 'Fixture PostgreSQL did not start.' }
    $started = $true
    $env:PGHOST = '127.0.0.1'
    $env:PGPORT = [string]$port
    $env:PGUSER = 'postgres'
    $env:PGDATABASE = 'postgres'
    $env:PGSSLMODE = 'disable'
    $env:PGCLIENTENCODING = 'UTF8'

    $initSql = Join-Path $scratch 'init.sql'
    @'
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create table auth.users (
  id uuid primary key, email text, email_confirmed_at timestamptz, banned_until timestamptz,
  created_at timestamptz not null default now(), last_sign_in_at timestamptz, raw_app_meta_data jsonb default '{}', raw_user_meta_data jsonb default '{}'
);
create function auth.uid() returns uuid language sql stable as
  $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create schema supabase_migrations;
create table supabase_migrations.schema_migrations(version text primary key, name text, statements text[]);
insert into supabase_migrations.schema_migrations(version, name) values
 ('20261130063458', 'university_wiki'), ('20261130074003','development_preview'), ('20261201090000','shared_profile_rbac');
'@ | Set-Content -LiteralPath $initSql -Encoding Ascii
    $psqlArgs = @('-X','-w','-q','-v','ON_ERROR_STOP=1')
    foreach ($sql in @($initSql, "$repo\supabase\migrations\20261130063458_university_wiki.sql", "$repo\supabase\seed.sql", "$repo\supabase\proposals\db003_preview.sql")) {
        Invoke-Check "$bin\psql.exe" ($psqlArgs + @('-f', $sql))
    }
    Invoke-Check "$bin\psql.exe" ($psqlArgs + @('-c', "insert into auth.users(id,email,email_confirmed_at) values ('$previewId','preview@example.invalid',now()), ('00000000-0000-4000-8000-00000000f002','member@example.invalid',now()); insert into cep_wiki.preview_users values ('$previewId');"))
    Invoke-Check "$bin\psql.exe" ($psqlArgs + @('-f', "$repo\supabase\migrations\20261201090000_shared_profile_rbac.sql"))

    foreach ($migration in '20261202090000_admin_dashboard_metrics','20261202150000_admin_accounts','20261203100000_admin_roles_audit','20261207100000_wiki_cms') {
        Invoke-Check "$bin\psql.exe" ($psqlArgs + @('-f', "$repo\supabase\migrations\$migration.sql"))
        $version,$name = $migration -split '_',2
        Invoke-Check "$bin\psql.exe" ($psqlArgs + @('-c', "insert into supabase_migrations.schema_migrations(version,name) values('$version','$name');"))
    }
    Invoke-Check "$bin\psql.exe" ($psqlArgs + @('-c', "create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text); alter table storage.objects enable row level security; create policy fixture_storage_read on storage.objects for select to anon using(true); insert into storage.buckets values('fixture-private','fixture-private',false,1024,array['image/webp']); insert into storage.objects(bucket_id,name) values('fixture-private','preserve.webp');"))
    $migrations = @('20261212100000_wiki_v1_editor','20261212110000_wiki_bulk_import','20261212120000_wiki_media','20261212130000_wiki_member_research')
    if ($ContentManagement) { $migrations += '20261215100000_wiki_self_review','20261215110000_wiki_immediate_publish' }
    foreach ($migration in $migrations) {
        Invoke-Check "$bin\psql.exe" ($psqlArgs + @('-f', "$repo\supabase\migrations\$migration.sql"))
        $version,$name = $migration -split '_',2
        Invoke-Check "$bin\psql.exe" ($psqlArgs + @('-c', "insert into supabase_migrations.schema_migrations(version,name) values('$version','$name');"))
    }
    New-Item -ItemType Directory -Path (Join-Path $fixture 'supabase\deployment') -Force | Out-Null
    Copy-Item -LiteralPath "$repo\supabase\deployment\$mode-baseline.sql" -Destination (Join-Path $fixture "supabase\deployment\$mode-baseline.sql")

    @("NEXT_PUBLIC_SUPABASE_URL=https://ljsdatzmtqltlevobzif.supabase.co", "CEP_WIKI_PREVIEW_USER_ID=$previewId") |
        Set-Content -LiteralPath (Join-Path $fixture '.env.local') -Encoding Ascii
    foreach ($file in 'baseline.sql','compare.sql','wiki-catalog.sql') {
        Copy-Item -LiteralPath (Join-Path $toolPath $file) -Destination (Join-Path $testTools $file)
    }
    ([IO.File]::ReadAllText((Join-Path $toolPath 'capture.sql')) -replace '(exe) -W', '$1 -w') |
        Set-Content -LiteralPath (Join-Path $testTools 'capture.sql') -Encoding Ascii
    $runner = [IO.File]::ReadAllText((Join-Path $toolPath 'Run-Core002C1.ps1'))
    if ($ContentManagement) { $runner = $runner.Replace("@('wikiv1','wikipublish')", "@('wikiv1','wikipublish','wikicontent')") }
    $runner = $runner.Replace("`$backupRoot = 'E:\CEP-BACKUPS'", "`$backupRoot = '$scratch'").Replace("`$repo = 'E:\CEP-PLATFORM'", "`$repo = '$fixture'")
    $runner = $runner.Replace('aws-1-ap-southeast-2.pooler.supabase.com','127.0.0.1').Replace("'5432'","'$port'").Replace('postgres.ljsdatzmtqltlevobzif','postgres').Replace("'require'","'disable'")
    $runner = $runner.Replace("'-W'", "'-w'").Replace("'-p', 'candidate.7z'", "'-pAdmin001-fixture-only', 'candidate.7z'").Replace("'-oextracted', `$archiveForTest", "'-oextracted', '-pAdmin001-fixture-only', `$archiveForTest")
    $runner = $runner.Replace("function Invoke-Checked", "function Get-FileHash { throw 'Get-FileHash deliberately unavailable' }" + [Environment]::NewLine + "function Invoke-Checked")
    $fixtureRunner = Join-Path $testTools 'Run-Core002C1.ps1'
    Set-Content -LiteralPath $fixtureRunner -Value $runner -Encoding Ascii
    Invoke-Check 'powershell.exe' @('-NoProfile','-File',$fixtureRunner,'-BeforeMigration',$mode)
    $output = Get-ChildItem -LiteralPath $scratch -Directory | Where-Object Name -Like "*_PRE_${label}_*"
    if (@($output).Count -ne 1) { throw 'Expected exactly one new fixture recovery point.' }
    $archive = Join-Path $output.FullName "PRE-$label.7z"
    $recordedHash = (Get-Content -LiteralPath "$archive.sha256" -TotalCount 1) -split ' ', 2
    if (([BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash([IO.File]::ReadAllBytes($archive))).Replace('-','')) -ne $recordedHash[0]) { throw 'Published fixture checksum mismatch.' }
    Write-Host "PASS $label PostgreSQL 17 encrypted archive, Storage catalog/data/policy restore, source comparison and checksum"
} finally {
    if ($started) { Invoke-Check "$bin\pg_ctl.exe" @('-D',$sourceCluster,'-m','fast','-w','stop') }
    if (Test-Path -LiteralPath $scratch) {
        $resolved = (Resolve-Path -LiteralPath $scratch).Path
        if ((Split-Path -Parent $resolved) -eq $qaRoot -and (Split-Path -Leaf $resolved) -like "$scratchPrefix*") {
            Remove-Item -LiteralPath $resolved -Recurse -Force
        }
    }
}
