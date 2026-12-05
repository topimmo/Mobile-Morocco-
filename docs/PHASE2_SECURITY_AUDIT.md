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

## Environment and verification limits

- Supabase production project reports `ACTIVE_HEALTHY`.
- The only listed Supabase development branch is named `main` and reports `MIGRATIONS_FAILED`; it is not a usable isolated test target.
- No new Supabase branch was created because branch creation can incur compute charges and requires cost confirmation.
- Vercel preview for this audit commit reached `READY`.
- This PR contains documentation only; no application or database fix is claimed as completed.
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
