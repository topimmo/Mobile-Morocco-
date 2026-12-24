# Mobile Morocco — Architecture & Dependency Map
**Date:** 2026-12-24  
**Repository:** `topimmo/Mobile-Morocco-`  
**Branch:** `analysis/mobile-morocco-architecture-map-2026-12-24`  
**Reference:** current `main` tree at time of inspection

## Scope and method

This is a source-backed, static architecture map built by reading 20 core TypeScript/TSX files and the live Supabase public-schema inventory. It is **not** an output produced by the official Graphify CLI. The execution environment cannot clone the repository or reach package registries, so Graphify itself has not yet been installed or run. Do not interpret this 20-file map as a complete dependency graph for all 273 source files.

The official Graphify project documents the package as `graphifyy` and the CLI command as `graphify`; its normal local workflow is to install the package and run `graphify .`, producing `graphify-out/graph.html`, `GRAPH_REPORT.md`, and `graph.json`. This report is a safe interim map, not a substitute for that full run.

## Application structure

- Runtime entry: `app/src/main.tsx` → `app/src/App.tsx`.
- Authentication state: `contexts/AuthContext.tsx`, backed by `lib/supabase/auth.ts`, `registration.ts`, and `client.ts`.
- Public catalogue: Home, category, product, stores, and repair-shop pages.
- Merchant preview: `MerchantPreviewPage.tsx`, backed by the shared Supabase client.
- Seller dashboard: `VendorDashboard.tsx`, guarded through `AuthContext`.
- Admin dashboard: `AdminDashboardPage.tsx`, also guarded through `AuthContext`.
- Data-access modules include separate implementations for stores/items, legacy listings, and computers.

## Verified core dependency edges

```mermaid
flowchart TD
  Main[main.tsx] --> App[App.tsx]
  App --> Auth[AuthContext]
  Auth --> AuthSvc[lib/supabase/auth.ts]
  Auth --> Reg[lib/supabase/registration.ts]
  Auth --> Client[lib/supabase/client.ts]
  AuthSvc --> Reg
  Reg --> Client
  Home[HomePage] --> Client
  Category[CategoryPage] --> Client
  Product[ProductPage] --> Client
  Product --> Compare[ComparisonContext]
  Product --> Fav[FavoritesContext]
  Stores[StoresPage] --> Client
  Repair[RepairShopsPage] --> Client
  Preview[MerchantPreviewPage] --> Client
  Vendor[VendorDashboard] --> Auth
  Admin[AdminDashboardPage] --> Auth
  StoresData[lib/supabase/stores.ts] --> Client
  ListingsData[lib/supabase/listings.ts] --> Client
  ComputersData[lib/supabase/computers.ts] --> Client
```

The edges above are direct imports found in the inspected files. They are not inferred runtime call paths.

## Page-to-database map

| Area / source file | Direct tables referenced |
|---|---|
| `contexts/AuthContext.tsx` | `profiles` |
| `components/pages/HomePage.tsx` | `items`, `repair_services`, `stores` |
| `components/pages/CategoryPage.tsx` | `items` |
| `components/pages/ProductPage.tsx` | `items` |
| `components/pages/StoresPage.tsx` | `stores`, `items` |
| `components/pages/RepairShopsPage.tsx` | `repair_shops` |
| `lib/supabase/auth.ts` | `profiles` |
| `lib/supabase/stores.ts` | `stores`, `items`, `repair_services`, `item_images` |
| `lib/supabase/listings.ts` | `listings`, `listing_images` |
| `lib/supabase/computers.ts` | `items`, `repair_services` |

### RPCs found in inspected files

- Product detail: `increment_item_counter`
- Repair-shop directory: `increment_shop_counter`
- Store/item/service data module: `increment_store_counter`, `increment_item_counter`, `increment_service_counter`
- Legacy listings module: `increment_listing_view`, `increment_counter`

## Supabase public schema inventory

Live metadata inspection returned **41 public tables**. RLS is enabled on all 41 tables in the inspected schema response.

| Domain | Tables |
|---|---|
| Geography | `cities`, `neighborhoods` |
| Accounts | `profiles` |
| Stores & catalogue | `stores`, `store_images`, `items`, `item_images`, `item_parts`, `store_branches` |
| Repair | `repair_shops`, `shop_images`, `repair_services` |
| Marketplace / community | `categories`, `listings`, `listing_images`, `favorites`, `reviews`, `store_reviews`, `messages`, `reports`, `part_requests` |
| Advertising | `ads`, `ad_campaigns`, `ad_bookings`, `ad_events`, `adsense_units`, `banner_slots`, `ad_pricing_packages`, `ad_payment_submissions`, `commercial_ad_payment_instructions` |
| Subscriptions | `subscriptions`, `subscription_plans`, `subscription_requests` |
| Merchant acquisition & media review | `merchant_prospects`, `catalog_import_candidates`, `media_review_submissions` |
| Other | `notifications`, `influencers`, `job_listings`, `job_applications`, `user_feedback` |

### Important observed relationships

- `items.store_id → stores.id`; item photos and donor/parts details hang off `item_images.item_id` and `item_parts.item_id`.
- `stores.city_id` and `stores.neighborhood_id` reference the geographic tables.
- `repair_services.store_id → stores.id`; repair-shop directory records are separately represented by `repair_shops` and `shop_images`.
- `listings` and `listing_images` form a separate marketplace data path from `items`.
- Ad campaign records connect to bookings, events, payment submissions, and pricing packages.
- Merchant prospects connect to claimed stores or repair shops and to catalog-import candidates.

## Findings requiring careful follow-up

1. **Two product/listing models coexist.** The inspected public pages and store/computer data modules primarily use `items`; the separate `listings` module uses `listings` and `listing_images`. The live metadata snapshot showed 16 rows in `items` and 0 in `listings`. Do not remove or merge either model until all routes, dashboards, edge functions, SQL functions, and policies are traced.
2. **The codebase has multiple data-access paths.** Some pages query Supabase directly while other features use `lib/supabase/*` modules. This may duplicate query logic and cache invalidation; quantify it before refactoring.
3. **Home page joins several related entities.** It reads approved items, repair services, and stores, with approval and directory-verification filters. Any index or query rewrite must preserve these visibility conditions.
4. **The product page increments view/contact counters through RPCs.** These calls should be checked for authorization, abuse resistance, and failure handling before changing them.
5. **RLS enabled is not proof of correct isolation.** Policies still need explicit tests for anonymous users, normal users, merchants, advertisers, and administrators.
6. **No destructive database action is justified by this inventory.** Unused indexes, duplicate tables, and empty tables require workload and dependency analysis before cleanup.

## Safe next actions

1. Run the official Graphify CLI against a complete local checkout (all source, migrations, docs, and configuration) and preserve its raw graph outputs separately from production.
2. Compare Graphify's imports/calls graph with the interim direct-import map above.
3. Build a route → component → data-access → table/RPC matrix for every route, not just the 20 core files inspected here.
4. Review RLS policies and SQL functions table-by-table, then run role-isolation tests using dedicated test accounts.
5. Only after those checks, propose a small, reversible performance patch with before/after measurements.

## Change safety

This branch contains documentation only. No application code, Supabase data, authentication settings, storage objects, production deployment, or GitHub Actions configuration was changed.
