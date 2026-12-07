# Five account types — security and workflow verification

Run only against a disposable local Supabase instance or isolated staging project.
Do not run these cases against production accounts or production data.

## Canonical account mapping

| Public account type | Expected legacy role |
| --- | --- |
| repair_shop | merchant |
| seller | merchant |
| technician | agent |
| advertiser | user |
| visitor | user |

## Database tests

1. Insert visitor with a forged merchant role. The trigger must persist user.
2. Insert visitor with a forged agent role. The trigger must persist user.
3. Insert advertiser with a forged merchant role. The trigger must persist user.
4. Insert seller or repair_shop with a forged user role. The trigger must persist merchant.
5. Insert technician with a forged user role. The trigger must persist agent.
6. Attempt to set is_admin=true, is_verified=true, is_active=false, or a paid subscription on INSERT. Persisted values must be false, false, true, and free.
7. Insert an unsupported or empty user_type. It must normalize to visitor/user or be rejected by the database constraint; it must never grant privileges.
8. Attempt to update one's own role, user_type, or is_admin. The update must fail with SQLSTATE 42501.
9. Verify ordinary profile fields remain editable by the owner.
10. Verify an authorized administrator can manage another user's account, while a non-admin cannot.
11. Verify suspended users cannot reactivate themselves.

## End-to-end account matrix

For each of repair_shop, seller, technician, advertiser, and visitor, create a fresh test account through the registration UI and verify:

- Registration stores the selected user_type and matching legacy role.
- Email-confirmation-required signup does not enter a protected dashboard before confirmation.
- Login loads exactly one profile and routes to the correct dashboard area.
- A manually edited dashboard URL cannot expose another account type's restricted view.
- The account can manage only records it owns, subject to moderation rules.
- Pending/rejected records are not publicly visible; approved records are visible.
- Account A cannot read or mutate Account B's private profile, store, repair shop, listings, services, or campaign data.
- Sign-out, expired sessions, suspended accounts, and mobile refresh/navigation do not expose a stale dashboard.

## Account-type content policy matrix

Verify these writes through the authenticated Supabase API, not only through the UI.
Admin-all policies remain a separate, privileged path.

| Account type | Stores | Items | Repair shops | Repair services | Listings | Commercial campaigns |
| --- | --- | --- | --- | --- | --- | --- |
| repair_shop | Deny | Deny | Allow own | Deny store-backed services | Allow own | Deny |
| seller | Allow own | Allow own | Deny | Deny | Allow own | Deny |
| technician | Allow own | Deny | Deny | Allow own | Deny | Deny |
| advertiser | Deny | Deny | Deny | Deny | Allow own | Allow draft only |
| visitor | Deny | Deny | Deny | Deny | Deny | Deny |

For each table, verify both INSERT and UPDATE/DELETE ownership checks, including
attempts to change the owner ID to another account. Public SELECT must continue
to expose approved content only. Legacy rows with NULL user_type retain only
the explicitly documented role-based compatibility paths in the migration.

The repair-shop account manages its public repair-shop profile through
`repair_shops`; store-backed `repair_services` are reserved for technician
accounts in the current application flow.

## Verification limitation

The repository's application source is under .migration-backup/, while the root package is a workspace shell. Confirm the Vercel project root/build configuration before relying on a preview build. This test plan and migration do not modify production SQL, users, storage, or authentication settings.
