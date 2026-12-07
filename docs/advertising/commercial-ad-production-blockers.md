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
