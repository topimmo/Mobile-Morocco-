# Verified commercial-ad release blockers

This note records read-only checks against the live Supabase project and the current application branch. It is not a production migration and does not authorize selling or serving commercial inventory.

## Live schema facts

The existing commercial tables are present: `ad_campaigns`, `ad_bookings`, `banner_slots`, and `ad_events`. Do not create parallel replacement tables.

The live `ad_bookings.status` check constraint allows only `pending`, `confirmed`, and `cancelled`. The current `BannerSlot` query filters bookings by `status = 'active'`; this can never match a row under that constraint.

The live `banner_slots.slot` and `ad_bookings.slot` constraints allow only `top` and `bottom`. The current frontend `SlotType` also advertises `middle` and `sidebar`; those values are not valid for these live tables.

The current `getActiveBanner` frontend query checks booking status and dates but does not filter the joined campaign by verified payment. The live public SELECT policy for campaigns allows `approved` and `active` statuses without requiring `payment_status = 'verified'`. The public booking SELECT policy similarly checks only campaign status.

The live `ad_events` table has no event idempotency key or server-validation marker. Its public INSERT policy accepts rows when `event_type` is either `impression` or `click`, without proving a valid campaign/booking schedule, payment, or signed event token.

No Supabase Edge Functions were returned by the live project function listing at the time of this audit.

## Consequences

- Do not enable commercial inventory or treat browser-written event rows as billable CPM evidence.
- Do not remove or revoke the public event policy until the trusted ingestion endpoint is deployed, tested, and the frontend is switched.
- Do not revoke legacy marketplace ad counter RPCs; they are separate and require regression coverage.
- Align the booking lifecycle and slot vocabulary before implementing the live selector. Do not silently broaden database constraints or infer extra inventory placements from UI types.
- Require creative approval and payment verification as independent server-checked gates before campaign delivery.
- If no verified, approved, scheduled booking is eligible, render no commercial creative and preserve existing ordinary ads and page layout.

## Code added in this branch

`supabase/functions/_shared/event-token.ts` provides HMAC-SHA-256 signing and verification for short-lived event claims. The helper enforces a maximum five-minute lifetime, a minimum secret length, event type validation, expiry, and limited clock skew.

`supabase/functions/_shared/event-token_test.ts` covers valid verification, payload tampering, expiry, wrong signing secret, and excessive token lifetime.

Run the isolated helper tests with:

```sh
deno test .migration-backup/supabase/functions/_shared/event-token_test.ts
```

These tests have not been run in this environment. The helper is not yet wired into an Edge Function or browser client, and does not make the existing public event insert safe by itself.

## Explicitly not changed

- No live Supabase schema, policy, row, storage, or function changes.
- No Vercel project settings or production deployment changes.
- No ordinary marketplace ad components, placements, dimensions, rankings, or legacy counter RPCs.
- No inventory activation, booking acceptance, or commercial campaign publication.

## Commercial admin identity isolation follow-up (2026-12-07)

The implementation draft now keeps administrator UUIDs out of publicly readable commercial rows:
- No `verified_by`, `approved_by`, `creative_approved_by`, or `payment_verified_by` columns are added by the current implementation drafts.
- Administrator identity is written to `private.commercial_ad_admin_audit`, in a schema that is not exposed through the Supabase Data API and whose table privileges are revoked from `public`, `anon`, and `authenticated`.
- Private SECURITY DEFINER triggers derive the actor from `auth.uid()`, require an active admin profile (`is_active = true` and admin role/flag), and record inventory, creative, payment, booking, publication, revocation and price actions in the same transaction as the corresponding row update. The audit table also has RLS enabled with no client policies, in addition to private-schema isolation and revoked client grants.
- Admin UI, advertiser inventory query, serving Edge Function and event-ingestion Edge Function no longer select or depend on public actor-ID columns.
- The redundant public `inventory_key` field has also been removed; the unique partial page/slot index remains the database-level inventory guard.

Static repository checks confirm balanced SQL dollar-quote delimiters, one BEGIN/COMMIT pair in each implementation draft, three private audit triggers, and no remaining actor-column references in the affected source files. This is source-level validation only; it is not a PostgreSQL execution test.

Release remains blocked until the drafts are exercised in a non-production Supabase database, RLS and Storage policies are verified with anon/advertiser/admin roles, Deno/TypeScript CI is verifiably green, and event rate-limiting/fraud/aggregation gates are completed. No production schema or policy was changed.


## Follow-up hardening (2026-12-07)

- Updated the payment-proof ownership check in the submission SQL draft to use Supabase Storage's current `owner_id` text column rather than the deprecated `owner` column. A read-only schema query against the connected project confirmed `owner_id` is `text` and `owner` is `uuid` in this project; the draft now compares `owner_id = auth user UUID::text`.
- Enabled RLS on the private administrator audit table with no client-facing policies as defense in depth. The trigger now rejects disabled/inactive administrator profiles in addition to requiring an admin role/flag.
- Removed a duplicate React state update in the commercial admin manager.
- These are branch-only changes. The SQL draft remains unapplied and no production data, schema, policy, Storage bucket, Edge Function, or Vercel setting was changed.


## Follow-up hardening (2026-12-07, branch-only)

- The private audit trigger now writes independent audit rows for every inventory, campaign and booking transition in a compound UPDATE. Inventory verification and activation changes are explicitly audited, not only sale enable/disable.
- The inventory audit trigger now watches `sales_enabled`, `verified_at` and `is_active`.
- The booking approval trigger rejects confirmation when the prior pending hold is missing or has expired, even if the UPDATE attempts to clear the hold timestamp.
- Payment-proof reads by administrators now require an active admin profile, matching the active-admin checks used for audit actions.
- These changes remain SQL drafts on the research branch. They have not been executed against production or a test database; PostgreSQL behavior, concurrent booking approval and RLS/Storage integration still require non-production validation.
