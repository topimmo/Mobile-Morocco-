# Mobile Morocco — Commercial Ad Inventory Audit

Date: 2026-12-07
Scope: read-only audit; no production UI, database, or Vercel settings changed.

## Executive decision

Build the commercial banner-sales workflow as a separate inventory and campaign layer. Do not replace, reuse, or silently modify the ordinary marketplace listing/ad workflow. The first deliverable is an inventory catalogue based on verified page placements; dimensions and sellable capacity remain unapproved until measured in the live production site on desktop and mobile.

## Visual confirmation from owner-provided production screenshots

The owner supplied four mobile screenshots showing live page content with the visible `SPONSORED` label. These screenshots confirm that sponsored creative placements already exist in the current mobile experience. They are sufficient to establish the initial visual formats; additional screenshots are not required for this first inventory classification.

| Observed format | Screenshot evidence | What can be confirmed | What remains unverified |
|---|---|---|---|
| Large image creative | Sponsored image between a marketplace listing card and the seller call-to-action area | A prominent, near-square/landscape image placement exists in the mobile page flow | Exact CSS dimensions, route coverage, responsive behavior, slot key and availability rules |
| Slim horizontal banner | Wide, shallow sponsored image below the home discovery/comparison content | A horizontal banner placement exists on mobile | Exact rendered dimensions, whether the same slot is reused across pages, and page-specific frequency |
| Slim horizontal banner | Wide, shallow sponsored image below category search/listing content | A similar horizontal sponsored placement appears in the category/listing experience | Whether it is the same inventory unit or a separate placement and how it is selected |

Important: the screenshots prove the visible sponsored placements shown in those captures, not every candidate source-code location. Pixel dimensions from screenshots are not CSS measurements because browser chrome, device scaling, viewport, and image cropping affect the apparent size. Do not publish sellable dimensions or pricing from screenshot pixels.

## Existing source-code placement map

The following placements are present in the frontend source under `.migration-backup/src`. These are source-code insertion points, not proof that every one is currently visible on the production domain.

| Page / route family | Component placement | Source location | Notes |
|---|---|---|---|
| Home page | homepage banner | `components/pages/HomePage.tsx` around line 208 | Inserted after hero section |
| Home page | sidebar | `components/pages/HomePage.tsx` around line 277 | In featured listings right column |
| Home page | footer | `components/pages/HomePage.tsx` around line 361 | Near page end |
| Category pages | category banner | `components/pages/CategoryPage.tsx` around line 199 | Before listing/filter layout |
| Category pages | sidebar | `components/pages/CategoryPage.tsx` around line 256 | Within filter/sidebar column |
| Category pages | footer | `components/pages/CategoryPage.tsx` around line 301 | Near page end |
| Product detail | product banner | `components/pages/ProductPage.tsx` around line 259 | In main content column after product images |
| Product detail | sidebar | `components/pages/ProductPage.tsx` around line 289 | In seller/details column |
| Search results | search banner | `components/pages/SearchResultsPage.tsx` around line 113 | Above search results |
| Search results | sidebar | `components/pages/SearchResultsPage.tsx` around line 127 | Beside results |
| Search results | footer | `components/pages/SearchResultsPage.tsx` around line 130 | Near page end |

## Existing ad component behavior

- `components/ads/AdBanner.tsx` delegates to `AdPlaceholder`.
- `components/ads/SidebarAd.tsx` and `FooterAd.tsx` also delegate to `AdPlaceholder`.
- `AdPlaceholder.tsx` selects approved/enabled items by placement, records views on render, records clicks, and renders image/video creatives.
- Existing source-level size constants in `types/ads.ts` are:
  - large-banner: 728×90
  - medium-rectangle: 300×250
  - small-square: 250×250
- These are legacy nominal dimensions only. They must not be sold as verified Mobile Morocco dimensions until responsive browser measurements and screenshots confirm the rendered slot sizes on actual desktop and mobile viewports.

## Important legacy-code findings

1. `lib/ads-context.tsx` initializes the provider with hard-coded `mockAds`, including example.com destination URLs and sample campaigns. It is demo data, not a trustworthy commercial inventory or billing source.
2. `getApprovedAdsByPlacement` filters by placement, approved status, and enabled flag. The inspected implementation does not apply start/end date filtering.
3. View/click counters in this context are local React state updates, not durable billing-grade event records.
4. The legacy placement enum includes homepage, category, product, search, vendor-profile, sidebar, and footer. This does not prove each is currently used or commercially suitable.
5. Do not wire commercial reservations directly into this mock context. The new commercial workflow needs its own database-backed lifecycle and a carefully controlled serving adapter.

## Production and deployment verification boundary

- Vercel project: `mobile-mohamed`, custom domain `www.mobilemorocco.com`.
- The latest production deployment inspected was on `main`, commit `4f5784642793c5b0ed554135e2bfb0dfee518933`, state READY.
- A separate latest deployment record was a preview from branch `security/advertiser-account-hardening`; it is not proof that the preview is live production.
- The repository root is currently a workspace/monorepo. The older Vite frontend is under `.migration-backup`. The Vercel deployment file tree was not available through the API, and the public site crawler did not expose readable page markup. Therefore the actual Vercel root-directory/build mapping and current live rendered ad slots still need browser-level confirmation before implementation.
- Supabase read-only inspection found the expected ad-related table names in the schema, but the queried `banner_slots` and `adsense_units` returned no rows. No schema or row changes were made.

## Commercial inventory proposal — pending live verification

Use stable inventory keys, separate from the legacy placement enum:

- `home_top_banner`
- `home_featured_sidebar`
- `home_footer_banner`
- `category_top_banner`
- `category_sidebar`
- `category_footer_banner`
- `product_detail_banner`
- `product_detail_sidebar`
- `search_top_banner`
- `search_sidebar`
- `search_footer_banner`

These are candidate identifiers only. Each must be marked `verified` only after the live page and responsive layout have been inspected. Do not make all candidates sellable by default.

## Non-interference requirements

- Ordinary marketplace ads/listings remain independent and retain their current permissions, ranking, visibility, and moderation.
- Commercial campaigns must not replace ordinary listings or alter search ranking.
- No new slot may be inserted into public page layouts without separate design approval.
- A disabled or empty commercial slot must render no wrapper, no reserved blank height, and no layout shift.
- Commercial delivery must be fail-open for the marketplace: if its serving service fails, normal pages and ordinary listings continue unaffected.
- The admin must explicitly activate each inventory item and define its capacity.
- Do not introduce autoplay video, popups, overlays, or sticky ad elements in the first release.

## Required next verification before coding

1. Open production pages at desktop and mobile breakpoints and capture each candidate slot.
2. Confirm Vercel root directory and build command for the production deployment.
3. Record rendered width/height, containing column width, surrounding margins, and whether the slot collapses when empty.
4. Decide which existing positions are acceptable to sell without changing the design.
5. Only then create approved inventory records and implement booking/payment workflows.

## Commercial rules already approved by the product owner

- Sales model: both fixed-price by slot/duration and CPM.
- Sector exclusivity: no default sector exclusivity.
- Payment: manual bank transfer/payment, advertiser uploads proof, admin verifies.
- Two separate gates: creative/booking initial approval, then payment verification and final approval.
- Automatic activation at the approved start time and stop at end date or agreed impression cap.


## Reuse strategy: Revive Adserver as a reference, not an embedded dependency

Decision: do not install the complete Revive Adserver application inside Mobile Morocco in the first release. Use its established advertising-management concepts as a reference (advertisers, campaigns, inventory/placements, creatives, scheduling, delivery and reporting), while implementing a native module that fits the existing frontend, Supabase authorization model, and Vercel deployment.

Reasons:
- The current product is a React/TypeScript + Supabase application; operating a separate full ad-server stack would add another runtime, deployment, authentication boundary, monitoring surface, and operational burden.
- Revive is a separately licensed project (GPL-2.0 as identified in the initial project review). Any direct code reuse or derivative distribution requires a deliberate license/compliance review. This plan does not copy its source code.
- A native implementation can keep commercial campaigns isolated from ordinary marketplace ads and preserve the existing sponsored creative components and page layout.

What to reuse conceptually:
- advertiser and campaign lifecycle;
- named inventory placements and creative review;
- date scheduling and delivery limits;
- impression/click reporting;
- campaign status and audit history.

What not to import in phase one:
- a second PHP runtime or standalone ad-server deployment;
- third-party tracking pixels or external ad-network mediation;
- HTML/JavaScript creatives;
- automated billing or online payment;
- automatic category exclusivity.

## Existing ad models and billing-safety boundary

The repository contains more than one ad path:
- The active-looking advertiser dashboard component `AdsManager.tsx` writes advertiser-submitted records to `public.ads` and initially sets `is_active: false`.
- The legacy `AdsProvider` path is seeded with hard-coded mock campaigns and local React state counters.
- Older migrations define `increment_ad_impression(UUID)` and `increment_ad_click(UUID)` as `SECURITY DEFINER` functions and grant execution to `anon` and `authenticated`. This is not acceptable as the sole source of CPM-billable events without a fresh live-database permission review and stronger server-side validation.

Therefore:
1. Do not connect the commercial booking workflow to the mock provider.
2. Do not treat the current `ads.impressions` or `ads.clicks` columns as verified billable delivery evidence.
3. Before enabling CPM, replace any client-callable arbitrary counter path with a server-controlled event pipeline that validates campaign state, slot, event uniqueness/rate, and active schedule.
4. Keep the commercial campaign/inventory/payment tables and RLS policies separate from the ordinary listing and advertiser ad flows unless a schema review proves safe shared primitives.
5. Use fixed-price campaigns first if the traffic/event evidence is not yet reliable; CPM remains disabled until the event pipeline is tested.

## Recommended implementation sequence

1. **Inventory adapter:** map only the visually confirmed existing sponsored placements to stable internal keys. Preserve current component dimensions, spacing, sponsored label, and responsive behavior. No new placements.
2. **Commercial schema and RLS:** design tables only after reconciling the live Supabase schema and migration history. Use atomic reservation protection against overlapping bookings; isolate advertiser-owned records and private payment proofs.
3. **Admin workflow:** approve advertiser/creative, reserve inventory, verify manual payment, then authorize final scheduling.
4. **Serving adapter:** read only approved, paid, scheduled campaigns; if no campaign is eligible, return no ad and render no empty wrapper.
5. **Measurement:** implement server-validated impressions/clicks and audit records; keep CPM unavailable until fraud and duplicate-event controls pass.
6. **Tests:** verify ordinary ads remain unchanged, no blank space is introduced, campaign failures do not break pages, and concurrent bookings cannot reserve the same capacity twice.

No application code, database objects, or production deployment were changed by this design update.
