# Kimi Archive Reference Review — Mobile Morocco

Date: 2026-12-30

## Decision

Use the Kimi archive as a visual and interaction reference only. Do not copy its application architecture, local-storage data model, mock listings, authentication assumptions, or dependency set into Mobile Morocco.

## Existing Mobile Morocco capabilities verified on main

- The application already uses React, TypeScript, Tailwind CSS, Radix UI primitives, Lucide icons, React Hook Form, Zod, Embla Carousel, Supabase, and Vercel Analytics.
- Product/listing cards already exist in `app/src/components/cards/ListingCard.tsx` and `app/src/components/ProductCard.tsx`.
- Product comparison already exists in `app/src/components/ProductComparison.tsx` and is limited to three products.
- The repair directory already exists in `app/src/components/pages/RepairShopsPage.tsx`, with city/neighborhood filtering, specialty filters, owner-confirmation status, image fallback, and contact actions.
- The homepage already has a repair-shop section in `app/src/components/pages/HomePage.tsx`, but its card markup is duplicated rather than shared with the directory page.

## Safe reuse decisions

1. Do not add a second UI framework or duplicate carousel, form, validation, icon, or chart libraries.
2. Keep Supabase as the source of truth for listings, shops, users, moderation, and permissions.
3. Preserve the current three-item comparison behavior and existing product identifiers.
4. Keep owner-confirmation safeguards: do not expose phone, WhatsApp, or website contact details for unconfirmed directory entries.
5. Reuse existing image loading, real-photo filtering, and responsive card primitives. Do not add mock content or generic brand placeholders.
6. Treat Kimi's clean card proportions, restrained badges, predictable spacing, and mobile-first layouts as design references—not as code to transplant.

## Implementation sequence

### A. Repair-shop presentation consistency
- Extract a shared repair-shop card presentation component only after confirming all data and language requirements.
- Use it in both the homepage and repair directory.
- Preserve RTL direction, owner-confirmation notice, contact visibility rules, specialty tags, and map links.
- Keep the homepage's featured limit and the directory's grouping/filtering behavior unchanged.

### B. Listing cards and galleries
- Audit actual usages of `ListingCard` and `ProductCard` before consolidating anything.
- Standardize image aspect ratios, fallback states, price/condition hierarchy, and action placement without changing navigation or comparison payloads.
- Avoid a broad card rewrite until all category variants have been checked.

### C. Search and comparison
- Reuse the current search and comparison contexts.
- Verify Arabic/French normalization, city filters, maximum-three comparison, and device-type separation.
- Do not introduce a new search engine or remote service as part of a visual-only change.

### D. Performance and accessibility
- Prefer existing dependencies and native browser lazy loading.
- Measure bundle and image behavior before adding packages.
- Check keyboard focus, accessible labels, RTL layouts, and small-screen overflow.

## Validation required before production

- Run `pnpm install --frozen-lockfile` in `app/`.
- Run `pnpm typecheck`, `pnpm lint`, and `pnpm build`.
- Run the existing repair directory, homepage repair-card navigation, mobile layout, and security contract tests.
- Manually inspect Arabic and French on mobile and desktop.
- Verify that real Supabase data, moderation, contact privacy, and comparison remain intact.
- Deploy to Vercel Preview and inspect it before any production promotion.

## Scope boundary

This review does not authorize schema changes, RLS changes, authentication changes, dependency upgrades, deletion of existing components, or production deployment. Those require their own evidence and validation.

## Execution update — 2026-12-30

### Completed on `main`
- Added `src/components/cards/RepairShopCard.tsx` as the shared responsive card.
- Reused it on the homepage and repair directory.
- Preserved owner-confirmation gating for phone, WhatsApp, and website fields in the directory data mapping.
- Preserved phone and WhatsApp counter RPC callbacks in the directory.
- Centralized safe external website URL handling, map links, lazy-loaded image display, no-image fallback, specialties, status labels, and RTL alignment.
- Exported the component from the cards barrel.
- Extended the existing repair-directory contract test to cover shared-card reuse and its presentation/security affordances.
- Removed duplicated map/contact-link rendering from the directory and cleaned imports.

### Validation status
- Source and test references were re-fetched from GitHub after the changes.
- A Vercel deployment was created for commit `e7bde2e598df16dcf1e6d4bc6406285903c9275a`, but Vercel currently reports it as `QUEUED`. Build/test success and production readiness are therefore not yet confirmed.
- No Supabase schema, RLS policy, authentication, moderation workflow, or dependency changes were made.


### Catalog card consistency — 2026-12-30
- Standardized both regular and featured listing-card image containers to a 4:3 ratio at mobile and desktop widths.
- Kept the existing listing-card component shared by the phone, computer, and parts category pages; preserved listing routes, favorite actions, contact actions, and the existing comparison payload.
- Updated the mobile layout contract test to assert the same ratio for both card variants and to reject the former square mobile ratio.
- No mock ProductCard migration was performed: the root-level legacy ProductCard is tied to mock product data and is not the Supabase-backed category card used by the live catalog.
- Validation is still pending on the latest Vercel production build; do not treat this as confirmed until the build and tests finish successfully.


### Store-card media consistency — 2026-12-30
- Store product previews now use a consistent 4:3 image frame on all screen sizes, with lazy loading and an explicit unavailable-image fallback.
- Store logo/avatar presentation remains square and unchanged; store profile navigation, owner-confirmation labels, real-photo-only product selection, and contact privacy behavior remain unchanged.
- Updated the store-directory contract test to cover the preview frame and fallback.

### Build verification correction — 2026-12-30
- The first deployment after the listing ratio change exposed two test-harness errors: the new ratio test used over-escaped regular expressions, and the repair-card contract test referenced the homepage source without loading it.
- Both test issues were corrected. The failed deployment was not promoted or reported as successful; the latest commit triggers a fresh production-target build for verification.
