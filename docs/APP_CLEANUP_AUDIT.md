# Application cleanup audit

## Scope

This pass is intentionally limited to confirmed, low-risk cleanup in the active application under `.migration-backup/`. No route, page, business workflow, database migration, production environment variable, or Vercel root setting was changed.

## Changes made

- Removed the obsolete `TEMPO` host/allowed-host branch from `vite.config.ts`; the Vite server now uses its normal defaults.
- Removed the unused `tempo-devtools` development dependency from `package.json` and its direct package entry from the npm lockfile.
- Removed the two Tempo-specific setup comments from `.env.example`; environment configuration guidance now refers generically to the hosting provider.
- Deleted `src/services/apiClient.ts`, which was a zero-byte placeholder. A repository code search found no imports or references to that module.
- Removed three legacy components with no active import/reference matches in repository code search: `src/components/AdBanner.tsx`, `src/components/LocationSelector.tsx`, and `src/components/AdvancedLocationSelector.tsx`. The newer ads module is used by current pages; these root-level/legacy components were not referenced.

## Findings deliberately not changed

- The source tree contains multiple components with similar names in different folders (for example, `components/Footer.tsx` and `components/layout/Footer.tsx`, and `components/AdBanner.tsx` and `components/ads/AdBanner.tsx`). Some are demonstrably used by different pages/layouts. They were not merged or moved based on filename similarity alone.
- `tsconfig.json` excludes several service files and legacy paths. These exclusions need a dependency-aware review before changing; imported modules can still enter a TypeScript program even when excluded from root file discovery.
- The repository contains zero-byte backend scaffolding files. They were retained because their intended role and deployment ownership have not yet been established.
- Historical Tempo references in archived troubleshooting documentation were retained as historical records, not active runtime configuration.

## Validation status

- Confirmed the app manifest and lockfile both parse as JSON.
- Confirmed `tempo-devtools` is absent from the app manifest and the lockfile's direct root dependency map.
- Confirmed the active Vite configuration no longer contains a Tempo condition.
- Confirmed the empty `apiClient.ts` file and the three unreferenced legacy components are absent from the branch.
- Typecheck, lint, production build, browser E2E, and load tests have not been run in this pass. Do not treat this cleanup as proof that the application has passed those checks.
