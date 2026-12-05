# Phase 2 — Accounts and Security Audit (Reconciled)

Date: 2026-12-05
Branch: `audit/phase2-accounts-security`
Base: Phase 1 commit `992417c0c01fc599377bca8001c5a6e5e351ae43`

## Scope

Reviewed the five UI account types (`repair_shop`, `seller`, `technician`, `advertiser`, `visitor`), registration/profile creation, the checked-in historical SQL migrations, and the current Supabase database state using read-only queries and security advisors.

No production schema or data was changed. No production deployment or merge was performed.

## Important reconciliation: repository history vs live database

The historical checked-in migration `20260126000002_role_based_auth_setup.sql` is unsafe if replayed on a fresh environment: it copies `raw_user_meta_data.role` directly into `profiles.role` and accepts `admin`.

However, read-only inspection of the currently active Supabase database on 2026-12-05 shows that the deployed `public.handle_new_user()` has since been replaced with a safer implementation:

- It allowlists the five `user_type` values.
- It maps `technician` to `agent`, `repair_shop` and `seller` to `merchant`, and `advertiser` / `visitor` to `user`.
- It does not map user-controlled metadata to `admin`.
- Its legacy fallback recognizes only `agent` and `merchant`; all other values become `visitor` and therefore the ordinary `user` role.

Therefore the earlier claim that the CURRENT live signup trigger permits admin self-escalation is not supported by the current database state. The risk remains in the historical repository migration and must be neutralized in a forward migration / clean-install migration history before the repository is considered reproducible.

The live database migration history includes:
- `20261203200153_fix_five_account_types_and_profile_role_protection`
- `20261203200209_constrain_five_account_types`
- `20261203200433_fix_profile_update_policy_without_recursive_rls`

These entries explain why the current database differs from the older checked-in SQL.

## Current live Storage policy findings

Read-only inspection of `storage.objects` policies shows:

- Public read is enabled for the `item-images` and `store-images` buckets.
- UPDATE and DELETE policies for both buckets check object ownership (`owner = auth.uid()`).
- INSERT policies currently restrict writes to authenticated users and the bucket, but do not restrict the object path to a UID-prefixed folder.

The current policies do not show the earlier broad cross-user UPDATE/DELETE issue. The remaining hardening opportunity is to constrain upload paths after verifying every active upload call site and existing object path convention. Do not apply a path restriction until this compatibility check is complete.

## Supabase security advisor results (2026-12-05)

- Critical security findings: none returned.
- Warning: 8 public SECURITY DEFINER functions are executable by anon; examples include counter / view functions and `owns_store`.
- Warning: 9 SECURITY DEFINER functions are executable by authenticated users; these overlap with the anon findings and include `is_admin`.
- Warning: leaked-password protection is disabled.

These warnings require per-function call-site review before changing EXECUTE grants. Some counter functions are called by the client, so revoking access indiscriminately could break legitimate functionality. Enable leaked-password protection after checking the intended Auth configuration.

## Account model

The active UI defines five account types. The database uses the separate authorization roles `user | agent | merchant | admin`. The current live trigger maps account types to non-admin authorization roles. Keep these concepts separate: `user_type` describes the account experience; `role` grants database permissions.

The legacy `.migration-backup/src/services/authService.ts` still contains registration paths that send role metadata and a fallback profile creation path that reads `user.user_metadata.role`. These paths need call-site verification and consolidation; the database must remain the authority and must never trust browser metadata for admin privileges.

## Frontend account-flow review (2026-12-05)

A source review of the active Vite route tree and account components found:

- The active `/register` and `/auth/register` routes use `RegisterPage`; the active `/login` and `/auth/login` routes use `LoginPage`. The older `RegistrationForm` / `LoginForm` components and legacy registration helpers remain in the migration backup but are not mounted by the current `App.tsx` route tree.
- The active registration page sends one of the five allowlisted `user_type` values and a convenience `role` value in auth metadata. The live database trigger must remain authoritative for `profiles.role`; browser-supplied role metadata must never grant admin privileges.
- The active login page reads the profile returned by `AuthContext.signIn`. Admin routing is based on the database profile's `role` / `is_admin`; ordinary accounts share the dashboard shell.
- The dashboard sidebar and content sections derive available views from `profiles.user_type`. The current mapping is: repair_shop (repair/products), seller (products/store), technician (services), advertiser (ads), visitor (personal browsing hub).
- The profile editor updates personal fields only and displays the authorization role as read-only. Admin user management can change activation and verification flags but does not expose role or admin privilege editing.

### Initial session hydration timeout — implemented

The branch now applies a 10-second timeout to both `supabase.auth.getUser()` and the initial profile query in `AuthContext.checkSession()`. If the profile request times out after authentication succeeds, the provider retains the authenticated identity with a null profile (which grants no elevated privileges), logs the failure, and releases the initial loading state. A later `refreshProfile()` can hydrate the profile after connectivity recovers.

The change passed TypeScript typecheck and production build in the isolated sandbox. Browser verification of refresh and slow-network behavior remains blocked by missing Chromium system libraries in that sandbox and is still a release gate.

### What this review does not prove

Source inspection does not prove that all five account types can complete signup, email confirmation, login, dashboard navigation, profile edits, and logout in a real browser. No test users were created, no emails were sent, and no browser automation was run against the preview in this pass. These remain release gates.

## Environment and verification limits

- Supabase production project reports `ACTIVE_HEALTHY`.
- The only listed Supabase development branch is named `main` and reports `MIGRATIONS_FAILED`; it is not a usable isolated test target.
- No new Supabase branch was created because branch creation can incur compute charges and requires cost confirmation.
- Vercel preview for this audit commit reached `READY`.
- This PR includes a frontend-only 10-second initial auth hydration timeout guard plus audit documentation. No database migration, production schema, or production data was changed.
- No test user was created and no destructive / write query was run against production.

## Required next steps

1. Reconcile the checked-in migration history with the migrations already applied to the live database; preserve a reproducible forward migration that guarantees the safe trigger behavior on fresh installs.
2. Verify all active upload paths and then scope INSERT policies to the uploader's folder or owner.
3. Review each SECURITY DEFINER function's intended callers, harden search_path and EXECUTE grants where appropriate, and preserve required client counter behavior.
4. Enable leaked-password protection after confirming the Auth configuration.
5. Test all five account types, including registration, email confirmation, sign-in, correct dashboard, profile edits, and forbidden admin routes.
6. Run cross-user RLS / Storage tests against an isolated Supabase branch with working migrations.
7. Run typecheck, production build, desktop/mobile E2E, and GitHub Actions; do not mark the phase complete until these pass.

## Status

Phase 2 security review is reconciled against the live database, but remediation and isolated verification are not complete. Production remains unchanged.


## Dependency and source validation follow-up (2026-12-05)

A temporary Vercel sandbox was used to validate a candidate hardening set. In that isolated copy:
- The lockfile was regenerated to match package.json, and a subsequent `npm ci --legacy-peer-deps` completed.
- `npm audit fix --legacy-peer-deps` reported zero vulnerabilities in the complete dependency tree after compatible updates.
- `npm run typecheck`, `npm run build`, and targeted ESLint for `src/lib/utils.ts` passed.
- Three invalid/unescaped footer utility selectors and an unnecessary escape in the slug character class were corrected in the candidate copy.

Important release caveats:
- The regenerated lockfile has now been committed to this branch and reconciled against the checked-in package.json. All root dependency and devDependency specifications match exactly.
- Full repository lint still has 9 errors and 272 warnings in the checked-out baseline; no blanket suppressions or mass auto-fixes were applied.
- Browser E2E and the 1,000-user load test are not confirmed complete.
- Production code, production database, and production deployment were not changed.


## Latest verification pass (2026-12-05, isolated sandbox)

After the latest branch commit, the dependency repair was repeated from a fresh checkout in a Vercel sandbox:
- `npm install --package-lock-only --legacy-peer-deps --no-audit --no-fund` completed.
- `npm audit fix --legacy-peer-deps --no-fund` completed and reported **0 vulnerabilities**.
- `npm ci --legacy-peer-deps --no-audit --no-fund` completed successfully against the regenerated candidate lockfile.
- `npm run typecheck`, `npm run build`, and `git diff --check` passed.

Browser verification was attempted with the 106 desktop/mobile Playwright tests. The first attempt lacked the Chromium executable. Chromium downloaded successfully, but the browser could not start because the sandbox image lacks required Linux shared libraries (including NSS, ATK, X11, and GBM); installing system dependencies was unavailable because the image has no `apt-get`. Therefore **0/106 browser assertions are claimed as passed** in this pass; this is an environment blocker, not evidence that the app assertions passed or failed.

The regenerated lockfile has since been transferred and committed to this branch. A fresh `npm ci --legacy-peer-deps` was repeated successfully against the sandbox candidate. No 1,000-user load test was run. No production code, database, DNS, or deployment was changed.


## Auth hydration implementation follow-up (2026-12-05)

Commit `952afda4373b631734f206c13a209a1d5fb77a1f` adds the initial-session timeout guard described above. After syncing that commit into the isolated sandbox:
- `npm run typecheck` passed.
- `npm run build` passed.
- `git diff --check` passed.
- Targeted ESLint reported **0 errors and 1 existing Fast Refresh warning** in `AuthContext.tsx` (`react-refresh/only-export-components`); the command with `--max-warnings 0` therefore exits non-zero.
- Browser E2E remains unverified: the sandbox cannot launch Chromium because required OS shared libraries are unavailable. Do not count the 106 attempted cases as passing.


## Lockfile transfer and repository verification (2026-12-05)

The supplied GitHub URL was used to retrieve the original tracked lockfile as the transfer baseline. The regenerated candidate lockfile from the isolated Vercel sandbox was reconstructed and committed to this branch:

- Commit: `c8e9740ed8a6b289911ca5172fcf37c561597526`
- File: `.migration-backup/package-lock.json`
- New blob SHA: `92e57947b999b0d8f730de49a9f41ce05c79f4ac`
- Lockfile version: 3; 591 package entries.
- All dependency and devDependency specifications in `package.json` match the lockfile root metadata; no extra root devDependencies remain.

A subsequent isolated sandbox verification completed successfully:
- `npm ci --legacy-peer-deps --no-audit --no-fund`
- `npm run typecheck`
- `npm run build`
- `npm audit --audit-level=low` — 0 vulnerabilities.

The build emitted non-fatal Rollup annotation warnings from Zod v4. Browser E2E is still not verified because the sandbox lacks required Chromium system libraries. Full-repository ESLint and the 1,000-user load test are also outstanding. No production deployment, database change, DNS change, or PR merge was performed.


### Final preview verification update

On 2026-12-05, Vercel deployment for final branch head `ef0f1ab9e28bbe4e84b458482ee53b49cb96e1d8` reached `READY`. The preview returned HTTP 200 for `/`, `/phones`, `/repair-shops`, `/stores`, and `/compare`. These are route-delivery smoke checks only; they do not replace browser E2E or account-flow tests.


### Final lint/build recheck (2026-12-05)

After applying the focused lint fixes to the seven affected source/story files, the final sandbox recheck reports:
- `npm run typecheck`: passed.
- `npm run build`: passed; only non-fatal Rollup annotation warnings from Zod v4.
- `npx eslint src`: 0 errors, 272 warnings.
- `npm audit --audit-level=low`: 0 vulnerabilities.

The Vercel deployment triggered for an intermediate lint-fix commit `cba8c57` ended in `ERROR` with `lint_or_type_error`. The subsequent source state was rechecked directly in the isolated sandbox and typecheck/build passed, but a READY Vercel deployment for the latest branch head is still required. Browser E2E and load tests remain unverified.
