# Mobile Morocco

Mobile Morocco is a Morocco-focused marketplace for phones, computers, accessories, repair services, stores, and related professional services.

## Repository layout

This repository currently contains a workspace layer and the deployed web application:

- `artifacts/` — workspace applications and artifacts.
- `lib/` — shared workspace libraries (including database and API packages).
- `scripts/` — workspace-level developer scripts.
- `.migration-backup/` — the active Mobile Morocco web application. **This is the configured Vercel Root Directory and must not be renamed or moved without updating and verifying the Vercel project configuration.**
- `pnpm-workspace.yaml`, `pnpm-lock.yaml`, and the root `package.json` — workspace package management and orchestration.
- `tsconfig.json` — root TypeScript project references.

The folder name `.migration-backup` is historical. It is not an unused backup: it contains the production application source, Vite configuration, Supabase migrations, tests, and deployment configuration.

For a more detailed map and safe maintenance rules, see [Repository structure](docs/REPOSITORY_STRUCTURE.md).

## Run the web application locally

The web app has its own package manifest:

```bash
cd .migration-backup
npm install
npm run dev
```

## Validate the web application

From `.migration-backup/`:

```bash
npm run typecheck
npm run lint
npm run build
```

End-to-end tests are available through `npm run test:e2e`. Load-test scripts are available through `npm run test:load`; use only an authorized non-production target unless a production test has been explicitly approved and safely scheduled.

Do not treat a successful Vercel deployment as proof that database permissions, authentication flows, or end-to-end behavior have passed.

## Workspace commands

The repository root uses pnpm workspaces. Use pnpm for root workspace operations; do not run npm install at the repository root.

## Environment and secrets

- Keep real environment files out of Git.
- Use `.env.example` files for documented variable names only; never commit credentials or service-role keys.
- Client-side variables prefixed with `VITE_` are public at build time. Never place private credentials in them.
- Keep production database changes in reviewed migrations and apply them only through the approved rollout process.

## Change policy

- Preserve the configured Vercel Root Directory until a deliberate migration is planned and verified.
- Do not delete or relocate application, Supabase, or workspace files based only on their names.
- Make structural changes in a separate branch and review the diff before merging.
- Run the relevant typecheck, lint, build, and regression tests before deployment.
