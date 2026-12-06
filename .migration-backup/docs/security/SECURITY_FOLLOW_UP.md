# Security and release follow-up

This branch continues the security work in PR #108. It must remain a preview-only change until the required integration checks pass.

## Implemented in this follow-up

- Run the application TypeScript check, production build, and Playwright smoke suite on pull requests targeting `main` and on pushes to `main`.
- Remove `unsafe-eval` from the production Content Security Policy. The remaining `unsafe-inline` allowance is retained for current frontend/advertising compatibility and should be narrowed in a later nonce/hash migration.
- Remove the Resend API key from the frontend `.env.example` and correct the deployment documentation: every `VITE_*` value is public.
- Generate `public/sitemap.xml` during builds from approved public `items` rows, while preserving the static route list when build-time Supabase public variables are absent.

## Important architecture and production boundaries

- The deployed Vercel project currently uses `.migration-backup` as its application root. Moving its contents to the repository root without changing the Vercel Project Root Directory and deployment settings would break builds. Do not move it as part of this PR.
- The `backend/` directory contains Python source files and is not empty. Do not delete it until deployment references, import paths, and external consumers are audited.
- PR #108 adds database rate limits and prevents direct advertiser edits to ad counters. The public analytics RPCs still accept anonymous calls by design for browser tracking. Rate limits reduce casual abuse but do not prove unique human clicks or provide billing-grade fraud protection. Before charging advertisers from these metrics, replace public counter RPCs with a trusted server-side event pipeline, validate campaign/booking state, add replay/deduplication controls, and independently reconcile billing events.
- Supabase leaked-password protection is a project Auth setting, not a Git-tracked source setting. The current project audit reports it disabled. An authorized project administrator must enable it in Supabase Dashboard → Authentication → Settings → Password Security, subject to the project's plan entitlement, then verify the setting.
- The sitemap is dynamic at build time, but the React/Vite app still uses client-side rendering. Dynamic metadata added after hydration is not equivalent to prerendering/SSR. A separate route/data-loading architecture decision and crawler/browser validation are required before claiming full SEO parity for individual listing pages.
- No Resend Edge Function was added because the checked frontend contains no actual Resend delivery call; the notification email method currently records an in-app notification/log only. If email delivery is implemented later, it must be server-side, authenticated, validated, and rate-limited.

## Required validation before merge or production deployment

1. Run GitHub Actions successfully for this PR.
2. Verify the generated sitemap contains approved listings only and excludes private/pending records.
3. Test representative product pages and all Google Ads placements in a Vercel Preview with the stricter CSP.
4. Verify that public analytics rate limits behave correctly under concurrent requests and do not block legitimate browsing.
5. Test all five account types, login/registration, ad creation/management, and public listing flows.
6. Complete a staging migration test before applying any SQL changes to production.
7. Confirm Supabase Auth leaked-password protection is enabled in the live project.
8. Do not merge or deploy until the ad analytics pipeline is judged safe for advertiser billing.
