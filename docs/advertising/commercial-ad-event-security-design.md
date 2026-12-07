# Mobile Morocco — Commercial Ad Event Security Design

Date: 2026-12-07
Status: design proposal only — no database or application changes applied.

## 1. Scope and non-goals

This design hardens measurement for paid commercial campaigns using the existing `ad_campaigns`, `ad_bookings`, `banner_slots`, and `ad_events` domain.

It does not:
- Change the ordinary marketplace `ads` flow or its counter RPCs.
- Add ad positions, wrappers, reserved blank space, or alter current sponsored component dimensions.
- Treat client counters, client timestamps, client IP addresses, or advertiser-submitted totals as billable evidence.
- Enable CPM billing until event integrity and operational monitoring have passed review.

Commercial delivery remains independent from ordinary marketplace ads. If the commercial endpoint fails, the UI renders no commercial creative and the rest of the page and ordinary ads continue unchanged.

## 2. Trust boundary

The browser is an untrusted event source. It may report that an impression or click occurred, but it must not decide:
- Which campaign or booking is eligible.
- Whether payment is verified.
- Whether creative and booking approvals are complete.
- Whether the campaign is currently scheduled and active.
- Whether an event is unique or billable.
- The impression/click totals or CPM amount.

All eligibility and event acceptance decisions belong in a trusted server-side endpoint (recommended: Supabase Edge Functions) using server-held credentials. The service-role key must never be shipped to the browser.

## 3. Delivery contract

A server-side serving endpoint accepts a requested page and existing inventory slot key. It returns either `null` or a minimal payload:
- approved raster creative URL;
- destination URL;
- safe alt text;
- public campaign/booking identifiers only if strictly required by the client;
- short-lived signed event token.

The endpoint must select only records satisfying all of these conditions at request time:
1. Slot exists, is active, sales-enabled, and verified by an administrator.
2. Booking belongs to the slot and covers the current server time.
3. Booking has final approval and has not been cancelled or expired.
4. Campaign has approved creative and final approval.
5. Payment status is independently verified, with verification actor and timestamp.
6. Campaign is scheduled/active and current time is within the approved schedule.
7. Campaign has not been paused or completed and has not reached its applicable delivery cap.

Do not expose booking metadata, payment proof, advertiser private fields, internal review notes, or admin audit data in the public response.

The existing frontend sponsored component should consume this response through an isolated adapter. Preserve its current dimensions, responsive breakpoints, spacing, label and layout. When no eligible campaign exists, return `null` and render nothing.

## 4. Signed event token

For each eligible creative response, the server issues a short-lived signed token containing:
- campaign ID and booking ID;
- inventory/slot identifier;
- allowed event types;
- issued-at and expiry timestamps;
- cryptographically random nonce;
- optional pseudonymous session binding.

The signing secret remains in Edge Function secrets. The browser cannot mint or alter valid tokens. Tokens should have a short lifetime (initial proposal: 5 minutes; confirm operationally before implementation).

A token is not proof that an impression occurred. For impressions, the client should submit only after the existing creative is actually visible (e.g. IntersectionObserver with a conservative visibility threshold and dwell interval). The server validates the token and records the event once. For clicks, use a controlled click endpoint that records a valid click event before returning/redirecting to the approved destination URL.

## 5. Event ingestion contract

The browser sends:
- signed token;
- event type (`impression` or `click`);
- no advertiser-supplied counters or payment values.

The trusted endpoint:
1. Validates token signature, expiry, event type and nonce.
2. Re-reads current campaign, booking and slot eligibility from the database; a token issued before a pause, cancellation, payment reversal or schedule end must not remain valid.
3. Applies rate and replay controls.
4. Inserts the event with a server-generated unique event key and server timestamp.
5. Marks the event as validated only after all checks pass.
6. Updates aggregate counters only from accepted, deduplicated events, preferably asynchronously or transactionally.
7. Returns a generic accepted/rejected result without leaking internal campaign or fraud signals.

Use a unique database constraint on the event idempotency key. Concurrent duplicate requests must result in one accepted event, not two increments. A failed aggregate update must be recoverable from the immutable event ledger.

## 6. Abuse controls and privacy

- Enforce per-token, per-session and per-campaign rate limits.
- Use a cryptographically random nonce and single-use event semantics.
- Treat user-agent and referrer as risk signals only; never trust them as proof.
- Do not accept client-supplied IP addresses. If network metadata is available at the trusted edge, minimize retention and restrict access.
- Store a keyed hash/pseudonymous session identifier rather than raw account or device identifiers where possible.
- Apply a documented retention period and access restrictions to event-level metadata.
- Add anomaly flags for unusual click/impression ratios, repeated nonce use, bursts, and suspicious automation. Flagging must not silently delete valid events.
- Keep raw event ledger and aggregate reporting separate; admin corrections require an audit record.

## 7. Database and RLS requirements

- Remove direct public INSERT on `ad_events` only in the same release that provides and verifies the trusted ingestion endpoint.
- Public clients must not be able to set `validated`, `source`, `risk_class`, event keys, timestamps, or aggregate totals.
- Public campaign serving must use a narrow server-side projection or function; do not expose full `ad_campaigns` or `ad_bookings` rows.
- Tighten campaign public-read eligibility to require verified payment and approved creative/schedule, after confirming no current frontend relies on broad row reads.
- Restrict booking rows to advertiser/admin; public rendering does not need booking metadata.
- Keep the legacy `increment_ad_click(uuid)` and `increment_ad_impression(uuid)` permissions unchanged in this commercial-event migration. They serve the ordinary `ads` service and must be handled in a separate, fully traced security change.
- No direct production grants, policies, or table changes should be made from this design document.

## 8. Rollout sequence

1. Build and test Edge Function contracts without changing public RLS.
2. Add additive event metadata and unique idempotency constraint through a reviewed migration.
3. Run tests for valid token, expired token, invalid signature, wrong campaign/booking, unpaid campaign, paused campaign, schedule boundary, duplicate nonce, concurrent duplicate, and rate limit.
4. Add the isolated frontend adapter to only the existing sponsored components identified by the inventory audit.
5. Verify failure behavior: endpoint timeout, database outage, missing creative and no eligible campaign all render no commercial element and do not affect ordinary ads or page layout.
6. In the same controlled release, switch event writes to the trusted endpoint and remove public `ad_events` INSERT.
7. Reconcile aggregate totals against accepted events and monitor before considering CPM billing.
8. Enable CPM only after an explicit acceptance review; fixed-price campaigns may be introduced first.

## 9. Acceptance criteria

- A browser cannot fabricate a billable event by posting arbitrary campaign/booking IDs.
- An unpaid, unapproved, paused, expired or out-of-slot campaign cannot serve or record an accepted event.
- Replaying the same event token/nonce does not increment totals more than once.
- Concurrent duplicates are idempotent.
- Ordinary `ads` records, counter RPC behavior, ranking and ad placements remain unchanged.
- No new ad position or blank layout area appears.
- Commercial delivery errors fail open without breaking marketplace content.
- Every admin payment, approval, pause, resume and correction action is auditable.

## 10. Explicit implementation blockers

Before writing the migration or Edge Function:
- Confirm the exact live `ad_events` constraints and indexes, including whether event IDs or event keys already exist.
- Confirm all production call sites for `ad_events` reads/inserts and all public campaign/booking reads.
- Reconcile the applied advertiser-hardening migration file/version bookkeeping.
- Confirm which exact existing sponsored components map to sellable inventory; screenshots alone do not establish dimensions or inventory capacity.
- Review Edge Function deployment, secret management, logs, rate limiting and rollback approach.

No DDL, RLS policy, storage policy, RPC, Edge Function, frontend code, or production setting has been changed as part of this design.
