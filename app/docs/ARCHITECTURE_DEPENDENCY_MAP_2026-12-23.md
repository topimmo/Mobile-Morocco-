# Mobile Morocco — Architecture & Dependency Map (initial)

**Repository:** `topimmo/Mobile-Morocco-`  
**Base revision:** `4d5c46737629e3c60545802a346d5a1d745fb993`  
**Date:** 2026-12-23  
**Status:** static source inspection + live Supabase schema inventory; this is not yet a Graphify-generated AST graph.

## Scope and method

- Enumerated the repository tree: 651 tracked files.
- Identified 273 JavaScript/TypeScript source files under `app/src`.
- Identified 111 SQL migration files.
- Read the router, authentication context/client, key public pages, dashboard entry points, and Supabase data-access modules.
- Inspected the live `public` schema: 41 tables, all with RLS enabled; foreign-key links and row counts were captured.
- No source code, production data, auth settings, or database schema was changed.

## Application route map

```mermaid
flowchart TD
  APP["App.tsx / React Router"] --> PUB["Public routes"]
  APP --> AUTH["Auth routes"]
  APP --> DASH["Dashboard routes"]
  PUB --> HOME["HomePage"]
  PUB --> CAT["CategoryPage"]
  PUB --> PROD["ProductPage"]
  PUB --> STORES["StoresPage"]
  PUB --> REPAIR["RepairShopsPage"]
  PUB --> SERVICES["ServicesPage"]
  PUB --> PREVIEW["MerchantPreviewPage"]
  AUTH --> LOGIN["LoginPage / RegisterPage"]
  AUTH --> CALLBACK["AuthCallback / OTP / Reset"]
  DASH --> VENDOR["VendorDashboard"]
  DASH --> ADMIN["AdminDashboardPage"]
  HOME --> SB["Supabase client"]
  CAT --> SB
  PROD --> SB
  STORES --> SB
  REPAIR --> SB
  PREVIEW --> SB
  VENDOR --> AUTHCTX["AuthContext"]
  ADMIN --> AUTHCTX
  AUTH --> AUTHCTX
  AUTHCTX --> SB
  SB --> DB[("Supabase Postgres")]
  SB --> STORAGE["Supabase Storage"]
```

### Confirmed route families

| Route family | Entry component |
|---|---|
| `/`, `/home` | HomePage |
| `/phones`, `/computers`, `/equipment`, `/gaming`, parts and category routes | CategoryPage |
| `/listing/:id`, `/product` | ProductPage |
| `/stores` | StoresPage |
| `/repair-shops` | RepairShopsPage |
| `/services`, repair service routes | ServicesPage |
| `/merchant-preview` | MerchantPreviewPage |
| `/login`, `/register`, `/auth/*` | Login/Register/Auth callback flows |
| `/dashboard` and publish routes | VendorDashboard |
| `/admin` | AdminDashboardPage |
| `/compare`, `/favorites` | ComparisonPage / FavoritesPage |

## Main frontend dependency hubs

```mermaid
flowchart LR
  APP["App.tsx"] --> AC["AuthContext"]
  APP --> LC["LanguageContext"]
  APP --> CC["ComparisonContext"]
  APP --> FC["FavoritesContext"]
  AC --> AUTH["lib/supabase/auth.ts"]
  AC --> REG["lib/supabase/registration.ts"]
  AUTH --> CLIENT["lib/supabase/client.ts"]
  REG --> CLIENT
  CLIENT --> DB[("Supabase")]
  HOME["HomePage"] --> CLIENT
  CATEGORY["CategoryPage"] --> CLIENT
  PRODUCT["ProductPage"] --> CLIENT
  STORES["StoresPage"] --> CLIENT
  REPAIR["RepairShopsPage"] --> CLIENT
  VENDOR["VendorDashboard"] --> AC
  ADMIN["AdminDashboardPage"] --> AC
  ADS["AdsManager"] --> AC
  ADS --> CLIENT
  CAMPAIGN["CommercialCampaignManager"] --> AC
  CAMPAIGN --> CLIENT
```

## Database domains and observed relationships

| Domain | Tables |
|---|---|
| Identity & geography | `profiles`, `cities`, `neighborhoods` |
| Store directory | `stores`, `store_images`, `store_reviews`, `store_branches` |
| Product catalogue | `items`, `item_images`, `item_parts`, `categories` |
| Legacy/general listings | `listings`, `listing_images` |
| Repair | `repair_shops`, `shop_images`, `repair_services` |
| Commercial ads | `ads`, `ad_campaigns`, `ad_bookings`, `ad_events`, `banner_slots`, `adsense_units`, `ad_pricing_packages`, `ad_payment_submissions`, `commercial_ad_payment_instructions` |
| Merchant onboarding | `merchant_prospects`, `catalog_import_candidates` |
| User engagement | `notifications`, `favorites`, `reviews`, `messages`, `reports`, `user_feedback` |
| Jobs & parts requests | `job_listings`, `job_applications`, `part_requests` |
| Plans & subscriptions | `subscriptions`, `subscription_plans`, `subscription_requests` |
| Moderation | `media_review_submissions` |

### Core data relationships

```mermaid
erDiagram
  PROFILES }o--|| AUTH_USERS : identity
  STORES }o--|| AUTH_USERS : owner
  STORES ||--o{ ITEMS : catalogue
  STORES ||--o{ STORE_IMAGES : media
  ITEMS ||--o{ ITEM_IMAGES : media
  ITEMS ||--o{ ITEM_PARTS : parts
  STORES ||--o{ REPAIR_SERVICES : offers
  REPAIR_SHOPS ||--o{ SHOP_IMAGES : media
  CITIES ||--o{ STORES : located_in
  CITIES ||--o{ ITEMS : located_in
  CITIES ||--o{ REPAIR_SHOPS : located_in
  CITIES ||--o{ NEIGHBORHOODS : contains
  MERCHANT_PROSPECTS ||--o{ CATALOG_IMPORT_CANDIDATES : sources
  AD_CAMPAIGNS ||--o{ AD_BOOKINGS : books
  AD_CAMPAIGNS ||--o{ AD_PAYMENT_SUBMISSIONS : paid_by
```

## Live schema snapshot (public)

- 41 tables inspected; RLS enabled on all 41.
- Non-empty core tables observed: 305 stores, 16 items, 19 repair_shops, 13 repair_services, 20 item_images, 7 store_images, 5 shop_images, 12 item_parts, 223 merchant_prospects, 54 catalog_import_candidates, 17 banner_slots, 13 cities, 4 neighborhoods, 2 profiles.
- `listings` and `listing_images` were empty in this snapshot, while `items` is the populated catalogue used by the inspected homepage/category/product pages.
- The inspected homepage queries approved `items` joined to approved stores and checks `directory_verification_status = owner_confirmed` for public catalogue visibility.
- Store directory and repair directory are separate entities and should not be conflated.

## Review findings and next safe actions

1. **Two catalogue models exist.** `items` is the live populated model in the inspected pages; `listings` is empty in this snapshot. Do not delete the latter until a full-reference search confirms no remaining route, dashboard, Edge Function, or migration depends on it.
2. **Migration history is sizeable.** There are 111 migration files. Before changing schema, compare the ordered migration history with the live schema and check for duplicate/overlapping migration roots.
3. **Auth is a central dependency.** `App.tsx` wraps routes in providers; `AuthContext` calls the Supabase auth and registration modules. Changes here have broad impact on login, registration, vendor dashboard, and admin.
4. **Admin/vendor dashboards are separate UI shells but share AuthContext and Supabase.** Validate authorization at the database/Edge Function layer, not only in UI route guards.
5. **Ad UI has two code paths** (`AdsManager` and `CommercialCampaignManager`) and a normalized set of ad tables. Review whether both are actively routed before consolidating.
6. **Performance work should begin with query traces and page-level measurements.** Avoid dropping indexes based only on the unused-index advisor; inspect workload and query plans first.
7. **Security follow-up:** test RLS as two distinct non-admin users and an admin; test Edge Function token expiry, invalid tokens, throttling, and owner/admin boundaries. This was not performed by this static map.

## Graphify status

The official Graphify project documents the local workflow as installing the `graphifyy` package and running `graphify extract . --code-only`, followed by `graphify cluster-only . --no-label`. The repository could not be cloned into the available execution environment (DNS/network resolution to GitHub failed), and this environment has no Graphify MCP connection. Therefore the report above is a reproducible static dependency/data map, **not** a Graphify-generated `graph.json` or `graph.html`. Do not label it as such.

Official references:
- https://github.com/Graphify-Labs/graphify
- https://docs.graphify.com/open-source/quickstart
