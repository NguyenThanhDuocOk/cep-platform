param([switch]$ApprovedDevelopment)
if (!$ApprovedDevelopment) { throw 'Explicit Lead approval for the Wiki Content Development migration is required.' }
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath 'E:\CEP-PLATFORM'
$psql = 'E:\PostgresSQL\bin\psql.exe'
$connection = 'host=aws-1-ap-southeast-2.pooler.supabase.com port=5432 dbname=postgres user=postgres.ljsdatzmtqltlevobzif sslmode=require connect_timeout=10'
$phase = 'preflight'
$exitCode = 1
$archive = $null
$archiveHash = $null
$backupPassed = $false
$finished = $false
$migrationCommitted = $false
$postflightPassed = $false
$resultFile = 'E:\CEP-PLATFORM\.qa\wiki-content-rollout-result.json'
function Invoke-Checked([string]$Program, [string[]]$Inputs) {
    & $Program @Inputs
    if ($LASTEXITCODE -ne 0) { throw "$([IO.Path]::GetFileName($Program)) exited with code $LASTEXITCODE" }
}
function Get-Sha256([string]$LiteralPath) {
    $algorithm = [Security.Cryptography.SHA256]::Create()
    try {
        $stream = [IO.File]::OpenRead((Get-Item -LiteralPath $LiteralPath).FullName)
        try { return [BitConverter]::ToString($algorithm.ComputeHash($stream)).Replace('-', '') }
        finally { $stream.Dispose() }
    } finally { $algorithm.Dispose() }
}
function Write-RolloutStatus {
    [ordered]@{phase=$phase; exitCode=if ($finished) {$exitCode} else {$null}; archive=$archive; sha256=$archiveHash;
        backupPassed=$backupPassed; migrationCommitted=$migrationCommitted; postflightPassed=$postflightPassed;
        finished=$finished; updatedUtc=[DateTime]::UtcNow.ToString('o')} | ConvertTo-Json | Set-Content -LiteralPath $resultFile -Encoding UTF8
}
Write-RolloutStatus
try {
    Write-Host 'WIKI-CONTENT approved Development rollout. Enter passwords only in this console.'
    $backupTools = 'E:\CEP-BACKUPS\CORE002C1-tools'
    $reviewedBackup = @{
        'Run-Core002C1.ps1' = '08DC206384DF401564A45AD6C4862A805C4F7D13426F5BAC5CA152339A719AA5'
        'capture.sql' = '167B6896CB1A543431944A363538E2604F000F15B13720467438ED6D0EAA439B'
        'compare.sql' = '1FD1313429E002C8A1634B646E059D7B2EA36FCE92264B0ED888FF1C44B1E8D4'
        'baseline.sql' = '2D00597E087E74626919FCD1E7880E6E2A9870896C924CBEE134C2AFC7927E11'
        'wiki-catalog.sql' = 'A7984DE83E088D60332794C1C7562290F195B2D2712D040F1A9A87D91040A553'
    }
    foreach ($file in $reviewedBackup.Keys) {
        if ((Get-Sha256 (Join-Path $backupTools $file)) -cne $reviewedBackup[$file]) {
            throw "Reviewed backup workflow mismatch: $file. Revalidate Storage capture/restore before continuing."
        }
    }
    # Preserve the shared runner. Its reviewed copy adds only the new label to the Storage allowlist.
    $backupCopy = Join-Path (Get-Item -LiteralPath '.qa').FullName ('wiki-content-backup-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $backupCopy | Out-Null
    foreach ($file in $reviewedBackup.Keys) {
        Copy-Item -LiteralPath (Join-Path $backupTools $file) -Destination (Join-Path $backupCopy $file)
        if ((Get-Sha256 (Join-Path $backupCopy $file)) -cne $reviewedBackup[$file]) {
            throw "Backup tool changed while copying: $file"
        }
    }
    $backupRunner = Join-Path $backupCopy 'Run-Core002C1.ps1'
    $backupSource = [IO.File]::ReadAllText($backupRunner)
    $storageModes = "@('wikiv1','wikipublish')"
    if ([regex]::Matches($backupSource,[regex]::Escape($storageModes)).Count -ne 2) {
        throw 'Unexpected Storage backup mode selector.'
    }
    [IO.File]::WriteAllText($backupRunner,$backupSource.Replace($storageModes,"@('wikiv1','wikipublish','wikicontent')"))
    Invoke-Checked 'node.exe' @('scripts/prepare-wiki-content-deployment.mjs','--output','.qa/wiki-content-deploy.sql')
    Write-Host 'Enter the Development PostgreSQL password for the read-only baseline check.'
    Invoke-Checked $psql @('-X','-W','-v','ON_ERROR_STOP=1','-d',($connection + ' options=-cdefault_transaction_read_only=on'),'-f','supabase/deployment/wikicontent-baseline.sql','-c','select version,name,cardinality(statements) as statement_count from supabase_migrations.schema_migrations order by version;')
    $phase = 'backup'
    Write-RolloutStatus
    $startedAt = Get-Date
    Invoke-Checked 'powershell.exe' @('-NoProfile','-ExecutionPolicy','Bypass','-File',$backupRunner,'-BeforeMigration','wikicontent')
    $archives = @(Get-ChildItem -LiteralPath 'E:\CEP-BACKUPS' -Directory | Where-Object {
        $_.Name -like '*_PRE_WIKICONTENT_*' -and $_.CreationTime -ge $startedAt.AddSeconds(-2)
    } | ForEach-Object { Join-Path $_.FullName 'PRE-WIKICONTENT.7z' } | Where-Object { Test-Path -LiteralPath $_ })
    if ($archives.Count -ne 1) { throw 'Expected one newly verified WIKI-CONTENT recovery point' }
    $archive = $archives[0]
    $expected = ((Get-Content -LiteralPath "$archive.sha256" -TotalCount 1) -split '\s+', 2)[0]
    $archiveHash = Get-Sha256 $archive
    if ($expected -notmatch '^[0-9a-fA-F]{64}$' -or $archiveHash -cne $expected.ToUpperInvariant()) { throw 'Verified archive checksum mismatch' }
    $backupPassed = $true
    Write-Host "PASS verified backup SHA-256 $archiveHash"
    $phase = 'deployment'
    Write-RolloutStatus
    Invoke-Checked 'node.exe' @('scripts/prepare-wiki-content-deployment.mjs','--check','.qa/wiki-content-deploy.sql')
    Write-Host 'Enter the Development PostgreSQL password for the approved atomic deployment.'
    Invoke-Checked $psql @('-X','-W','-v','ON_ERROR_STOP=1','-d',$connection,'-f','.qa/wiki-content-deploy.sql')
    $migrationCommitted = $true
    $phase = 'postflight'
    Write-RolloutStatus
    Write-Host 'Enter the Development PostgreSQL password for read-only postflight verification.'
    Invoke-Checked $psql @('-X','-W','-v','ON_ERROR_STOP=1','-d',($connection + ' options=-cdefault_transaction_read_only=on'),'-f','supabase/deployment/wikicontent-postflight.sql','-o','.qa/wiki-content-remote-postflight.log')
    $postflightPassed = $true
    $exitCode = 0
    Write-Host 'PASS WIKI-CONTENT backup, atomic deployment, migration history, RPC grants, RLS and postflight'
} catch {
    Write-Host "STOP at $phase. $($_.Exception.Message)"
    if ($phase -eq 'deployment') { Write-Host 'If the connection failed near COMMIT, reconcile the migration ledger before any retry.' }
} finally {
    $finished = $true
    Write-RolloutStatus
}
Read-Host 'Press Enter to close this console'
exit $exitCode
