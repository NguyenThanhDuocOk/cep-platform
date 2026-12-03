# CEP Phase 05 QA and handoff

03 December 2026 · `feature/university-wiki` · Initial HEAD `af81813`

**Phase 05 CLOSED · PERF-001 CLOSED · CORE-003 CLOSED · GIT-002 READY · TEAM-001 READY**

The Lead verified the three Admin Center items on Supabase Development and approved local `next start` connected to that project as the equivalent target for internal developer handoff. Actual Production launch acceptance has its own future gate.

## PERF-001 before and after

Local Chrome at 1440 × 900 against a Next.js production build and an isolated Supabase fixture with eight published schools. Cold is the first document visit in a new browser context. Warm is the median of three revisits in that context. The harness intercepts prefetch and Chrome's network interception disables its HTTP cache. These timings include local host variability. Navigation is through the document load event, and JavaScript is decoded script size.

| Route | Cold first byte, ms | Warm first byte, ms | Warm document load, ms | Wiki reads | JS, KiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Homepage | 4227 → 7162 | 439 → 362 | 2055 → 1277 | 15 → 9 | 537 |
| Login | 561 → 1263 | 380 → 138 | 1286 → 867 | 0 | 506 |
| Registration | 253 → 183 | 83 → 79 | 624 → 451 | 0 | 506 |
| Wiki listing | 878 → 784 | 298 → 279 | 956 → 699 | 15 → 9 | 549 |
| Wiki detail | 752 → 951 | 427 → 587 | 867 → 1360 | 27 → 21 | 521 |
| User Portal | 383 → 304 | 232 → 192 | 910 → 652 | 0 | 516 |
| Profile settings | 1088 → 211 | 143 → 125 | 496 → 488 | 0 | 516 |
| Admin Dashboard | 222 → 302 | 248 → 244 | 1025 → 920 | 0 | 525 |
| User Management | 248 → 316 | 202 → 225 | 572 → 664 | 0 | 525 |
| Account detail | 303 → 304 | 680 → 316 | 1205 → 920 | 0 | 525 |
| Role Management | 231 → 248 | 193 → 185 | 687 → 380 | 0 | 525 |
| Audit Logs | 280 → 216 | 209 → 318 | 652 → 679 | 0 | 525 |

- Homepage and Wiki listing use six fewer reads per populated render. Wiki detail still loads the full selected record and uses the smaller query set for related cards. The comparison endpoint retains its full response shape. Protected pages made one Auth, one RBAC, and one Profile request per navigation in both runs. Rounded script sizes were stable.
- Warm detail, User Management and Audit Logs were slower in the initial sample. Cold Homepage and Login also took longer. The initial sample established the request reduction. It did not isolate hydration or establish repeatable latency regressions. The paired retest below addresses the Wiki detail handoff gate.
- The workspace fixture harness can be rerun with `node .qa/phase05-perf.cjs start` after a production build against the same Supabase configuration. The original baseline build included the existing unstaged and staged changes present at the start of Phase 05.
- The populated-catalog measurements were captured after the Wiki query change and before the Portal outage and narrow-header fixes. The final build was used for the Public/Wiki Chrome smoke and the live Development guest measurements below.

Live Supabase Development through a local production build, guest GETs only. Warm values are medians of three requests. The Development public catalog was empty.

| Route | HTTP | Cold first byte, ms | Warm first byte, ms | Warm provider, ms |
| --- | ---: | ---: | ---: | ---: |
| Homepage | 200 | 28573 → 2671 | 2033 → 377 | 722 → 285 |
| Login | 200 | 204 → 293 | 88 → 65 | — |
| Registration | 200 | 134 → 316 | 75 → 83 | — |
| Wiki listing | 200 | 448 → 339 | 658 → 552 | 577 → 504 |
| Unavailable Wiki slug | 404 | 632 → 620 | 453 → 530 | 308 → 492 |
| Seven protected Portal and Admin URLs | 307 | 79–161 → 56–186 | 52–139 → 49–107 | — |

Each live Wiki route used one provider request in both runs. That request took 14,473 ms on the baseline cold homepage and 9,882 ms on one final warm 404. These are external provider request times measured from the application host. The live results cannot validate the populated-catalog request improvement. Repeat with the same script using `node .qa/phase05-live.cjs start` on approved configuration.

### Populated Wiki detail retest

**PASS.** Chrome alternated build order in 24 paired rounds, with a fresh context and a revisit for each build in each round. Two warm-up rounds were excluded. Both builds used the same eight-school fixture and delay settings. The baseline restored only the three Wiki projection files from `af81813` in an ignored build workspace. The current build retained all Phase 05 fixes. P95 uses the nearest-rank method.

| Visit | First byte median / p95, ms | Document load median / p95, ms |
| --- | ---: | ---: |
| Cold baseline | 477 / 1,600 | 1,153 / 3,185 |
| Cold current | 443.5 / 834 | 1,172.5 / 2,205 |
| Warm baseline | 463.5 / 655 | 857.5 / 1,430 |
| Warm current | 396.5 / 659 | 799 / 1,216 |

Reads were 27 on every baseline visit and 21 on every current visit. Warm document-load medians improved in both 12-round blocks. The first block went from 875 to 810.5 ms and the second from 842.5 to 796.5 ms. Cold median document load was 19.5 ms higher and cold p95 was 980 ms lower. The original warm slowdown did not recur. The query optimization stays in the working tree.

```powershell
node .qa/phase05-build-baseline.cjs
node .qa/phase05-perf.cjs start --detail-compare
```

Raw samples are in `.qa/phase05-detail-retest.jsonl`.

### Live internal handoff navigation

**PASS.** Chrome used the final `next start` build with the existing Supabase Development project. The homepage loaded in 11,671 ms to DOM readiness. Same-document transitions reached Wiki in 2,900 ms, Learning in 147 ms, Login in 391 ms, and Registration in 362 ms. The three live provider GETs returned HTTP 200 in 3,597, 1,180, and 391 ms. The public Wiki showed its empty state and an unavailable detail URL returned 404. Five direct guest Portal and Admin URLs redirected to Login with `private, no-store`. This was a read-only guest run.

```powershell
node .qa/phase05-live.cjs start --navigation
```

Raw results are in `.qa/phase05-handoff-live.jsonl`.

## Fixes from integrated QA

- A permissions service outage led the Portal back to login after Auth had already verified the session. The Portal now displays a localized unavailable state and withholds profile data and account actions until the next verified request. The same guard handles this condition for the Admin Center.
- At 320 px the public header pushed the Vietnamese mobile menu beyond the viewport. The account action now uses a 44 px icon button with its localized accessible name at widths up to 359 px.
- Wiki and Learning section links in the public header use Next.js client navigation. Resource panels use native fragment navigation for the existing `:target` styling.

## Integrated acceptance

| Area | Status | Evidence |
| --- | --- | --- |
| ADMIN-001–003 on Development | VERIFIED BY LEAD | 12/12 live checks. Six migration entries end with `20261203100000 / admin_roles_audit / 10 statements`. The Lead confirmed the encrypted recovery points and the private server-side Admin Secret configuration. |
| Admin Center regression | PASS | The final Chrome build passed Dashboard, Users and account detail, Roles, and Audit. The mock scenarios covered guest/Student/Preview denial, module scoping, role changes, account locking, pagination, failure states, confirmation and keyboard behavior. |
| Email Auth, recovery, login persistence and logout | VERIFIED BY LEAD | CORE-001 live 11/11. The four local Auth guard tests cover the Preview boundary, cookie configuration, mutation Origin and return paths. |
| Portal and profile settings | VERIFIED BY LEAD | Live PORTAL-001–002 acceptance. Six access-contract tests covered profile ownership, allowed write fields, permission failure and Preview exclusion. |
| Portal and profile regression | PASS | Final Chrome fixture covered the protected pages, saving a name and language, password change, logout and role-controlled navigation. The outage regression kept both URLs accessible to the verified session, withheld private fields and actions, and retained `private, no-store`. |
| Database authorization | PASS | Isolated PostgreSQL regression passed for Development with Preview and Production without Preview. It covered Guest and authenticated access, locks and revocation, cross-account restrictions, multi-role assignments, audit, Wiki publication and module separation. Previous PostgreSQL 17 concurrency evidence applies to the identical migration code. |
| Public, Wiki and Learning | PASS | Final Chrome fixture verified VI/EN/ZH-CN, 320/375/768/1024/1440 px, Light/Dark/System, keyboard tabs, client navigation, search, filter, paging, saved-school persistence, comparison and a populated detail record. |
| Live Development guest | PASS | Baseline and final production builds connected to Development. The seven sampled private page URLs returned `307` with `private, no-store`. Lead-era checks covered 15 Admin URLs in all three locales and five backend RPC guest denials. |
| Internal handoff retest | PASS | Paired Wiki detail timing, live Development browser navigation, build, lint, typecheck, and staged and unstaged diff checks passed. The application source was unchanged during finalization. Existing security, database, and broader browser evidence carries forward, along with the Lead’s approved account and role workflows. |
| Actual Production launch acceptance | NOT APPLICABLE | Future launch gate. The Lead approved the Development-backed production-mode build for this internal handoff. |
| Learning staff business workflows, University CMS, Mentor Matching and Application Tracker | NOT APPLICABLE | The fixture verifies the implemented permissions and shell where applicable. These business workflows are deferred. |

## Security and Git

- **Critical, fixed locally.** The full `npm audit` identified `cross-spawn` 7.0.6 through ESLint on Windows. Updated the single transitive lockfile entry to 7.1.2. Full and production-only audits then reported zero advisories. [Advisory and fixed versions](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)
- **PASS.** Reviewed session verification, HTTPS cookie handling, Origin and redirect checks, mutation input boundaries, RLS, security-definer grants, live permission checks, audit writes and server-only Admin Secret use. PostgreSQL regression exercises the grants and authorization boundaries. Live grants and ledger are covered by the Lead’s report.
- **PASS.** Local `main` and the local `origin/main` ref are ancestors of HEAD, with a `0 / 2` split. Tracked, staged, and eligible untracked paths were reviewed. Local `.env.local`, `.qa`, build outputs, backup directories and recognized dump formats are ignored. The example env uses placeholders and safe local settings. Five versioned migration files plus the Development-only Preview proposal account for the six-entry Development ledger.
- **PASS.** The redacted scan found no matches in the working tree, index, four reachable commits, or 50 final client scripts. Lint, typecheck, production build and staged/unstaged diff checks passed. The full isolated migration regression and the 10 Auth/RBAC checks passed.
- Proposed commit groups are shared Auth/Profile/RBAC and Portal, Admin Dashboard, account management, role management and audit, then Phase 05 fixes and QA. The existing staged Dashboard migration stays staged separately. The production deployment decision remains with the Lead.

## Reproduce the local gates

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd audit
npm.cmd audit --omit=dev
node --test supabase/tests/core002-access.test.mjs
node supabase/tests/core002-regression.mjs
git -c core.safecrlf=false diff --check
git diff --cached --check
```

For the SQL runner, set `CEP_PGLITE_PATH` to a local PGlite module when the workspace fixture is unavailable. The existing Chrome and Auth guard harnesses are in ignored `.qa/`; they use synthetic identities. Reuse the Lead’s accepted live email and mutation evidence.

```powershell
node .qa/core001b-guards.cjs
node .qa/phase05-perf.cjs start --smoke
node .qa/portal002-browser.cjs
node .qa/admin001-browser.cjs
node .qa/admin002-browser.cjs
node .qa/admin003-browser.cjs
node .qa/phase05-secret-scan.cjs
```

## Phase 05 files

Application changes are in `globals.css`, `header.tsx`, `public-layout.tsx`, `auth/session.ts`, `admin/admin-access.ts`, `portal/member-dashboard.tsx`, and the Wiki `catalog.ts`, `repository.ts` and `school-card.tsx`. Release and handoff changes are in `.gitignore`, `package-lock.json`, `README.md`, `ADMIN003_DEPLOY.md`, `PROGRESS.md` and this report. Local fixture scripts and measurements are under `.qa/`.

## Signed-in spot checks for actual Production launch

Use approved accounts through the normal sign-in flow with Preview disabled. Keep these checks read-only.

1. **Student** opens the Portal and own profile. Verify direct Admin navigation and admin read requests are denied.
2. **Wiki Staff** opens the permission-scoped dashboard and Wiki. Verify Users, Roles, and Audit stay outside the staff account’s access.
3. **Super Admin** opens Users, one account detail, Roles, and Audit. Confirm representative reads return the expected data and protected responses carry `private, no-store`.
