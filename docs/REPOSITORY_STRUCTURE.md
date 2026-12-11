# Repository structure and maintenance guide

## Current layout

```text
Mobile-Morocco-/
├── artifacts/                  # Workspace applications/artifacts
├── lib/                        # Shared workspace packages
│   ├── db/                     # Shared database package
│   ├── api-client-react/       # React API client package
│   └── api-zod/                # Shared API validation schemas
├── scripts/                    # Workspace-level scripts
├── .migration-backup/           # ACTIVE WEB APP; Vercel Root Directory
│   ├── public/                  # Static assets
│   ├── src/                     # React + TypeScript application
│   ├── scripts/                 # App-specific maintenance/deployment scripts
│   ├── supabase/
│   │   ├── migrations/          # Ordered database migrations
│   │   └── tests/               # SQL regression tests
│   ├── docs/                    # Application and security documentation
│   ├── package.json             # Web app scripts and dependencies
│   ├── vite.config.ts           # Vite application configuration
│   └── vercel.json              # SPA rewrites and response headers
├── pnpm-workspace.yaml          # Root workspace package discovery
├── pnpm-lock.yaml               # Root workspace lockfile
├── package.json                 # Root workspace scripts
├── tsconfig.json                # Root TypeScript references
└── docs/
    └── REPOSITORY_STRUCTURE.md  # This guide
```

> The exact contents of `.migration-backup/` are production-relevant. Despite its historical name, it is the active app folder used by Vercel. Do not move, rename, or replace it as a cleanup task.

## Ownership boundaries

| Area | Responsibility | Change rule |
|---|---|---|
| `artifacts/` | Workspace apps/artifacts | Keep package boundaries and workspace references intact. |
| `lib/` | Reusable workspace packages | Avoid importing app-only code into shared libraries. |
| root configuration | pnpm workspace and TypeScript orchestration | Keep lockfile, workspace globs, and TS references synchronized. |
| `.migration-backup/src/` | Deployed web client | Organize by feature/domain; preserve import aliases and route behavior. |
| `.migration-backup/supabase/migrations/` | Database schema evolution | Never reorder or rewrite already-applied migrations. Add new timestamped migrations. |
| `.migration-backup/supabase/tests/` | Database regression checks | Keep tests isolated and independent of live user data. |
| `.migration-backup/public/` | Static assets | Keep referenced filenames and paths stable. |
| `.migration-backup/docs/` | App documentation | Group security, operations, and product documentation by topic. |

## Recommended application source organization

Use this as a target convention for future additions, not as permission to move existing files without checking imports:

- `src/app/` — app bootstrap, providers, and route composition.
- `src/features/<feature>/` — feature-specific pages, components, hooks, and state.
- `src/components/ui/` — reusable presentational primitives.
- `src/hooks/` — cross-feature hooks only.
- `src/lib/` — shared client utilities and integrations.
- `src/services/` — API and domain service functions.
- `src/types/` — shared TypeScript types.
- `src/i18n/` or the existing translation directory — locale resources.
- `src/assets/` — imported images, icons, and fonts.

Before moving an existing module, update every import, route lazy-load, test reference, alias, and build configuration, then run typecheck, lint, build, and E2E tests.

## Cleanup rules

1. Do not delete files solely because they look generated, old, duplicated, or unused. Confirm references and build/runtime use first.
2. Do not move the active Vercel root directory without a coordinated Vercel configuration change and a verified preview.
3. Keep only one authoritative lockfile per package-manager boundary. The repository root is a pnpm workspace; the web app has its own package manifest and deployment context.
4. Keep environment files, credentials, build output, caches, coverage, and local editor state out of Git.
5. Keep Supabase migrations append-only once applied. Do not edit production migration history as part of file organization.
6. Keep tests, scripts, and docs close to the package/application they serve.
7. Prefer small, reviewable commits over broad file moves.

## Validation checklist

From `.migration-backup/` run:

```bash
npm run typecheck
npm run lint
npm run build
npm run test:e2e
```

Run the SQL regression suite only against a disposable test database with the required fixtures. Do not run destructive or load tests against production without explicit approval.

At the repository root, use pnpm for workspace commands and verify that TypeScript project references still resolve.
