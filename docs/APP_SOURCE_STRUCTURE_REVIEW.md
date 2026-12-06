# Application source structure review

## Active application root

The production application is located in `.migration-backup/`. This directory is the configured Vercel Root Directory and must remain in place unless the Vercel project configuration and deployment process are intentionally migrated together.

## Current source layout

The active `src/` tree contains 262 tracked files at this review point:

| Area | Files | Responsibility |
|---|---:|---|
| `(src root)` | 4 | Application entry points and global styles |
| `components` | 157 | UI, pages, layouts, dashboards and reusable widgets |
| `config` | 2 | Application configuration |
| `contexts` | 5 | Shared React context/state |
| `data` | 3 | Static or seed data |
| `hooks` | 6 | Reusable React hooks |
| `lib` | 24 | Client and integration helpers |
| `locales` | 2 | Localization resources |
| `models` | 1 | Domain model definitions |
| `services` | 12 | Data access and business services |
| `stories` | 39 | Component stories and examples |
| `types` | 6 | Shared TypeScript types |
| `utils` | 1 | Small shared utilities |

## Structural recommendations

- Keep route-level screens under `components/pages`, shared shell components under `components/layout`, and the existing domain folders such as `ads`, `dashboards`, `cards`, and `search`.
- Keep `components/ui` isolated as the shared primitive/design-system layer. Do not move or rename these files in bulk because many screens may import them.
- Keep data access and business rules in `services`; contexts and hooks should orchestrate state rather than duplicate database operations.
- Avoid creating new top-level folders for concepts already represented by established folders.
- Add an export to a barrel file only when it is genuinely used; do not re-export every component automatically.

## Items requiring a deeper dependency review

- `tsconfig.json` excludes a set of service modules (including product, store, technician, review, report, ads, and subscription services). This is not proof that the files are unused: imported files may still be compiled through dependency traversal. Each exclusion should be checked against the app's import graph and build behavior before changing it.
- The repository has a `tempo.config.json` file and a `.replit` configuration. They were retained because the available repository search did not establish whether any hosted development workflow still consumes them.
- The app contains a sizeable `docs/` archive and backend scaffolding. Historical documents and empty scaffolding were not deleted without ownership and reference checks.
- Components with overlapping names in separate folders were retained where active pages import the newer or folder-scoped implementation.

## Validation and safety

- No source folders were moved or renamed in this review.
- No routes, database migrations, production settings, or data were changed.
- The app README security section was corrected to distinguish documented controls from controls verified in the live Supabase project.
- Typecheck, lint, production build, browser E2E, and load testing remain outstanding. The Vercel check is currently blocked by the account's free deployment/build quota; this is not a passing build result.
