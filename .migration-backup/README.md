# Mobile Morocco — Application

The production web application source currently lives in this directory.

## Stack

- React 18 + TypeScript
- Vite 6
- React Router
- Tailwind CSS
- Supabase (PostgreSQL, Auth, Storage)

## Local development

Run these commands from this directory:

```bash
npm ci
npm run dev
```

## Validation

```bash
npm run typecheck
npm run build
```

Browser end-to-end tests are available separately:

```bash
npm run test:e2e
```

The E2E suite requires the matching Playwright browser binaries. Do not treat a successful typecheck or build as proof that real signup, payment, or role-based journeys have passed.

## Environment

Copy `.env.example` to `.env` and configure the public Supabase URL and anon key for local development. Never commit real credentials or service-role keys.

## Repository layout

The repository root also contains a separate pnpm workspace for shared libraries, artifacts, and scripts. It is not a second copy of this Vite application. Keep application commands and its npm lockfile scoped to this directory unless the repository is deliberately restructured.

The directory name is retained for deployment compatibility; despite its historical name, this is the active application source, not a disposable backup. Before changing the Vercel Root Directory or moving this folder, verify the existing project settings and deployment configuration.

## Deployment notes

- Keep the Vercel build root aligned with this application's `package.json` and `vercel.json`.
- Confirm environment variables in the hosting dashboard.
- A successful local build does not verify Supabase permissions, email delivery, payment review, or production account flows; those require separate controlled tests.
