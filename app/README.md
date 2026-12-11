# Mobile Morocco — Application

This directory contains the active Mobile Morocco web application.

## Stack
- React 18 + TypeScript
- Vite 6
- React Router
- Tailwind CSS
- Supabase (PostgreSQL, Auth, Storage)

## Local development
Run from this directory:

```bash
npm ci
npm run dev
```

## Validation
```bash
npm run typecheck
npm run build
npm run test:e2e
```

The E2E suite requires the matching Playwright browser binaries. A successful typecheck or build does not prove that real signup, payment, or role-based journeys have passed.

## Environment
Copy `.env.example` to `.env` and configure the public Supabase URL and anon key for local development. Never commit real credentials or service-role keys.

## Repository layout
The repository root contains a separate pnpm workspace for shared libraries, artifacts, and scripts. It is not a second copy of this application. Keep this app's npm lockfile and commands scoped to `app/`; use the root pnpm workspace only for its declared packages. The app-level `.npmrc` enables `legacy-peer-deps` so clean installs use the same peer-resolution mode as the existing React 18 lockfile; regenerate the lockfile before changing that setting.

Supabase migrations and security regression tests are maintained in the repository-level `supabase/` directory. Review migration history before applying any migration to a live project.

## Deployment
Vercel uses this directory as its project root:
- Install: `npm ci`
- Build: `npm run build`
- Output: `dist`

Keep Vercel's root directory and these commands aligned. A successful build does not verify Supabase permissions, email delivery, payment review, or production account flows; those require separate controlled tests.
