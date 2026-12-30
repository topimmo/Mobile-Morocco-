# Mobile Morocco — Application

This directory contains the active Mobile Morocco web application.

## Stack
- React 18 + TypeScript
- Vite 6
- React Router
- Tailwind CSS
- Supabase (PostgreSQL, Auth, Storage)
- Package manager: pnpm (`pnpm@10.16.1` declared in `package.json`)

## Local development
Run from this directory:

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm run dev
```

## Validation
```bash
pnpm run typecheck
pnpm run build
pnpm run test:e2e
```

`pnpm run build` runs TypeScript checking, the Node contract test suites, Vite production bundling, and static prerendering. `sitemap.xml` is served dynamically by `/api/sitemap` through `vercel.json` rewrites (no partial static sitemap is emitted).

The E2E suite uses Playwright (`pnpm exec playwright install chromium` on a fresh machine). A successful typecheck or build does not prove that real signup, payment, or role-based journeys have passed.

## Environment
Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for local development and builds (copy variable names from `.env.example` into a local untracked `.env`). Never commit real service-role credentials or server secrets.

The app-level `.npmrc` enables `legacy-peer-deps` for compatibility with the React 18 dependency graph, and `app/pnpm-workspace.yaml` enforces a minimum package release age. Regenerate `app/pnpm-lock.yaml` with pnpm before changing dependency settings.

## Deployment
Vercel uses this directory as its project root:
- Install: `pnpm install --frozen-lockfile`
- Build: `pnpm run build`
- Output: `dist`

A successful build does not verify Supabase permissions, email delivery, payment review, or production account flows; those require separate controlled tests.
