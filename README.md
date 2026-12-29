# Mobile Morocco

The repository contains the production marketplace application and a separate pnpm workspace for shared packages and supporting artifacts.

## Production application

The active React/Vite application is in `app/`.

Use pnpm `10.16.1` (via `corepack enable` or `pnpm/action-setup@v4`):

```bash
cd app
pnpm install --frozen-lockfile
pnpm run dev
```

Validation commands (run inside `app/`):

```bash
pnpm run typecheck
pnpm run lint
pnpm run build
pnpm run test:e2e
```

`pnpm run test:e2e` builds with `--mode test` using the non-secret `.env.test` placeholders and stubs Supabase/Vercel Analytics requests, so it does not require production credentials. Set `E2E_BASE_URL` to run smoke and header checks against a deployed preview URL instead.

Vercel project root: `app`  
Install command: `pnpm install --frozen-lockfile`  
Build command: `pnpm run build`  
Output directory: `dist`  
Node.js version: `22` (with `pnpm` enabled via Corepack or `packageManager` in `app/package.json`)

## Repository workspace

The root `package.json`, `pnpm-workspace.yaml`, and `pnpm-lock.yaml` describe a separate pnpm workspace for `artifacts/*`, `lib/*`, and `scripts`. The production app under `app/` is intentionally not a member of that workspace and retains its own pnpm lockfile (`app/pnpm-lock.yaml`).

Use pnpm for both the root workspace and the production app. Do not run `npm ci` or `npm install` at the repository root, and do not create an npm lockfile inside `app/`.

## Supabase

Repository-level database migrations and security regression tests are in `supabase/`. Review migration history and the target environment before applying any migration. Production database changes are not performed by application builds.
