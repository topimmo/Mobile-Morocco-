# Mobile Morocco

The repository contains the production marketplace application and a separate pnpm workspace for shared packages and supporting artifacts.

## Production application

The active React/Vite application is in `app/`. It is a standalone pnpm package with its own `app/pnpm-lock.yaml` and `packageManager: pnpm@10.16.1` (there is no npm `package-lock.json`).

```bash
cd app
corepack enable
pnpm install --frozen-lockfile
pnpm run dev
```

Validation commands (run inside `app/`):

```bash
pnpm run typecheck
pnpm run build
pnpm run test:e2e
```

Vercel project root: `app`  
Install command: `pnpm install --frozen-lockfile`  
Build command: `pnpm run build`  
Output directory: `dist`

## Repository workspace

The root `package.json`, `pnpm-workspace.yaml`, and `pnpm-lock.yaml` describe a separate pnpm workspace for `artifacts/*`, `lib/*`, and `scripts`. The production app under `app/` is intentionally not a member of that workspace and retains its own pnpm lockfile.

Use pnpm consistently: `app/` for the production app and the repository root only for the declared workspace packages.

## Supabase

Repository-level database migrations and security regression tests are in `supabase/`. Review migration history and the target environment before applying any migration. Production database changes are not performed by application builds.
