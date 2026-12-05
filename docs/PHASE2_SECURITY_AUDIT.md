# Phase 2 — Accounts and Security Audit

Date: 2026-12-05
Branch: `audit/phase2-accounts-security`
Base: Phase 1 commit `992417c0c01fc599377bca8001c5a6e5e351ae43`

## Scope

Static review of the five account types (`repair_shop`, `seller`, `technician`, `advertiser`, `visitor`), signup/profile creation, dashboard/admin authorization, profile updates, storage policies, and the checked-in Supabase migrations.

No production deployment, merge, live database query, or schema change was performed.

## Findings

### Critical — self-service signup can request the admin database role

Evidence:
- `supabase/migrations/20260126000002_role_based_auth_setup.sql` reads `NEW.raw_user_meta_data->>'role'` in `public.handle_new_user()`.
- The function accepts `admin` as a valid value and writes it directly into `profiles.role`.
- The function is `SECURITY DEFINER`, so the insert runs with elevated database privileges.
- The current UI maps the five account types to `user`, `agent`, or `merchant`, but this does not protect the database from a direct Supabase Auth signup request that supplies `role: "admin"`.

Impact: an attacker may bypass the UI and attempt to create an administrator account through the public signup endpoint.

Required remediation:
1. Never derive privileged roles from `raw_user_meta_data`.
2. In the signup trigger, always assign a non-privileged default role (or map only explicitly permitted non-admin roles).
3. Grant administrator status only through a trusted server-side/admin-only workflow.
4. Add a regression test proving a signup request with `role: "admin"` cannot create an admin profile.
5. Verify with Supabase security advisors and a controlled test account before any production migration.

### High — later storage policies broaden access beyond file ownership

Evidence:
- `supabase/migrations/20260220000001_security_audit_fixes.sql` introduces owner-prefixed upload/delete rules for `item-images`.
- Later, `supabase/migrations/20261007214417_20261007000001_fix_functions_and_storage.sql` drops the owner-restricted upload policy and recreates it with only a bucket + authenticated-role check.
- The same later migration creates authenticated update and delete policies scoped only to the bucket, not to the uploader's UID. PostgreSQL permissive policies are combined with OR, so a broad policy can defeat a stricter owner policy that remains in place.

Impact: any authenticated user may be able to upload to arbitrary paths and update/delete other users' objects in the `item-images` bucket.

Required remediation:
1. Enforce `(storage.foldername(name))[1] = auth.uid()::text` for upload, update, and delete.
2. Keep public read-only access separate from authenticated write permissions.
3. Ensure admin overrides are explicit and backed by the database's trusted admin role.
4. Test cross-user access: user A must not update/delete user B's object.

### Medium — account-role definitions are split across two models

Evidence:
- The UI defines five account types in `src/types/user.ts`.
- Database authorization uses `user | agent | merchant | admin`.
- `src/services/authService.ts` contains a separate registration path using `customer | importer | technician` and another path that writes the legacy `role` model.
- The active registration page maps the five UI types to three database roles and stores the original `user_type` in auth metadata.

Impact: role semantics can drift between registration, profile creation, and dashboard rendering. This is not itself proof of privilege escalation, but it raises the risk of inconsistent authorization and account-specific functionality.

Required remediation:
1. Document one canonical mapping for all five account types.
2. Keep authorization roles separate from descriptive account types.
3. Remove or consolidate unused legacy registration paths only after confirming all call sites.
4. Test each account type end-to-end, including its dashboard sections and denied actions.

### Positive controls observed

- The active registration page uses the Supabase Auth signup flow and relies on the database trigger to create the profile rather than inserting a duplicate profile from the browser.
- The admin dashboard checks the database profile role before rendering its contents.
- The vendor dashboard checks authentication and redirects admin users to the admin dashboard.
- The profile page updates the signed-in user's row using the current auth UID.
- The AuthContext signs out accounts whose profile is explicitly marked inactive.

## Phase 2 acceptance gates

- [ ] Signup cannot create an admin role through user-controlled metadata.
- [ ] All five account types can register, confirm email where required, sign in, and reach the correct dashboard experience.
- [ ] Direct URL access to admin-only features is denied for non-admin users.
- [ ] Users cannot read, update, or delete another user's private profile or storage objects.
- [ ] Profile, upload, listing, messaging, and admin actions are covered by RLS/storage regression tests.
- [ ] Typecheck, production build, desktop/mobile E2E, and CI pass.
- [ ] Any required SQL migration is reviewed and tested on an isolated Supabase environment before production.

## Current status

This commit records the findings and acceptance gates only. The critical database fixes are intentionally not applied as frontend-only workarounds: they require a reviewed SQL migration and controlled database verification. The production site and live database remain unchanged.
