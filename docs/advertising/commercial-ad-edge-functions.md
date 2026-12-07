# Commercial advertising Edge Function implementation

Status: source-only implementation on the isolated branch. Not deployed to Supabase and not connected to the live frontend.

## Endpoints

### `commercial-ad-serve`

- Accepts POST JSON `{ page, slot, device }`; `slot` is `top|bottom` and `device` is `mobile|desktop`.
- Reads only administrator-verified, active, sales-enabled inventory.
- Requires an approved booking, active campaign, verified payment, approved creative, matching campaign/booking/slot, valid schedule and fixed pricing.
- Fails closed when multiple eligible bookings overlap because transactional capacity/rotation is not implemented yet.
- Returns only the selected image URL, destination, alt text and separate short-lived impression/click tokens.
- Returns no commercial creative when disabled, unconfigured, unavailable, or ineligible.

### `commercial-ad-events`

- Accepts only a signed token; campaign and booking identifiers are not accepted from the request body.
- Verifies signature, event type, expiry and claim shape.
- Re-reads slot, booking and campaign eligibility before inserting.
- Derives a SHA-256 event key from the signed token and uses the unique database key with duplicate-ignore semantics.
- Does not accept client IP, user-agent, counters, timestamps or payment values.

## Required secrets / activation

Serving is gated by `COMMERCIAL_ADS_ENABLED=true`. Event ingestion additionally requires `COMMERCIAL_AD_EVENTS_ENABLED=true`; this second gate is absent/false by default and must remain off until distributed rate limiting, abuse/fraud controls, idempotency tests, and operational monitoring are implemented and verified. The serving gate must remain off until the additive schema migration, RLS review, admin workflow and frontend adapter are ready.

Required Edge Function secrets:
- `COMMERCIAL_AD_HMAC_SECRET`: random secret of at least 32 bytes.
- `SUPABASE_URL`.
- `SUPABASE_SERVICE_ROLE_KEY` (or the hosted `SUPABASE_SECRET_KEYS` default key).
- Optional `COMMERCIAL_AD_ALLOWED_ORIGINS`: comma-separated exact origins.

Do not commit secrets. Do not enable the feature flag or deploy these functions before the database migration is applied and verified.

## Deliberate release limitations

- The endpoints currently serve **fixed-price campaigns only**. CPM is explicitly excluded.
- Event ingestion is separately disabled by default. A distributed per-session/IP rate limiter is not implemented; do not enable `COMMERCIAL_AD_EVENTS_ENABLED` until it is.
- The endpoints do not update legacy aggregate counters. A transactional aggregation mechanism and reconciliation job are required before reporting event totals as billable.
- A token is idempotent for its exact payload through the unique event key; multiple fresh tokens can still be minted by repeated serve requests. Rate limiting, fraud scoring and transactional capacity reservation/rotation remain mandatory before any event ingestion or CPM activation.
- The existing \`BannerSlot\` placement has an opt-in adapter controlled by \`VITE_COMMERCIAL_AD_EDGE_ENABLED=true\`. The flag is not set in Vercel, so the existing legacy path remains the default. When enabled after backend rollout, it uses the trusted serving endpoint, records impressions only after 50% visibility for one second, and returns no commercial placeholder when no eligible campaign exists; the existing AdSense fallback remains.
- No existing public event INSERT policy has been removed. That change must happen in the same release after the client has switched and regression tests pass.
- The current SQL draft adds columns these endpoints require (`sales_enabled`, `verified_at`, approval/payment timestamps, `pricing_model`, `event_key`, `validated_at`, `event_source`, `risk_class`). Until the migration is reviewed and applied, the feature flag must remain off.

## Verification commands

```sh
deno check .migration-backup/supabase/functions/commercial-ad-serve/index.ts
deno check .migration-backup/supabase/functions/commercial-ad-events/index.ts
deno test .migration-backup/supabase/functions/_shared/
```

The GitHub Actions workflow is intended to run these checks. Its previous attempt failed before allocating a runner (no steps/logs), so Deno checks remain unverified. A successful Vercel preview build does not validate Deno Edge Function code.
