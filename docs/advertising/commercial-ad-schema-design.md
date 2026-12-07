# Mobile Morocco — Commercial Advertising Schema Design

Date: 2026-12-07
Status: historical design reference; NOT applied to Supabase and NOT deployed. The narrower implementation draft on the working branch is authoritative for the current phase.

## 1. Design decision

Reuse and extend the existing ad domain instead of creating a second campaign/booking subsystem. Keep the ordinary marketplace `ads` table and its advertiser flow separate from commercial banner campaigns.

Existing commercial foundations found in the live Supabase project:
- `banner_slots`: page + top/bottom slot + desktop/mobile size arrays + active flag.
- `ad_campaigns`: advertiser, creative URLs, target URL, top/bottom slot, dates, status, impression/click totals, payment method/proof/status.
- `ad_bookings`: campaign, page, top/bottom slot, date range and booking status.
- `ad_events`: campaign/booking, impression/click type, page/slot, user agent, IP and timestamp.
- `adsense_units`: external ad unit configuration.
All six tables have RLS enabled. The inspected tables currently report zero rows.

## 2. Why a second campaigns table is not recommended

The current schema already models campaigns, bookings, slots, and events. Adding another parallel set (for example `commercial_ad_campaigns`, `commercial_ad_bookings`) would create two sources of truth and make admin reporting, authorization, and future migration harder.

Recommended direction:
- Keep `ads` for the existing ordinary advertiser/listing-ad flow.
- Evolve `ad_campaigns` and `ad_bookings` as the commercial sales workflow.
- Evolve `banner_slots` into the inventory catalogue, retaining backward compatibility with existing top/bottom fields until frontend migration is complete.
- Add only missing dedicated entities: creative versioning, private payment proof records, and immutable admin audit history.
- Do not merge the ordinary `ads` model into the commercial campaign flow.

## 3. Proposed additive schema changes (not executed)

### A. `banner_slots` — inventory catalogue
Add:
- `display_name text`
- `format text` constrained to `image_large` / `horizontal_strip` (initially).
- `device_support text[]` constrained by application validation to mobile/desktop.
- `capacity integer not null default 1 check (capacity > 0)`.
- `sales_enabled boolean not null default false`.
- `verified_at timestamptz`; administrator identity is kept in the private audit ledger, not on this publicly readable row.
- `sort_order integer not null default 0`.
- `notes text`.
Retain the existing `page`, `slot`, `desktop_sizes`, `mobile_sizes`, and `is_active` during compatibility period. Candidate inventory rows are not sellable until verified and explicitly enabled by an admin.

### B. `ad_campaigns` — commercial campaign lifecycle
Add:
- `pricing_model text` constrained to `fixed` / `cpm`.
- `currency text not null default 'MAD'`.
- `fixed_total numeric(12,2)` and/or `cpm_rate numeric(12,2)`.
- `budget_total numeric(12,2)`.
- `impression_goal bigint`.
- `creative_status text` constrained to `pending` / `changes_requested` / `approved` / `rejected`.
- `booking_status text` constrained to the booking review/hold states.
- `payment_due_at timestamptz`.
- `payment_verified_at timestamptz`.
- `approved_at timestamptz`; administrator identity is kept in the private audit ledger.
- `scheduled_at timestamptz`, `completed_at timestamptz`.
- `paused_at timestamptz`, `pause_reason text`.
Do not overload the existing `status` or `payment_status` values without a compatibility migration and a frontend state transition review. Existing checks currently allow legacy values and must be expanded safely.

### C. `ad_bookings` — atomic inventory reservation
Add:
- `inventory_id uuid references banner_slots(id)`.
- `hold_expires_at timestamptz`.
- `reserved_capacity integer not null default 1 check (reserved_capacity > 0)`.
- `approved_at timestamptz`; administrator identity is kept in the private audit ledger.
- `cancelled_at timestamptz`, `cancel_reason text`.
Keep current `page` and `slot` fields temporarily for old clients, then deprecate only after frontend use is removed.

Prevent overlapping capacity reservations transactionally. A simple unique key on page/date is not sufficient if inventory supports multiple concurrent rotations. Implement a database reservation RPC that locks the inventory row, checks the overlapping active/held booking capacity for the requested date interval, and inserts the hold in one transaction. Expired holds must be excluded. Do not rely on a frontend availability check alone.

### D. New `ad_creatives` table
Version creative assets without overwriting approved material:
- id, campaign_id FK, version, storage_path, mime_type, file_size_bytes, width, height, destination_url, review_status, review_notes, submitted_at, reviewed_at, reviewed_by, created_at.
- unique (campaign_id, version).
- Advertiser can submit a new version only for own campaign; cannot approve it.
- Serving reads only the latest approved creative version.
- Allow only raster formats initially (JPG/PNG/WebP); no HTML/JS creative payloads.

### E. New `ad_payment_proofs` table
Private receipt metadata:
- id, campaign_id FK, uploaded_by, storage_path, original_filename, mime_type, file_size_bytes, declared_amount, currency, review_status, uploaded_at, reviewed_at, reviewed_by, rejection_reason.
- Use a private Storage bucket, not a public bucket.
- Advertiser may upload and read only own receipt; admin may review.
- Never mark payment verified merely because a file was uploaded. Admin must independently verify transfer and amount.
- Do not expose public URLs for receipts.

### F. Private commercial admin audit ledger
Append-only audit history is stored in `private.commercial_ad_admin_audit`:
- id, actor_id, action, entity_type, entity_id, created_at.
- The `private` schema is not exposed through the Supabase Data API; table privileges are revoked from public/anon/authenticated.
- A SECURITY DEFINER trigger derives the actor from `auth.uid()`, verifies the admin profile, and records changes in the same transaction as the approval/inventory update.
- Public campaign, booking and inventory rows contain approval timestamps/state only, never administrator UUIDs.

### G. `ad_events` — measurement hardening
Keep event table but add:
- `event_key text` unique for idempotency.
- `validated boolean not null default false`.
- `source text` (server/client classification).
- `session_hash text` (pseudonymous, short retention).
- `referrer_host text`.
- optional bot/risk classification.
Do not accept advertiser-supplied event totals or trust client-supplied IP/user-agent as proof of billable impressions. Event ingestion must be server-controlled, deduplicated, rate-limited and restricted to active, paid, scheduled campaigns.

## 4. Security findings requiring remediation before CPM

Live catalog inspection found:
1. `public.increment_ad_click(uuid)` and `public.increment_ad_impression(uuid)` are SECURITY DEFINER functions. Their current ACL explicitly includes EXECUTE for `anon` and `authenticated`. They update counters for any matching active `ads` row without request-level validation or deduplication. This means arbitrary active-ad counter inflation is possible through the callable function path.
2. `ad_events_track` allows public INSERT when event_type is either impression or click; it does not validate campaign approval/payment/schedule, slot, event uniqueness, or request authenticity.
3. `ad_campaigns_public_read` permits reads for status approved/active without also requiring `payment_status = 'verified'`. Any serving query must independently require verified payment until this policy is corrected.
4. `ad_bookings_public_read` exposes bookings for approved/active campaigns. Public clients should not need booking metadata to render a creative; prefer a narrow server-side serving view/function returning only approved public creative fields.
5. `banner_slots_public_read` and `adsense_units_public_read` expose active configuration. Confirm whether public slot catalogue fields are intended for advertisers; otherwise expose only a safe catalogue projection.
6. The database migration history includes `20261207000014_harden_advertiser_campaign_permissions`, but a matching migration file was not found in the current `main` tree paths checked. Reconcile migration history and repository files before adding another production migration.

Required actions before CPM:
- Revoke direct EXECUTE from `anon` and `authenticated` on legacy SECURITY DEFINER counter functions, unless a safe, validated public API replacement is in place. Keep service-role access only.
- Remove unrestricted public event inserts; route events through a server-controlled Edge Function/RPC with strict validation.
- Make paid/approved/scheduled eligibility a single trusted server-side condition.
- Prevent advertisers from changing status, payment status, totals, booking approvals, verification actors/timestamps or creative approval.
- Test RLS with anon, advertiser A, advertiser B, and admin identities.
- Add event uniqueness and abuse controls before enabling CPM.

## 5. Booking and payment state machine

Recommended transitions:
- draft -> submitted
- submitted -> under_review
- under_review -> changes_requested OR initially_approved OR rejected
- initially_approved -> awaiting_payment (creates expiring hold)
- awaiting_payment -> payment_proof_submitted
- payment_proof_submitted -> payment_verification
- payment_verification -> payment_rejected OR final_approved
- final_approved -> scheduled -> active -> completed
- active -> paused -> active OR completed
- awaiting_payment -> expired when hold expires

Two independent checks are mandatory:
1. Creative and booking approval.
2. Manual payment verification and final publication approval.

A temporary hold should expire automatically after a configurable period (initially 24 hours, admin-configurable). Expiration releases inventory. No online payment integration in phase one.

## 6. Serving contract — preserve existing design

- Map only the screenshot-confirmed large sponsored creative and horizontal sponsored strip to inventory keys after exact component mapping.
- Do not add new DOM positions or wrappers.
- Preserve current visual dimensions, aspect ratios, border radius, margins, sponsored label and mobile/desktop breakpoints.
- If there is no eligible campaign, return null and render nothing; no empty reserved block.
- Serving endpoint returns only a minimal safe payload (creative URL, destination URL, alt text, campaign/slot token).
- Fail open: a serving API timeout/error must not interrupt marketplace content or listing ads.
- Commercial campaigns must not change listing ranking, listing status, or ordinary ad behavior.

## 7. Implementation gates

Gate 1 — finish schema and policy reconciliation; locate and restore the missing applied migration file in repository history.
Gate 2 — prepare additive migration and test it on a Supabase development branch, not production.
Gate 3 — implement admin/advertiser workflow with fixed-price campaigns first.
Gate 4 — integrate the existing sponsored components via an isolated serving adapter.
Gate 5 — run RLS, concurrent-booking, payment-state, rendering and regression tests.
Gate 6 — enable CPM only after server-side event integrity and fraud controls pass.

No DDL has been executed and no production database objects or frontend code have been changed in this design phase.


## Follow-up live security check (2026-12-07)

A fresh Supabase Security Advisor query still reports these public-schema SECURITY DEFINER functions callable by `anon` and/or `authenticated`:
- `increment_ad_click(uuid)`
- `increment_ad_impression(uuid)`
- `increment_item_counter(uuid, text)`
- `increment_listing_view(uuid)`
- `increment_service_counter(uuid, text)`
- `increment_shop_counter(uuid, text)`
- `increment_store_counter(uuid, text)`
- `owns_store(uuid)`
- `is_admin()` (authenticated role)

This is broader than the two ad counters. Do not revoke grants indiscriminately: some functions may be used by live marketplace pages, stores, services, or admin UI. A function-by-function call-site and policy review is required before changing production grants.

Frontend source review:
- `AdPlaceholder.tsx` uses `useAds().recordView/recordClick`, not direct Supabase RPC calls.
- `ads-context.tsx` implements these counters as local React state over mock campaigns, not durable database events.
- `AdsManager.tsx` reads advertiser-owned rows from `public.ads` and shows impression/click columns; it does not establish a safe server-side event path.

Therefore, the current source reviewed does not demonstrate a dependency on the two RPC functions for the visible legacy sponsored component, but it also does not prove no other production route uses them. No execute privileges were revoked in this pass.

## No paid development branch

The owner asked to proceed without creating a paid Supabase development branch. Continue with read-only inspection, repository-side design and tests that do not touch production data. Do not apply unverified DDL, storage policies, grants, or booking functions directly to production merely to avoid branch cost. Production changes require a reviewed migration and a safe rollback plan.
