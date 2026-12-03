# ADMIN-003 · Supabase Development

Target `ljsdatzmtqltlevobzif`. The Lead reported the ADMIN-003 deployment and a six-entry ledger ending with `20261203100000 / admin_roles_audit / 10`. The preflight and deployment commands below document the completed rollout. Current acceptance evidence and remaining work are in section 3.

## 1. Verify the live baseline and recovery point

```bat
cd /d E:\CEP-PLATFORM
set "CEP_ADMIN003_DB=host=aws-1-ap-southeast-2.pooler.supabase.com port=5432 dbname=postgres user=postgres.ljsdatzmtqltlevobzif sslmode=require connect_timeout=8"
"E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN003_DB%" -c "BEGIN READ ONLY" -f "supabase\deployment\admin003-baseline.sql" -c "SELECT version,name,cardinality(statements) AS statement_count FROM supabase_migrations.schema_migrations ORDER BY version" -c "ROLLBACK"
```

Expect exactly these entries. The baseline also requires the three-argument role RPC, at least one eligible Super Admin, ADMIN-002 accounts and audit, and the Development Preview boundary. ADMIN-003 objects must be absent.

| Version | Name |
| --- | --- |
| `20261130063458` | `university_wiki` |
| `20261130074003` | `development_preview` |
| `20261201090000` | `shared_profile_rbac` |
| `20261202090000` | `admin_dashboard_metrics` |
| `20261202150000` | `admin_accounts` (31 statements) |

This permission migration requires a fresh verified recovery point. Run the existing backup runner with the same reviewed baseline. Enter the existing password at PostgreSQL prompts and the archive passphrase at 7-Zip prompts. Record the archive path and matching checksum after both PASS lines and exit code 0. The runner publishes the encrypted archive after isolated restore and comparison to the source snapshot.

```bat
powershell.exe -NoProfile -File "E:\CEP-BACKUPS\CORE002C1-tools\Run-Core002C1.ps1" -BeforeMigration admin003
set /p "CEP_ADMIN003_ARCHIVE=Enter the full verified PRE-ADMIN003.7z path: "
type "%CEP_ADMIN003_ARCHIVE%.sha256"
certutil -hashfile "%CEP_ADMIN003_ARCHIVE%" SHA256
set "CEP_ADMIN003_ARCHIVE="
```

## 2. Deploy after Lead approval

The generator pins the SHA-256 of the reviewed SQL inputs and checks the generated artifact byte for byte. The package takes the migration ledger lock and the shared role and account lock, then checks the baseline again. The schema, ten history statements and PostgREST reload commit together. Keep the existing Development server configuration.

```bat
node scripts\prepare-admin003-deployment.mjs > "%TEMP%\cep-admin003-deploy.sql" && node scripts\prepare-admin003-deployment.mjs --check "%TEMP%\cep-admin003-deploy.sql" && "E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN003_DB%" -f "%TEMP%\cep-admin003-deploy.sql"
```

After success, run the read-only postflight. Use it to reconcile state before retrying if the connection drops around commit.

```bat
"E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN003_DB%" -f "supabase\deployment\admin003-postflight.sql"
```

Expect six ledger entries, ending with `20261203100000 / admin_roles_audit / 10`. Expect three security-definer RPCs owned by `postgres` with an empty search path and execution granted to `authenticated` among API roles. The two reads are stable and the role change RPC is volatile. The reasonless signature is retired, the audit reason exists, at least one Super Admin is eligible, and both Preview counts are zero. Save the aggregate counts for comparison if rollback is needed.

## 3. Complete live acceptance with approved accounts

The matrix below records independent checks before Lead sign-off. The Lead subsequently confirmed 12/12 live checks for ADMIN-001–003 on Development, as recorded in [PROGRESS.md](PROGRESS.md#phase-05--03122026).

### Independent verification · 03 December 2026

| Acceptance criterion | Expected result | Actual result and evidence | Status |
| --- | --- | --- | --- |
| ADMIN-001–003 Guest direct access | Admin URLs redirect to sign-in, and direct API reads deny access. | The Development-backed build returned `307` with the correct login return path and `private, no-store` for all 15 Dashboard, Users list/detail, Roles and Audit URLs across VI/EN/ZH-CN. Development returned `401` / `42501` for all five corresponding read RPCs. | PASS |
| ADMIN-001 permission lookup outage | A verified session sees the access-unavailable state, with no Admin navigation or data retrieval. | The first Chrome run redirected to sign-in. After the local fix, the ADMIN-001 Chrome fixture confirmed the message, no Admin navigation or metrics, and no dashboard or fallback data calls during the simulated outage. | PASS locally |
| ADMIN-001 Dashboard grants and live data | Live owner, settings and EXECUTE grants match the runbook. The eight Super Admin metrics and projected activity match database records. | Guest denial verified. The Supabase MCP OAuth refresh failed, and PostgreSQL had no available authentication. Live metadata, source counts and the signed-in Dashboard comparison are pending. | BLOCKED |
| ADMIN-001 session scopes | Wiki Staff sees only Wiki metrics. Student cannot reach Dashboard through UI or API. | Isolated PostgreSQL verified account and metric scoping and denial. Approved signed-in live sessions were unavailable. | BLOCKED |
| ADMIN-002 directory and restricted access | Super Admin can list, search, filter and open real accounts. Student and Wiki Staff are denied by UI and API. | Isolated PostgreSQL and local Chrome fixtures passed. Live Guest access was denied. Super Admin, Student and Wiki Staff live verification is pending. | BLOCKED |
| ADMIN-002 account lifecycle | Creation, profile edit, recovery, lock and unlock work on an approved test account. The account code stays stable, and audit records match. | Local Chrome and isolated PostgreSQL passed. Live mailbox and mutation approval are pending. | BLOCKED |
| ADMIN-003 ledger and grants | Six ledger entries and the expected three endpoint grants. The reasonless role mutation is retired and at least one Super Admin remains eligible. | The Lead reported the six-entry ledger and completed postflight. A fresh privileged metadata check and comparison with saved postflight output were unavailable. | BLOCKED |
| ADMIN-003 roles, sessions and audit | Super Admin can assign and revoke roles. Existing sessions see the change, and audit records match. Student and Wiki Staff cannot use the UI or RPCs to manage roles. | Isolated PostgreSQL and local Chrome passed. Live Guest role catalog and audit reads were denied. Approved live sessions and permission to change test roles are pending. | BLOCKED |

Local retest passed lint, typecheck, the production build, all six access-contract tests, and the three Chrome fixture suites. Isolated PostgreSQL regression passed in both configurations. The outage fix is local. Previous live Development Preview denial and the Lead’s reported backup, restore and migration results remain recorded. Final closure requires Lead acceptance of the verification report.

### Remaining live checks

| Scope | Outstanding checks |
| --- | --- |
| ADMIN-001 | Confirm Dashboard RPC owner, settings and grants. Compare Super Admin metrics and activity with the read-only baseline. Confirm Student is denied and Wiki Staff gets Wiki metrics only, including when requesting platform metrics. |
| ADMIN-002 | Confirm Super Admin can list, search and open accounts, and Student and Wiki Staff are denied. With an approved mailbox, create an unverified account, edit its profile, complete recovery and sign in. Lock it and verify both the existing session and a fresh sign-in lose access. Unlock it, confirm access returns, and check that its code and audit history are correct. |
| ADMIN-003 | Confirm the saved postflight shows the expected grants and at least one eligible Super Admin. Compare role permissions and assigned accounts with a Super Admin session. Grant two approved roles to a test account, verify both in the existing session, revoke one and verify the other still applies. Inspect the actor, target, role, reason, time and outcome in the audit. Confirm Student and Wiki Staff are denied role and audit access, then remove the temporary test assignments. Reuse the local concurrency, last-admin, Wiki separation-of-duties and confirmation regression results. |

Use the existing detailed acceptance criteria for the earlier releases. [ADMIN-001 runbook](ADMIN001_DEPLOY.md) · [ADMIN-002 runbook](ADMIN002_DEPLOY.md)

## 4. Disable ADMIN-003 if approved

The rollback verifies the recorded migration and rejects a later migration. It removes the three ADMIN-003 endpoints and retains assignments, audit, account codes, and ledger history. The reasonless RPC stays retired. After approval, run the postflight before and after disabling, expect zero ADMIN-003 endpoints afterward, and compare the retained counts. Re-enable via a forward migration.

```bat
node scripts\prepare-admin003-deployment.mjs --rollback > "%TEMP%\cep-admin003-disable.sql" && node scripts\prepare-admin003-deployment.mjs --rollback --check "%TEMP%\cep-admin003-disable.sql" && "E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN003_DB%" -f "%TEMP%\cep-admin003-disable.sql"
"E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN003_DB%" -f "supabase\deployment\admin003-postflight.sql"
```
