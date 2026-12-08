# Paid sponsored campaign system — implementation design

Status: the initial additive delivery-security migration is drafted on the feature branch; it has not been applied to production.
Last reviewed: 2026-12-08.

## Business rules (fixed decisions)

- Commercial sale mode: both exclusive and non-exclusive inventory.
- No sector exclusivity.
- Manual payment confirmation only.
- Fixed-price reservation by existing placement and duration.
- CPM is deferred until event collection is trustworthy; impression/click totals are analytics only and must never drive invoices yet.
- Commercial sponsored campaigns remain separate from ordinary user listings/ads and AdSense.
- Reuse current visible wrappers and their exact placements. No new visible ad slots, no extra image clutter, and no changes to ordinary listing card layout.

## Canonical data model

Use the existing campaign domain as the commercial source of truth:
- `ad_campaigns`: advertiser, campaign title/description, destination, creative, date range, payment state, moderation state, fixed total and audit metadata.
- `ad_bookings`: reserved inventory and dates; link to a stable inventory record; preserve current legacy columns while callers are migrated.
- `banner_slots`: inventory definitions corresponding only to placements already rendered by Mobile Morocco. Extend this table additively rather than importing ZenAd's schema.
- `ad_events`: non-billable delivery/click telemetry.
- `ads`: leave as the existing legacy/simple-ad path; do not silently reinterpret it as the paid booking ledger.
- `adsense_units`: remain independent and unchanged.

Proposed additive fields (final SQL must be checked against the live schema before creating):
- `banner_slots`: stable `placement_key`, `sales_enabled`, `is_exclusive`, `capacity`, `price_per_day`, `currency`, optional min/max duration. The key must map to an existing wrapper placement, not a newly invented visual slot.
- `ad_campaigns`: fixed `total_price`, `currency`, `approved_by`, `approved_at`, `payment_verified_by`, `payment_verified_at`, `rejection_reason`, `submitted_at`.
- `ad_bookings`: `banner_slot_id`, `price_snapshot`, `currency`, `hold_expires_at`, and an exclusivity/capacity snapshot so later inventory price changes do not rewrite an existing reservation.
- Separate append-only `ad_campaign_audit` and `ad_campaign_creatives` tables for moderator/payment actions and creative revisions. Store payment proof references privately; never include them in public serving responses.
- `ad_events`: unique idempotency token and validation metadata; keep the existing rate-limit trigger and add booking/campaign eligibility validation.

## Initial implementation on the feature branch

The first additive migration, `supabase/migrations/20261208140000_secure_paid_campaign_delivery.sql`, now:
- expands the legacy slot constraint to the four slot types already supported by `BannerSlot`;
- creates a unique `banner_slots(page, slot)` inventory key;
- adds an idempotency key to `ad_events`;
- removes public raw SELECT policies on `ad_campaigns` and `ad_bookings`, and removes direct public INSERT on `ad_events`;
- exposes narrow server-side RPCs that return only safe creative fields and validate payment, approval, booking, enabled inventory and Morocco-local booking dates before recording non-billable events.

The frontend helper uses the RPCs and randomly rotates among eligible campaigns in a non-exclusive placement. This is a foundation only: no live inventory rows exist, the existing `AdBanner` / `SidebarAd` / `FooterAd` wrappers still use their existing ordinary-ad path, and no advertiser/admin campaign UI is connected yet.

The existing ad-event trigger currently limits events to 40 per minute per campaign. Treat all resulting analytics as approximate and non-billable; this rate limit must be reviewed before promising complete traffic reports.

## Required server-side workflows

1. Advertiser creates a draft campaign and selects only an enabled existing placement.
2. Server calculates the fixed total from the inventory price and exact booked days; the client may display an estimate but cannot choose the amount.
3. Server reserves inventory transactionally. Use a per-placement transaction lock and verify overlapping active/held bookings:
   - exclusive placement: no overlapping booking;
   - non-exclusive placement: overlapping bookings cannot exceed configured capacity.
   Expired unpaid holds stop blocking inventory.
4. Advertiser submits the creative and manual payment evidence. Campaign remains non-serving.
5. Admin reviews creative and separately confirms the received payment. Each action writes an immutable audit record with actor and timestamp.
6. Serving endpoint returns only safe creative fields, and only if all conditions hold: approved campaign, verified manual payment, enabled inventory, active booking, date window valid, and no pause/rejection/expiry.
7. Event endpoint validates the campaign/booking/placement/date relationship, rate-limits, and de-duplicates. These events remain non-billable.
8. Admin can pause/end a campaign; advertiser can view booking/payment state and non-billable reporting.

## Security boundaries

- Public clients must not be allowed to set payment state, approval state, total price, counters, or admin audit fields.
- Public campaign serving must use a narrow RPC/view returning only title, destination, creative URLs, and placement metadata; do not expose advertiser-private fields or payment proof URLs.
- Public clients must not read raw booking rows or insert arbitrary `ad_events` rows directly.
- Admin authorization must be checked inside database functions/RLS, not only in React.
- Manual payment confirmation and campaign approval are separate privileged actions.
- Never use ZenAd's destructive setup SQL. No `DROP TABLE`, `TRUNCATE`, reset, or reseed of existing Mobile Morocco tables.
- Keep current ordinary-ad and AdSense fallbacks unchanged until the new commercial path passes acceptance tests.

## Existing UI mapping to verify

Current wrappers in the live app:
- `AdBanner`
- `SidebarAd`
- `FooterAd`

The inventory `placement_key` values must map to those current wrapper placement values. The older `BannerSlot` page/slot component is not currently wired into the app's routed pages and its `top/bottom` slot constraint does not match all existing wrapper placement names. Do not use it as the new canonical UI without an explicit mapping and call-site audit.

## Acceptance tests before merge or production rollout

- Advertiser A cannot read or edit advertiser B's campaign or proof.
- Advertiser cannot mark payment verified or approve a campaign through direct REST calls.
- Public serving returns nothing for unpaid, pending, rejected, paused, disabled, future, expired, or unbooked campaigns.
- Public serving never returns payment proof, internal notes, or private advertiser data.
- Exclusive placement rejects concurrent overlapping reservations even under parallel requests.
- Non-exclusive placement respects configured capacity under parallel requests.
- Expired payment holds release inventory.
- Admin approval and payment verification create separate immutable audit records.
- Creative replacement preserves previous creative versions and audit history.
- Duplicate event token is rejected; event writes for unrelated/unpaid bookings are rejected.
- Ordinary listings/ads and AdSense continue to render in their current positions and styles when no paid campaign is eligible.
- No CPM invoices are generated from client events.
