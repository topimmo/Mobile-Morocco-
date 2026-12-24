# Safe marketplace fallback and admin-query improvements

Date: 2026-12-24
Branch: `fix/remove-fake-fallbacks-optimize-queries`

## Changes made

### 1. Removed fabricated public marketplace fallback records
Updated `app/src/lib/supabase/stores.ts`:
- Removed the hard-coded sample store records (including fictional names, locations, phone numbers, and ratings).
- Removed hard-coded sample phone, spare-part, equipment, and repair-service records.
- `getStores`, `getItems`, and `getRepairServices` now return an empty result when Supabase returns an error, rather than presenting fabricated records as approved listings.
- `getItemById` no longer resolves a missing database record from mock data.
- Existing database records are not modified or deleted.

This deliberately distinguishes an actual empty/error state from real approved marketplace content.

### 2. Reduced repeated admin statistics requests
Updated `app/src/components/admin/RealTimeStats.tsx`:
- Added a 15-second in-tab cache using the existing request-coalescing cache utility.
- Concurrent mounts/re-renders share the same statistics request.
- The manual refresh button explicitly invalidates the cached statistics before reloading.
- The existing ten count queries and their RLS behavior remain unchanged; no admin permissions or database policies were altered.

## Not changed

- No Supabase rows, migrations, RLS policies, auth settings, storage objects, or production environment variables.
- No changes to the public homepage query shape. It already uses a 30-second cache; collapsing its six category-count requests safely requires a verified RLS-respecting aggregate RPC and confirmation that the corresponding migration is applied. The existing summary RPC does not currently apply the homepage's owner-confirmed directory filter, so reusing it would change which listings are counted.
- No demo SQL seed rows were deleted. Removing seeded rows without checking whether any are already present in production could destroy data; the public client fallback no longer fabricates them.

## Validation status

- Read back the branch versions of both changed files and verified that the mock fallback functions and sample store names are absent from `stores.ts`.
- Verified the admin statistics cache and explicit refresh invalidation in the branch version.
- TypeScript build, ESLint, browser tests, and production deployment have **not** been run from this environment. Do not treat this branch as production-ready until those checks pass.
- No GitHub Actions workflow was run or relied upon.

## Next safe validation

1. Run `pnpm --dir app typecheck` and `pnpm --dir app build` in a normal Node 22 environment.
2. Test the public store, product, and repair-service pages with Supabase available and with a simulated network/API failure; failures should show empty/error states, never fictional contacts.
3. Test the admin statistics panel, including refresh and concurrent tab entry.
4. Measure homepage request count before changing its aggregate strategy; then introduce a verified, RLS-respecting aggregate only after confirming the migration state.
