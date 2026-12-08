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
| Device catalogue | Inspect current product detail page, product types, and Supabase product schema | pending | Exact paths, fields, and route recorded |
| Device catalogue | Add normalized optional spec types + source/provenance metadata | pending | Typecheck and null/missing-field tests |
| Device catalogue | Integrate responsive detail sections into existing page | pending | Existing route and visual layout preserved; mobile/desktop checks |
| Device catalogue | Add side-by-side comparison using normalized fields | pending | Missing values handled; no invented values |
| Sponsored ads | Audit live table schema, RLS, policies, functions, and current call sites | pending | Read-only schema report; no production mutation |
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

## Current status

- [x] Candidate projects and licenses reviewed.
- [x] Compatibility risks recorded.
- [ ] Existing phone detail page and schema fully mapped.
- [ ] Device detail implementation.
- [ ] Sponsored ads implementation.
- [ ] Automated tests and production verification.
