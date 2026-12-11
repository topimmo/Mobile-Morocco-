# Mobile Morocco

The repository contains the production marketplace application and a separate pnpm workspace for shared packages and supporting artifacts.

## Production application

The active React/Vite application is in `app/`.

```bash
cd app
npm ci
npm run dev
```

Validation commands (run inside `app/`):

```bash
npm run typecheck
npm run build
npm run test:e2e
```

Vercel project root: `app`  
Install command: `npm ci`  
Build command: `npm run build`  
Output directory: `dist`

## Repository workspace

The root `package.json`, `pnpm-workspace.yaml`, and `pnpm-lock.yaml` describe a separate pnpm workspace for `artifacts/*`, `lib/*`, and `scripts`. The production app under `app/` is intentionally not a member of that workspace and retains its own npm lockfile.

Use pnpm for the root workspace and npm from `app/` for the production application. Do not run npm install at the repository root.

## Supabase

Repository-level database migrations and security regression tests are in `supabase/`. Review migration history and the target environment before applying any migration. Production database changes are not performed by application builds.
