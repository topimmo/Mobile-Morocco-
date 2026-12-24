# Mobile Morocco — Architecture Deep Review
Date: 2026-12-24
Branch: analysis/mobile-morocco-architecture-map-2026-12-24
Scope: static source review of the current `main` tree. No production code, database, Auth settings, storage, or deployment was changed.

## Coverage
- Repository tree: 651 blob files; GitHub tree response reported `truncated=false`.
- Inspected route registry and app entrypoint, package/build configuration, AuthContext, Supabase client and resilient transport, store/listing/ad data access, HomePage, CategoryPage, ProductPage, admin/vendor dashboard entrypoints, merchant preview/invitation Edge Functions, and selected merchant-consent migrations.
- This is a source-level review, not a successful local build, runtime test, penetration test, or load test. Graphify CLI was not run in this environment.

## Runtime and route architecture
- React 18 + Vite + React Router; route-level pages are loaded with `React.lazy` in `app/src/App.tsx`.
- Global providers wrap all routes: Language, Auth, Ads, Favorites, Comparison. This keeps shared state available but means their initialization cost affects every route.
- Admin dashboard sections are themselves lazy-loaded by tab. Vendor dashboard sections are conditionally rendered by account type.
- Main public routes include home, category/catalog routes, product detail, search, stores, repair/services, and seller profiles. Auth routes include login/register/callback/reset. Admin and vendor dashboards are separate protected views.
- The application has both current catalog routes backed by `items` and legacy listing data helpers backed by `listings`. Do not assume they are interchangeable.

## Data-source map
| Feature | Observed primary source(s) | Notes |
|---|---|---|
| Authentication/profile | Supabase Auth, `profiles` | AuthContext loads the current profile after session restoration/sign-in. |
| Home/catalog/product detail | `items`, `item_images`, `stores`, `store_images`, `cities`, `neighborhoods` | Current public catalog queries require approved item/store and owner-confirmed directory status in inspected pages. |
| Repair services | `repair_services`, related `stores` | Homepage uses a joined store relation. |
| Store directory | `stores`, `store_images`, city/neighborhood relations | `getStores` uses nested selects and exact count. |
| Legacy listing helpers | `listings`, `listing_images`, categories/cities/neighborhoods | Separate model and cache path; migration/usage inventory needed before consolidation. |
| Commercial ads | `get_active_ad_banner`, `record_commercial_ad_event` RPCs | Public reads are routed through narrow RPCs rather than broad campaign table reads. |
| Merchant outreach | `merchant_prospects`, `catalog_import_candidates` | Migration comments and RLS policies describe private admin-only staging. |
| Merchant consent/invitation | `merchant-preview`, `invite-merchant-owner`, hashed preview token fields, consent RPC | Preview token is hashed at rest; invitation requires granted consent and checks ownership before claiming. |

## Findings requiring attention

### 1. Two catalog models coexist — high priority for correctness
- Current public pages inspected query `items`; the older `listings.ts` module queries `listings` and `listing_images`.
- The repository's migration history contains multiple generations of schema migrations and both `app/supabase/migrations` and root `supabase/migrations` trees.
- Risk: features, counts, moderation, search, and cache invalidation may operate on different catalog tables. A fix applied to one path may not affect the public path.
- Safe next step: build a complete read/write call-site matrix for both tables, identify which migrations were actually applied to the live project, then define one canonical model or explicit compatibility boundary. Do not merge/drop tables based only on source names.

### 2. Store-directory fallback returns hard-coded sample businesses — high priority
- `app/src/lib/supabase/stores.ts:getStores` returns `getMockStores()` when the database query errors or throws.
- The fallback includes sample names, locations, phone numbers, ratings, and emails.
- Risk: a temporary database/RLS/network error can make sample businesses appear as if they are real directory entries. It also hides the underlying failure from the calling UI.
- Safe next step: replace this behavior only after tracing all callers; preferred behavior is to return an explicit error/empty state in production and keep fixtures confined to tests/development. Do not publish these mock contact details.

### 3. Homepage issues several parallel exact-count requests — performance candidate
- `HomePage` runs product, service, and store reads plus one `items` exact-count/head request per non-service category inside a Promise.all.
- Each category count request joins stores and filters approved/owner-confirmed records.
- Risk: concurrent exact counts and repeated joined filters can increase database work and homepage latency as catalog size grows.
- Safe next step: compare query timings and database plans; consider a single summary RPC/materialized count strategy with appropriate cache invalidation. Preserve the current owner-confirmed visibility rules.

### 4. Wide relational selects and exact counts need measurement
- Store helpers select `*` plus nested images/city/neighborhood and request exact counts.
- Listing helpers select `*` plus relations and exact counts.
- Risk: over-fetching, expensive count scans, and larger payloads on high-traffic pages.
- Safe next step: use explicit field projections, pagination, and count modes based on actual UI needs; validate indexes with EXPLAIN and production query stats before changing schema.

### 5. Auth session monitoring
- AuthContext restores the session and fetches the profile; it also checks session expiry every 60 seconds and refreshes when expiry is under five minutes.
- Supabase `getSession()` is used for the periodic check; this is generally local session access, but should be verified against actual browser/network traces before treating it as a performance issue.
- Safe next step: profile request tracing and cold-load timing; do not remove suspension/profile checks without a replacement security design.

### 6. Merchant invitation is a multi-step workflow
- The inspected Edge Function verifies admin identity or a valid hashed preview token, requires consent, checks that a linked store/repair shop is unowned, then sends an Auth invitation and claims/creates the business record.
- The workflow spans Auth and database writes and is not one database transaction. Failure after the Auth invite can leave a partially completed state requiring reconciliation.
- Safe next step: add an idempotent state machine/reconciliation path and rate limits; test duplicate invitation, already-owned store, expired token, consent withdrawn, and failure after invite. Do not loosen consent or ownership checks.

## Existing positive controls observed
- Route-level code splitting and lazy admin tabs.
- Supabase resilient transport retries only GET requests for transient 502/503/504 responses; mutations are not retried automatically.
- Commercial ad public reads/events use dedicated RPCs.
- Merchant preview stores a SHA-256 token hash rather than the raw bearer token.
- Merchant staging migrations enable RLS and define admin-only policies; source comments explicitly keep candidate content private until rights/consent review.
- Public catalog pages inspected filter approved records and require approved store plus `owner_confirmed` directory status.

## Recommended order of work
1. Confirm the live database migration history and canonical catalog source (`items` vs `listings`).
2. Trace every `getStores` caller and remove production mock-business fallback safely.
3. Measure homepage query count, latency, payload size, and database plans; replace repeated category exact counts with a tested summary query if warranted.
4. Audit all admin and vendor dashboard tab queries for pagination, broad selects, repeated requests, and cache invalidation.
5. Harden merchant invitation with idempotency/reconciliation and rate limiting; run negative-path tests.
6. Only after static findings are resolved, run typecheck/build, browser E2E, Lighthouse, and staged load tests. No such tests are claimed by this document.

## Explicit non-actions
- No production code was changed.
- No database migration was applied.
- No records, images, accounts, Auth settings, or storage objects were modified.
- No GitHub Actions workflow was used.
- No merge to `main` and no Vercel deployment was performed.
