# Mobile Morocco: device catalogue and sponsored ads integration record

Last reviewed: 2026-12-08
Target repository: `topimmo/Mobile-Morocco-`
Application root: `.migration-backup` (Vercel Root Directory; do not move or delete)

This file is the durable implementation ledger for the two agreed workstreams. Update the status and evidence here in every follow-up PR so decisions are not lost between sessions.

## Agreed product constraints

### Device details
- Improve the existing phone detail page; do not replace the application, routing, listing data, or visual identity.
- Preserve current product records and add optional structured specifications with null-safe rendering.
- Detail groups: gallery; identity/model variants; display; chipset/CPU/GPU; RAM/storage; rear/front cameras and video; battery/charging; network/SIM/connectivity; OS; dimensions/weight/material; sensors/protection; source and last-verified date.
- Keep the layout responsive and support comparison using the same normalized field definitions.
- Never fabricate missing specifications or use scraped third-party images without their own rights/attribution.

### Commercial sponsored ads
- Sales model: both exclusive and non-exclusive inventory.
- No sector exclusivity.
- Manual payment confirmation.
- Fixed-price booking by placement and duration first; CPM only after trustworthy server-side measurement is designed and validated.
- Keep existing user listings/ordinary ads and AdSense separate.
- Preserve current ad placements and wrappers: `AdBanner`, `SidebarAd`, `FooterAd`. Do not add new visual slots or disturb current page layout.
- A commercial creative may serve only when campaign approval, manual payment confirmation, enabled inventory, and schedule eligibility all pass server-side.
- Prevent overlapping bookings for exclusive inventory; do not impose sector exclusivity.
- Provide advertiser and admin workflows, creative revisions, payment evidence, approval/audit history, and non-billable analytics until measurement is trustworthy.

## External project evaluation

### Device data reference: GetTechAPI/TechAPI
- Repository: https://github.com/GetTechAPI/TechAPI
- Current default branch: `develop`; repository was active as of 2026-12-08.
- Code license: MIT. Dataset license: CC BY-SA 4.0 (separate from code).
- The repository documents a large normalized device catalogue and source URLs per record.
- Decision: use its normalized field coverage and source/provenance discipline as a reference. Do not import the full dataset or its generated API blindly. Any copied/derived dataset must carry the required “Data from TechAPI” attribution, link to the source, and remain CC BY-SA 4.0; image URLs have separate Wikimedia Commons licenses/attribution.
- Prefer our existing Mobile Morocco product records as canonical IDs. Introduce a mapping/adapter and import only reviewed records when licensing and data quality are verified.

### Ad platform reference: jwoerner42/ZenAd
- Repository: https://github.com/jwoerner42/ZenAd
- License: Apache-2.0 (not public domain, despite repository description).
- Its codebase is a large pnpm/Turbo monorepo with Node >=22, many service packages, and optional infrastructure such as Redis/OTLP/third-party identity services.
- Its Supabase setup script `supabase/migrations/20260624_consolidated_setup.sql` explicitly drops and recreates many ad tables. **Never run or copy that migration into Mobile Morocco.** It also seeds Watchy-specific demo apps, advertisers, campaigns and slots.
- Its documented model offers useful concepts: slot inventory, advertiser/campaign/creative separation, server-side ad decisioning, event ledger, invalid-traffic filtering, reporting, audit history and frequency caps.
- Decision: borrow only independently reviewed domain concepts and small, dependency-free algorithms where compatible. Do not import its full portal, migration, demo data, CPM auction, identity graph, audience DMP, Redis requirements, or third-party tracking. Our initial commercial model remains fixed-price + manual payment.

## Existing application facts verified before implementation

- `.migration-backup/package.json` already has React 18, TypeScript, Vite, Supabase JS and existing test scripts; no new UI framework is needed.
- `.migration-backup/src/lib/ads-context.tsx` currently seeds `mockAds` and updates views/clicks only in React state. It is not a production campaign ledger.
- Existing `AdBanner`, `SidebarAd`, and `FooterAd` wrappers should remain stable while commercial campaign delivery is built as a separate data path.
- Existing production Supabase tables include `ads`, `ad_campaigns`, `ad_bookings`, `ad_events`, `banner_slots`, and `adsense_units`. Inspect their live schema and RLS before designing any migration; never reset or rename them as part of this work.
- The Vercel app root is `.migration-backup`. Keep it unchanged.

## Implementation sequence and acceptance gates

| Workstream | Step | Status | Acceptance evidence |
|---|---|---|---|
| Device catalogue | Inspect current product detail page, product types, and Supabase product schema | complete | `ProductPage` reads `items`; seller dashboard creates `items`; `items.phone_details` and `items.computer_details` already exist |
| Device catalogue | Add normalized optional spec types + source/provenance metadata | coded | `src/types/device-specs.ts`; no external dataset imported; source URLs are displayed only when supplied in the record |
| Device catalogue | Integrate responsive detail sections into existing page | coded | `ProductPage` now selects `phone_details` / `computer_details` and renders grouped responsive sections |
| Device catalogue | Add side-by-side comparison using normalized fields | coded | `ProductComparison` renders all supplied specification entries; missing values are omitted |
| Sponsored ads | Audit live table schema, RLS, policies, functions, and current call sites | complete | Read-only production schema/policy/index/trigger inspection; no production mutation |
| Sponsored ads | Design non-destructive additive schema/migrations | pending | No DROP/RESET; explicit RLS/grants; migration reviewed |
| Sponsored ads | Build advertiser campaign + booking flow | pending | Owner isolation and server-side validation tests |
| Sponsored ads | Build admin review + manual payment confirmation + audit trail | pending | Only authorized admin can approve/confirm; history immutable |
| Sponsored ads | Build serving eligibility + exclusive-slot overlap protection | pending | Paid + approved + enabled + schedule checks; concurrency test |
| Sponsored ads | Connect delivery without changing existing wrappers/layout | pending | No effect on ordinary listings or AdSense; placements unchanged |
| Sponsored ads | Measurement and reporting | pending | Server-authoritative idempotent events; no CPM billing until proven |

## Safety / delivery rules

1. Work only on `feature/device-catalog-and-direct-ads-foundation` until checks pass.
2. Do not merge or deploy this work to production before typecheck, build, tests, and schema/RLS review pass.
3. Do not apply any migration that drops, truncates, resets, or reseeds existing Mobile Morocco data.
4. Do not create paid Supabase branches or infrastructure without explicit approval.
5. Do not add npm dependencies unless a clear need is established; pin versions and review licenses/security.
6. Every implementation PR must update this ledger with completed steps, test outputs, changed paths, remaining risks, and the next concrete step.
7. A feature is not “done” merely because files were committed; report separately what is coded, tested, deployed, and verified in production.


## Work completed on the feature branch

### Device details — code added, awaiting CI
- `.migration-backup/src/types/device-specs.ts`: normalizes flat and nested specification data into groups and labels, safely omitting unknown/empty values.
- `.migration-backup/src/components/products/DeviceSpecifications.tsx`: responsive grouped specification presentation, with optional source links when provenance is included in the record.
- `.migration-backup/src/components/pages/ProductPage.tsx`: now requests `phone_details` and `computer_details` from the existing `items` row and displays them for phones, donor phones, and computers.
- `.migration-backup/src/components/dashboards/CreateItemForm.tsx`: seller-facing optional technical fields now save to the existing JSONB fields. Unknown specifications are left blank; no data is fabricated.
- `.migration-backup/src/components/ProductComparison.tsx`: displays all supplied device specification fields rather than a short fixed list.
- `.migration-backup/src/types/supabase.ts`: aligned generated `items` Row/Insert/Update types with the already-existing production JSONB fields.
- No Supabase migration or production data change was needed for this device work.
- Vercel preview deployment for commit `ecc82cd872b134586ca15bf562e1a1374918bc74` reached READY; `tsc && vite build` passed (2,136 modules transformed) and preview root returned HTTP 200. Two small frontend follow-ups after that preview adjust route mapping and Morocco-local date formatting; a fresh preview could not be requested because the Vercel deployment API reached its free-tier daily limit. GitHub Actions runs for the latest feature commit failed before executing steps and returned no job logs; browser E2E remains pending.
- A read-only sample query found one approved phone row and its `phone_details` value was empty. Existing ads therefore will not magically gain manufacturer specifications; sellers can now enter them, and any later manufacturer catalogue import must preserve source/region/variant provenance.
- Important route distinction: the active seller dashboard's `CreateItemForm` writes to `items`, which `ProductPage` reads. A legacy `CreateListingForm` writes to a separate `listings` table; do not mix those models during this work.

### Paid campaign workflow — implemented on feature branch, migration not applied
- `supabase/migrations/20261208140000_secure_paid_campaign_delivery.sql` is an additive migration. It does not drop or reset existing ad tables. It:
  - expands supported inventory slots to `top/middle/bottom/sidebar` and seeds only 11 placements already represented by current wrappers, all with sales disabled by default;
  - adds fixed daily price, currency, exclusive/non-exclusive mode, capacity, duration limits, server-calculated booking price snapshots and 24-hour unpaid holds;
  - validates booking dates, campaign/date/slot consistency, enabled inventory and overlapping bookings under a per-placement transaction lock;
  - creates a narrow `paid_banner_delivery` table with only creative/placement fields; RLS exposes only current-date eligible rows;
  - removes public raw campaign/booking reads and direct whole-table event insert; public clients can read only the narrow delivery projection and insert only validated telemetry columns;
  - uses private-schema trigger workers (not public API RPCs) to refresh eligible delivery rows when campaign, booking or inventory changes;
  - creates private payment-proof storage and public creative storage with owner/admin policies;
  - adds separate approval/payment metadata, immutable audit rows and creative-version history;
  - requires a confirmed booking before approval and a private proof path before payment verification.
- `.migration-backup/src/lib/supabase/ads.ts` reads the narrow delivery projection and inserts idempotent events directly under RLS; no public SECURITY DEFINER delivery RPC is used.
- `.migration-backup/src/components/dashboards/AdsManager.tsx` replaces the advertiser's old `ads`-table workflow with paid campaign creation, image upload, inventory selection, fixed-price estimate, booking, manual payment-proof upload, campaign state and non-billable event counts.
- `.migration-backup/src/components/admin/PaidCampaignManager.tsx` adds inventory pricing/exclusivity/capacity controls, creative approval, separate manual payment confirmation, booking confirmation, proof review, audit history and creative-version history. It is embedded in the existing Admin > Ads tab alongside the ordinary-ad manager.
- `.migration-backup/src/components/ads/AdPlaceholder.tsx` now checks for an eligible paid campaign in the same existing placements first, and falls back to the previous ordinary/mock sponsored-ad path when none exists. No visible slots or page wrappers were added.
- `.migration-backup/src/types/supabase.ts` now includes the additive campaign, booking, inventory, delivery, audit and creative fields/tables.
- `supabase/tests/paid_campaign_delivery_security.sql` contains read-only grant, RLS, storage-bucket and private-trigger checks.
- **Not yet verified:** the migration has not been applied to production; no real booking/payment test has run; Vercel is still building the newest feature preview; browser E2E remains pending. Inventory rows are seeded disabled, so campaigns cannot be sold until an administrator configures a positive price and enables a placement after migration review.

### Sponsored ads — production audit findings
- `AdsManager` and admin `AdList` currently write/read the legacy `ads` table. They do not implement the selected fixed-price booking workflow.
- A second legacy path, `src/services/adService.ts` + `src/components/AdBanner.tsx` + `AdvertiserDashboard`, also uses `ads`; its mapper hard-codes every database ad to `paymentStatus: 'confirmed'` even though the `ads` table has no payment-status column. It also contains hard-coded sample prices and falls back to mock records on errors. Do not use it as proof of payment or as the source of truth for commercial campaigns.
- `AdBanner`, `SidebarAd`, and `FooterAd` delegate to `AdPlaceholder`, which currently reads hard-coded `mockAds` through `AdsProvider`; impressions/clicks there are local React state only.
- A second component, `BannerSlot`, queries `ad_bookings` joined to `ad_campaigns`, but the repository search found no live page callsite outside the component itself. It logs events directly from the browser.
- `src/lib/supabase/ads.ts` selects active bookings/campaigns without checking `payment_status = 'verified'`; its public event insert has no event idempotency token.
- Production RLS is enabled on the ad tables, but the current public policies are insufficient for a paid delivery system:
  - `ad_campaigns_public_read` checks approved/active status, not verified payment.
  - `ad_bookings_public_read` exposes booking rows for approved/active campaigns.
  - `ad_events_track` permits public impression/click inserts based only on event type; a rate-limit trigger exists but does not prove booking/payment eligibility or prevent replay.
- Production indexes include primary keys and ordinary lookup indexes, but no exclusion/unique constraint prevents overlapping bookings for a slot/date range.
- `banner_slots` has no explicit exclusive/non-exclusive flag or pricing/capacity fields. `ad_campaigns` has no trusted fixed-price total, approval actor/time, or payment-verification actor/time. `ad_bookings` has no inventory foreign key or hold-expiry mechanism.
- `increment_ad_click` and `increment_ad_impression` are SECURITY DEFINER with public grants and are rate-limited; do not revoke them until all ordinary-ad call sites are traced and a compatible replacement exists.
- A read-only production count returned zero rows in `ads`, `ad_campaigns`, `ad_bookings`, `ad_events`, and `banner_slots`; no live campaign/booking records are being migrated or overwritten.
- Live database checks constrain `ad_campaigns.slot` and `ad_bookings.slot` to only `top` / `bottom`, while the current UI wrappers and older `AdsManager` use placement names such as `header`, `footer`, and `sidebar`. The two inventory models are not aligned.
- A draft additive migration now defines server-side RPCs for public serving and event recording. It removes raw public campaign/booking reads and direct public event inserts, and validates confirmed booking + approved/active campaign + verified payment + date windows + active inventory. The frontend helper uses these RPC contracts and randomly selects one eligible creative for non-exclusive rotation. **The migration is not applied to production**, and the current visible wrappers are still not connected to this dormant BannerSlot path.
- Decision: keep the existing wrappers and ordinary-ad/AdSense paths visually unchanged. Build the paid workflow on the existing campaign/booking domain with additive, non-destructive schema changes and a server-authoritative eligibility endpoint. Do not reuse `mockAds`, do not mark any ad paid in the client, and do not use CPM billing yet.

See also the detailed paid-campaign schema and workflow plan in [`docs/advertising/paid-campaign-system-design.md`](../advertising/paid-campaign-system-design.md).

## Current status

- [x] Candidate projects and licenses reviewed.
- [x] Compatibility risks recorded.
- [x] Existing phone detail page and schema fully mapped.
- [x] Device detail implementation (Vercel TypeScript + production build passed; browser E2E pending).
- [x] Sponsored ads code foundation (advertiser/admin UI, fixed-price booking validation, RLS delivery projection, manual proof, audit and creative history coded; migration and tests pending).
- [ ] Fresh build for the final two frontend follow-ups, browser E2E, migration validation in a disposable database, migration review/application and production verification.
