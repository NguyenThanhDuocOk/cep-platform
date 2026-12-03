# ADMIN-002 · Supabase Development

The Lead confirmed the live preflight. Development `ljsdatzmtqltlevobzif` has exactly the four baseline migrations through `20261202090000`, the Dashboard RPC exists, and ADMIN-002 accounts and directory are absent. Use a fresh Windows **CMD** window for the commands below. Deployment requires separate Lead approval.

## 1. Create and verify a fresh recovery point

```bat
cd /d E:\CEP-PLATFORM
powershell.exe -NoProfile -File "E:\CEP-BACKUPS\CORE002C1-tools\Run-Core002C1.ps1" -BeforeMigration admin002
```

Enter the Development database password at the PostgreSQL prompts and a separate archive passphrase at the 7-Zip prompts. Keep the passphrase in the approved password manager. The runner checks the baseline in a read-only transaction, captures the scoped dump and source fingerprints from the same snapshot, and restores into a disposable loopback PostgreSQL instance. The role dump omits role passwords. The archive covers `auth`, `public`, `cep_core`, `cep_wiki`, and `supabase_migrations`.

Proceed after exit code 0, both PASS lines, and `Verified recovery point` under `E:\CEP-BACKUPS\…_PRE_ADMIN002_…`. Recheck the published SHA-256 and record the archive path and matching hash in the release record.

```bat
set /p "CEP_ADMIN002_ARCHIVE=Enter the full verified PRE-ADMIN002.7z path: "
type "%CEP_ADMIN002_ARCHIVE%.sha256"
certutil -hashfile "%CEP_ADMIN002_ARCHIVE%" SHA256
set "CEP_ADMIN002_ARCHIVE="
```

**Backup policy.** Use risk-based backups. Account, permission, destructive and high-risk data migrations require a verified recovery point. UI-only changes require no database backup. For a later migration that needs backup, place a reviewed read-only baseline at `supabase/deployment/<slug>-baseline.sql` and run `-BeforeMigration <slug>`. The baseline should reject schema or ledger drift by raising a SQL error.

## 2. Configure the server secret

In the **Development** Supabase project, open **Settings → API Keys** and create a dedicated secret key with the `sb_secret_` prefix. Store it as `CEP_SUPABASE_ADMIN_SECRET` in the deployment platform’s private server runtime settings. For a local Development server, verify that `.env.local` is Git-ignored and open it in an editor.

```bat
git check-ignore .env.local && notepad .env.local
```

Add `CEP_SUPABASE_ADMIN_SECRET` with the key value in the editor and restart the server after saving. Keep the existing publishable key in its own setting and keep `CEP_WIKI_DEV_PREVIEW=0` on the Admin app instance. Keep the secret out of `NEXT_PUBLIC_` variables, CMD args, logs, chat, and Git. The account creation and recovery actions need this secret. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys), [Next.js environment variables](https://nextjs.org/docs/app/guides/environment-variables)

## 3. Apply after approval

The generator verifies SHA-256 of the reviewed SQL inputs with LF line endings. `--check` verifies the generated file byte for byte. The deployment takes the ledger lock, rechecks the Development baseline, and applies the migration and all 31 history statements atomically. The Auth backfill has a five-second lock timeout. PostgREST schema reload is queued for commit.

```bat
set "CEP_ADMIN002_DB=host=aws-1-ap-southeast-2.pooler.supabase.com port=5432 dbname=postgres user=postgres.ljsdatzmtqltlevobzif sslmode=require connect_timeout=8"
node scripts\prepare-admin002-deployment.mjs > "%TEMP%\cep-admin002-deploy.sql" && node scripts\prepare-admin002-deployment.mjs --check "%TEMP%\cep-admin002-deploy.sql" && "E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN002_DB%" -f "%TEMP%\cep-admin002-deploy.sql"
"E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN002_DB%" -f "supabase\deployment\admin002-postflight.sql"
```

Expect one ledger row with 31 statements, zero missing codes, zero codes outside the eligible population immediately after rollout, and six security-definer RPCs owned by `postgres` with an empty search path. Guest execution is denied for all six. Four User Management RPCs are callable by `authenticated` and enforce Super Admin authorization. Two Auth audit RPCs are callable by `service_role`. If the connection drops around commit, inspect the ledger and objects with read-only queries before retrying.

Confirm Guest, Student, Preview, and Wiki staff denial and Super Admin list and detail access. Use an approved mailbox to create a test account, edit its profile, lock and unlock it, verify the existing session restriction, and complete the recovery link and sign-in flow. Compare those actions with the audit history. Validate SMTP, the recovery template, and all three locale callback URLs. [Auth setup](AUTH_SETUP.md)

Current acceptance evidence is recorded in the [Admin Center verification matrix](ADMIN003_DEPLOY.md#3-complete-live-acceptance-with-approved-accounts).

## 4. Disable the feature if approved

The guarded rollback verifies the applied ledger entry and rejects a later migration. It disables the six endpoints while retaining codes, provisioning, restrictions, audit and migration history. Keep the app’s session checks deployed so existing locks still apply. Run the postflight before and after rollback, and verify the retained counts and zero account RPCs afterward. Re-enable with a forward migration.

```bat
node scripts\prepare-admin002-deployment.mjs --rollback > "%TEMP%\cep-admin002-disable.sql" && node scripts\prepare-admin002-deployment.mjs --rollback --check "%TEMP%\cep-admin002-disable.sql" && "E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN002_DB%" -f "%TEMP%\cep-admin002-disable.sql"
"E:\PostgresSQL\bin\psql.exe" -X -W -v ON_ERROR_STOP=1 -d "%CEP_ADMIN002_DB%" -f "supabase\deployment\admin002-postflight.sql"
```
