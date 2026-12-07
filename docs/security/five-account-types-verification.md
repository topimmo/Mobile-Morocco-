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

1. As an authenticated user, insert a profile with `user_type = 'visitor'` and a forged `role = 'merchant'`. The trigger must persist `role = 'user'`.
2. Repeat with visitor + forged agent, advertiser + forged merchant, seller + forged user, technician + forged user, and repair_shop + forged user. The persisted role must always match the mapping above.
3. Attempt to insert `is_admin = true`, `is_verified = true`, `is_active = false`, and a paid `subscription_type`. The persisted values must be false, false, true, and free.
4. Insert an unsupported or empty `user_type`. It must normalize to visitor/user (or be rejected by the database constraint; either outcome must not grant privileges).
5. Attempt to update one's own `role`, `user_type`, or `is_admin`. The update must fail with SQLSTATE 42501.
6. Verify that an owner can still update ordinary profile fields such as display name, phone, city, and description.
7. Verify an authorized administrator can manage another user's account type and role, while a non-admin cannot.
8. Verify a suspended user cannot reactivate their account.

## End-to-end account matrix

For each of repair_shop, seller, technician, advertiser, and visitor, create a fresh test account through the registration UI and verify:

- Registration stores the selected `user_type` and the matching legacy `role`.
- Email-confirmation-required signup does not enter a protected dashboard before confirmation.
- Login loads exactly one profile and routes to the correct dashboard area.
- A direct URL to another account type's dashboard view falls back to that account's permitted default view.
- The account can create, read, update, and delete only records it owns, subject to moderation rules.
- Pending/rejected records are not publicly visible; approved records are visible.
- Account A cannot read or mutate Account B's private profile, store, repair shop, listings, services, or campaign data.
- Sign-out, expired sessions, suspended accounts, and mobile refresh/navigation do not expose a stale dashboard.

## Current verification limits

The repository's application source is currently under `.migration-backup/`, while the root package is a workspace shell. Confirm the Vercel project root/build configuration before treating a build of this branch as an application verification. No production SQL, users, storage, or authentication settings are changed by this test plan.
