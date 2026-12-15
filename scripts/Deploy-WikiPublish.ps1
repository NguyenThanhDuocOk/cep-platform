param([switch]$ApprovedDevelopment)
if (!$ApprovedDevelopment) { throw 'Explicit Lead approval for these two Wiki Publish Development migrations is required.' }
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
$resultFile = 'E:\CEP-PLATFORM\.qa\wiki-publish-rollout-result.json'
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
    Write-Host 'WIKI-PUBLISH approved Development rollout. Enter passwords only in this console.'
    $backupTools = 'E:\CEP-BACKUPS\CORE002C1-tools'
    $reviewedBackup = @{
        'Run-Core002C1.ps1' = '08DC206384DF401564A45AD6C4862A805C4F7D13426F5BAC5CA152339A719AA5'
        'capture.sql' = '167B6896CB1A543431944A363538E2604F000F15B13720467438ED6D0EAA439B'
        'compare.sql' = '1FD1313429E002C8A1634B646E059D7B2EA36FCE92264B0ED888FF1C44B1E8D4'
    }
    foreach ($file in $reviewedBackup.Keys) {
        if ((Get-Sha256 (Join-Path $backupTools $file)) -cne $reviewedBackup[$file]) {
            throw "Reviewed backup workflow mismatch: $file. Revalidate Storage capture/restore before continuing."
        }
    }
    Invoke-Checked 'node.exe' @('scripts/prepare-wiki-publish-deployment.mjs','--check','.qa/wiki-publish-deploy.sql')
    Write-Host 'Enter the Development PostgreSQL password for the read-only baseline check.'
    Invoke-Checked $psql @('-X','-W','-v','ON_ERROR_STOP=1','-d',($connection + ' options=-cdefault_transaction_read_only=on'),'-f','supabase/deployment/wikipublish-baseline.sql','-c','select version,name,cardinality(statements) as statement_count from supabase_migrations.schema_migrations order by version;')
    $phase = 'backup'
    Write-RolloutStatus
    $startedAt = Get-Date
    Invoke-Checked 'powershell.exe' @('-NoProfile','-ExecutionPolicy','Bypass','-File','E:\CEP-BACKUPS\CORE002C1-tools\Run-Core002C1.ps1','-BeforeMigration','wikipublish')
    $archives = @(Get-ChildItem -LiteralPath 'E:\CEP-BACKUPS' -Directory | Where-Object {
        $_.Name -like '*_PRE_WIKIPUBLISH_*' -and $_.CreationTime -ge $startedAt.AddSeconds(-2)
    } | ForEach-Object { Join-Path $_.FullName 'PRE-WIKIPUBLISH.7z' } | Where-Object { Test-Path -LiteralPath $_ })
    if ($archives.Count -ne 1) { throw 'Expected one newly verified WIKI-PUBLISH recovery point' }
    $archive = $archives[0]
    $expected = ((Get-Content -LiteralPath "$archive.sha256" -TotalCount 1) -split '\s+', 2)[0]
    $archiveHash = Get-Sha256 $archive
    if ($expected -notmatch '^[0-9a-fA-F]{64}$' -or $archiveHash -cne $expected.ToUpperInvariant()) { throw 'Verified archive checksum mismatch' }
    $backupPassed = $true
    Write-Host "PASS verified backup SHA-256 $archiveHash"
    $phase = 'deployment'
    Write-RolloutStatus
    Invoke-Checked 'node.exe' @('scripts/prepare-wiki-publish-deployment.mjs','--check','.qa/wiki-publish-deploy.sql')
    Write-Host 'Enter the Development PostgreSQL password for the approved atomic deployment.'
    Invoke-Checked $psql @('-X','-W','-v','ON_ERROR_STOP=1','-d',$connection,'-f','.qa/wiki-publish-deploy.sql')
    $migrationCommitted = $true
    $phase = 'postflight'
    Write-RolloutStatus
    Write-Host 'Enter the Development PostgreSQL password for read-only postflight verification.'
    Invoke-Checked $psql @('-X','-W','-v','ON_ERROR_STOP=1','-d',($connection + ' options=-cdefault_transaction_read_only=on'),'-f','supabase/deployment/wikipublish-postflight.sql','-o','.qa/wiki-publish-remote-postflight.log')
    $postflightPassed = $true
    $exitCode = 0
    Write-Host 'PASS WIKI-PUBLISH backup, atomic deployment, migration history, RPC grants, RLS and postflight'
} catch {
    Write-Host "STOP at $phase. $($_.Exception.Message)"
    if ($phase -eq 'deployment') { Write-Host 'If the connection failed near COMMIT, reconcile the migration ledger before any retry.' }
} finally {
    $finished = $true
    Write-RolloutStatus
}
Read-Host 'Press Enter to close this console'
exit $exitCode
