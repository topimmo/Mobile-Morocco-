# Production frontend and sponsored-slot verification

Date: 2026-12-07
Repository: `topimmo/Mobile-Morocco-`
Vercel project: `mobile-mohamed`
Scope: source/deployment inspection only. No application code, Vercel settings, Supabase objects, or production deployment changed.

## Vercel deployment facts

- The Vercel project reports framework `vite` and is connected to `topimmo/Mobile-Morocco-`.
- Latest inspected production deployment: `dpl_D7cDd71DNg5SEU9MV5Ewx8qBLiF7`, READY, branch `main`, commit `4f5784642793c5b0ed554135e2bfb0dfee518933`.
- Latest deployment record at the time of inspection: `dpl_5ckjvYwqSwXhrETLXnMekf67uREp`, READY but `target: null`, branch `research/commercial-ad-inventory`, commit `3480366e8d39ff08ff527f83d9b80960d8840016`. This is a preview, not production.
- The project metadata returned by the available read endpoint does not include `rootDirectory`, `buildCommand`, or `outputDirectory`. The deployment file-tree endpoint returned 404 (no file tree available for this Git deployment). Therefore the exact Vercel root-directory setting remains unverified and must not be guessed.

## Repository structure and likely frontend root

- The repository root `package.json` is a pnpm workspace. Its build runs library typechecks and recursive builds for configured workspace packages.
- `pnpm-workspace.yaml` includes `artifacts/*`, `lib/*`, `lib/integrations/*`, and `scripts`; it does not include `.migration-backup`.
- The Vite React app package is `.migration-backup/package.json`, with `vite`, React 18, and a conventional `vite build` script.
- `.migration-backup/vite.config.ts`, `.migration-backup/index.html`, and `.migration-backup/vercel.json` are present. Its Vercel config specifies `npm run build` and output directory `dist`.
- Other workspace applications include `artifacts/mockup-sandbox` and `artifacts/api-server`; the mockup sandbox has its own Vite config and requires `PORT` and `BASE_PATH`.
- Since Vercel reports the project framework as Vite and the known full marketplace frontend is under `.migration-backup`, that directory is the strongest source candidate. However, only the Vercel project's explicit root-directory/build settings or a successful reproducible deployment build can confirm it. Do not edit production-facing frontend files until this is confirmed.

## Additional build-boundary finding

The root workspace build does not include `.migration-backup`:
- Root `pnpm-workspace.yaml` lists only `artifacts/*`, `lib/*`, `lib/integrations/*`, and `scripts`.
- Root `package.json` build runs root library typechecks and recursive workspace package builds.
- Therefore, if Vercel were building from repository root with only the root package scripts, that command would not build the marketplace app under `.migration-backup`.
- The full marketplace app has its own package scripts (`tsc && vite build`) and its own `.migration-backup/vercel.json` specifying `npm run build` and `dist`. This makes `.migration-backup` the likely Vercel root directory, but the Vercel read response still does not expose the configured value.
- Do not change Vercel settings based on inference. A wrong root-directory change can replace the deployed application with an unrelated workspace package or break the production build.

## Existing sponsored component path

The marketplace app's `App.tsx` wraps the application in `AdsProvider`. The existing page components use these ad wrappers:

| Page | Existing placements in source |
|---|---|
| Home | `AdBanner(homepage)`, `SidebarAd`, `FooterAd` |
| Category | `AdBanner(category)`, `SidebarAd`, `FooterAd` |
| Product detail | `AdBanner(product)`, `SidebarAd` |
| Search results | `AdBanner(search)`, `SidebarAd`, `FooterAd` |

These are existing source placements only. They are not authorization to add inventory, assume all placements are visible on production, or sell each one.

## Important current implementation behavior

- `AdBanner`, `SidebarAd`, and `FooterAd` all delegate to `AdPlaceholder`.
- `AdPlaceholder` gets campaigns from `useAds()`, records a view on component render, records clicks in the browser, and renders image or video creative.
- `AdsProvider` initializes from hard-coded `mockAds` in local React state. The sample records include `example.com` destinations and old sample dates.
- `getApprovedAdsByPlacement` filters only placement, approved status, and enabled flag; it does not enforce start/end dates.
- Impression and click increments in this provider are local state changes, not durable or billable server events.
- Consequently, this provider must not become the commercial campaign source or CPM evidence. A separate database-backed serving adapter is required.

## Implementation gate

Before touching the existing frontend, obtain explicit read-only confirmation of the Vercel project's `rootDirectory`, install command, build command, and output directory. Then run the build/typecheck against that exact application root on the research branch. Keep existing ad wrappers and CSS/layout unchanged; add no new slots. Commercial serving must return no element when no eligible paid/approved campaign exists, and failure must leave ordinary listings and the rest of the page operational.

## Change status

This document is a verification record only. It does not change the app, database, Vercel settings, or production deployment.


## Owner-confirmed Vercel build settings (2026-12-07)

The project owner supplied screenshots from Vercel Project Settings → Build and Deployment. The screenshots visibly confirm:

- Framework Preset: Vite.
- Root Directory: `.migration-backup`.
- Build Command override: disabled; the field displays Vercel's default placeholder (`npm run build` or `vite build`).
- Output Directory override: disabled; default `dist`.
- Install Command override: enabled; the visible value begins `npm install --legacy-peer-d...` (the screenshot truncates the remainder, so the full command is not transcribed here).

The GitHub/Vercel integration also posted a READY preview for this branch with rootDirectory `.migration-backup` in its deployment metadata. This corroborates that the preview was built from the intended app root. The screenshot does not show the complete install command, so do not claim its full exact value. No Vercel settings were changed.


## Follow-up verification after owner approval (2026-12-07)

### Vercel preview check
- The current PR head `e9c63db8675f5b15d8db9688fb949f955d58dee9` reports a successful Vercel commit status.
- This is a preview check only; it is not a production deployment and does not authorize promotion.

### Live Supabase schema and policy observations
Read-only queries against project `xijqpcpsalqgnwbqvpho` confirmed:
- `ad_campaigns` has legacy status/payment status, creative URLs, dates and counters, but not the proposed pricing, separate approval, payment verification actor/timestamp or lifecycle columns.
- `ad_bookings` has campaign, page, slot, date range and status, but no inventory FK, capacity reservation or hold expiry.
- `banner_slots` has page, slot, desktop/mobile sizes and active flag, but no stable inventory key or explicit sales enablement/verification fields.
- `ad_events` has campaign/booking, event type, page/slot, user agent, IP and timestamp, but no idempotency key or validation/source fields.

Current policy observations:
- `ad_events_track` permits public INSERT for impression/click event types without validating payment, schedule, booking eligibility or event uniqueness.
- `ad_campaigns_public_read` checks approved/active status but not verified payment.
- `ad_bookings_public_read` exposes booking rows for approved/active campaigns.
- `increment_ad_click(uuid)` and `increment_ad_impression(uuid)` are SECURITY DEFINER and grant EXECUTE to `anon` and `authenticated`. Do not revoke them blindly: trace every frontend/RPC call site and provide a compatible trusted replacement so ordinary ad counters are not broken.

### Migration-history reconciliation blocker
- Supabase history contains version `20261207000014`, name `harden_advertiser_campaign_permissions`.
- The corresponding SQL is present on branch `security/advertiser-account-hardening` as `20261207090000_harden_advertiser_permissions.sql`, but not on `main` at that path.
- Reconcile the applied SQL and branch history before generating or applying another migration. Do not rename or replay by assumption.

All Supabase inspection here was read-only. No SQL, policy, table, row, storage, Vercel setting or production deployment was changed.


## Further call-site and migration verification (2026-12-07)

### Existing counter RPC call sites
A default-branch code search and full-file inspection found the production service `.migration-backup/src/services/adService.ts` calls:
- `supabase.rpc('increment_ad_impression', { p_ad_id: id })`
- `supabase.rpc('increment_ad_click', { p_ad_id: id })`

These are used by the legacy `ads` table service, so removing anon/authenticated EXECUTE without a replacement would break legacy advertisement statistics. The separate commercial path in `.migration-backup/src/lib/supabase/ads.ts` inserts impression/click rows directly into `ad_events`; it does not call these counter RPCs.

### Applied advertiser-hardening migration cross-check
A read-only comparison of live policies on `ads`, `ad_campaigns`, and `ad_bookings` against the SQL file on `security/advertiser-account-hardening` confirms the key owner policies created by that SQL are present in production (owner SELECT/insert-pending/delete-pending for `ads`; owner SELECT/insert-draft/delete-draft for `ad_campaigns`; owner SELECT for `ad_bookings`). This provides strong functional evidence that the hardening SQL has been applied, despite the migration-history version/name timestamp mismatch. The mismatch remains a repository migration bookkeeping issue; do not replay the SQL.

### Remaining confirmed gaps
- `ad_campaigns_public_read` still permits public SELECT for `approved` or `active` without checking payment verification.
- `ad_bookings_public_read` exposes bookings when their campaign is approved/active.
- `ad_events_track` still accepts public impression/click INSERTs without idempotency or trusted eligibility checks.
- `adService.ts` contains fallback-to-in-memory mock behavior for failed database reads/writes, so its mock counters/data must never be treated as authoritative or billable.

No database or application code was changed in this verification. The SQL observations were read-only.


## Live privilege re-check (2026-12-07, read-only)

A second direct PostgreSQL check inspected `pg_proc.proacl`, `has_function_privilege`, and the live migration history. It found a material discrepancy with the earlier source-level revocation:

- The live ACL for each of the following functions explicitly grants `EXECUTE` to `anon` and `authenticated`: `increment_ad_click(uuid)`, `increment_ad_impression(uuid)`, `increment_item_counter(uuid,text)`, `increment_listing_view(uuid)`, `increment_service_counter(uuid,text)`, `increment_shop_counter(uuid,text)`, and `increment_store_counter(uuid,text)`.
- `owns_store(uuid)` also explicitly grants `EXECUTE` to `anon` and `authenticated`. `is_admin()` is executable by `authenticated` but not `anon`.
- The database's current migration history starts at 2026-10-30 and does not contain the older source migration `20261007214417_20261007000001_fix_functions_and_storage.sql`, which contains the earlier `REVOKE ... FROM anon` statements. Therefore those source revocations cannot be treated as applied production controls.
- The live `bump_counter(text,uuid,text)` helper is also `SECURITY DEFINER`; it maps caller-supplied counter types to a limited set of counter columns and updates approved records, but the public-facing wrapper functions remain directly executable by anonymous clients.
- Supabase Security Advisors currently reports 8 anonymous-callable SECURITY DEFINER findings, 9 authenticated-callable findings, and leaked-password protection disabled.

### Safety decision

Do not apply a blanket revoke to the legacy ad counter RPCs yet. `adService.ts` calls `increment_ad_impression` and `increment_ad_click` from the client; removing anonymous execution before replacing this path would silently stop ordinary public ad statistics. The commercial-ad token path is separate and is not a drop-in replacement for legacy ads.

Required remediation sequence:
1. Implement a compatible server-side event endpoint for legacy ad impressions/clicks with strict input validation, idempotency and distributed rate limiting; do not accept client-supplied counter values.
2. Move the frontend call sites to that endpoint and verify ordinary public ad rendering/statistics still work.
3. In a versioned migration, revoke `EXECUTE` from `anon` (and remove any unnecessary authenticated grants) on the legacy counter wrappers; review `owns_store` separately because it may be referenced by RLS policies.
4. Verify the resulting live ACLs with `has_function_privilege` and test both anonymous and authenticated application flows.
5. Enable leaked-password protection in Supabase Auth after reviewing the project's sign-in requirements.

No production SQL, policies, data, functions, Auth settings, Vercel settings, or deployments were changed during this re-check.


## Legacy marketplace ad-counter remediation (2026-12-07)

A compatible replacement path has now been added on the research branch:

- Edge Function: `.migration-backup/supabase/functions/legacy-ad-events/index.ts`.
- Tokens are HMAC-SHA256 signed, bound to the ad UUID, event type and a keyed hash of the edge-provided `cf-connecting-ip`, and expire after 120 seconds.
- The function rechecks that the ad is active and within its start/end dates before issuing a token; the database RPC rechecks eligibility again when consuming it.
- The database draft uses a private rate-bucket table and one-time nonce table. It limits each IP to 120 events/minute globally and 20 impressions or 8 clicks per ad/type/minute. Only a keyed IP digest is stored.
- The client adapter is gated by `VITE_LEGACY_AD_EVENTS_ENABLED=true`; the Edge Function separately requires `LEGACY_AD_EVENTS_ENABLED=true` and `LEGACY_AD_EVENT_HMAC_SECRET` (at least 32 bytes). Both remain disabled/unconfigured until staging tests and deployment readiness are confirmed.
- Client-side `updateAd` no longer writes impressions or clicks to the database; counters are server-owned.
- The legacy RPC path remains the default while the new path is disabled. Do not revoke the old RPC grants until the Edge Function, SQL draft and frontend are tested together in staging and the feature flag is deliberately enabled.

### Known rollout blockers

1. The live `public.ads` schema was verified read-only and contains the expected UUID, active/date and counter columns.
2. The live `public.ad_events` table does not contain `event_key`, although the existing commercial `insertEvent` helper currently posts that field. This is a separate schema mismatch that must be resolved before commercial event ingestion can be enabled.
3. The new endpoint requires a staging verification that the Supabase Edge gateway supplies a trustworthy `cf-connecting-ip` header. It fails closed if that header is absent; it does not trust a client-supplied IP.
4. The SQL remains a draft. No production schema, RPC grants, Edge Function secrets, or feature flags were changed.


## Marketplace counters beyond paid ads (2026-12-07)

The live privilege query confirms these public `SECURITY DEFINER` RPCs are executable by both `anon` and `authenticated`:
- `increment_item_counter(uuid,text)`
- `increment_listing_view(uuid)`
- `increment_service_counter(uuid,text)`
- `increment_shop_counter(uuid,text)`
- `increment_store_counter(uuid,text)`
- `increment_ad_impression(uuid)`
- `increment_ad_click(uuid)`

The separate helpers `public.bump_counter(text,uuid,text)` and `public.increment_counter(text,text,uuid)` are not executable by anon/authenticated; keep them closed. `public.owns_store(uuid)` is currently executable by anon and authenticated, but live RLS policies call it only for authenticated owners on `items` and `repair_services`; the staging SQL draft revokes only its anon grant and preserves authenticated execution. `public.is_admin()` is authenticated-only.

A separate signed, rate-limited adapter now covers the marketplace entities:
- `listing`: views only.
- `item`, `service`, `shop`, `store`: views, phone clicks and WhatsApp clicks.
- Edge Function: `.migration-backup/supabase/functions/marketplace-counter-events/index.ts`.
- Frontend adapter: `.migration-backup/src/services/marketplaceCounterService.ts`; existing service wrappers and the direct Product, Search Results and Vendor Profile page call sites now route through it.
- Signed tokens bind entity type/id, counter type, IP digest and a 120-second expiry. Database RPCs recheck `status='approved'`, apply atomic allowlisted updates, enforce global and per-entity rate buckets, and consume each nonce once.
- Limits in the draft: 60 token issues/IP/minute, 20 issues/IP/entity/minute, 120 recorded events/IP/minute, and 20 views or 8 contact clicks/IP/entity/type/minute.
- `VITE_MARKETPLACE_COUNTER_EVENTS_ENABLED` and `MARKETPLACE_COUNTER_EVENTS_ENABLED` must both be explicitly set to `true` only after staging verification. Until then, the legacy RPC adapter remains the default; when the secure flag is enabled, failures fail closed and do not fall back to legacy RPCs.

SQL draft: `docs/advertising/sql-drafts/marketplace-counter-hardening.sql.draft`. It includes service-role-only RPC grants and staged revocation statements for the five legacy marketplace counter wrappers. Do not apply it to production before integration tests confirm all counter call sites and the trusted `cf-connecting-ip` header.

### Current live-data caveats

- Live `listings`, `repair_services` and `repair_shops` had no rows at the time of the status-value sample; the existing RPC definitions and UI paths assume `status='approved'`. Confirm status semantics with representative staging fixtures before enabling.
- The legacy ads replacement is separate and uses `VITE_LEGACY_AD_EVENTS_ENABLED` plus `LEGACY_AD_EVENTS_ENABLED`; keep it disabled until its own SQL draft and Edge Function are staged.
- No RPC privileges, production schema, Edge Functions, secrets or Vercel environment flags have been changed.
