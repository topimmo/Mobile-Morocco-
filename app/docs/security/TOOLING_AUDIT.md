# Code quality and security tooling

This tooling is intentionally additive. It does not change application runtime behavior, Supabase configuration, RLS policies, authentication, or database schema.

## Run from the app directory

```sh
pnpm run lint
pnpm run typecheck
pnpm run quality:knip
pnpm run security:semgrep
pnpm run security:osv
pnpm run security:gitleaks
```

The security commands expect the corresponding CLI to be installed in the local environment or available on PATH:
- Semgrep CLI: https://semgrep.dev/docs/getting-started/
- OSV-Scanner: https://google.github.io/osv-scanner/installation/
- Gitleaks: https://github.com/gitleaks/gitleaks#installing

`quality:knip` uses `pnpm dlx` so Knip runs ephemerally; it is not added to runtime dependencies or the lockfile.

The app is a standalone pnpm workspace under `app/`. Its `pnpm-workspace.yaml` enforces a 7-day minimum release age, and its OSV command scans `app/pnpm-lock.yaml`, not the unrelated repository-root workspace lockfile. Run `pnpm audit --prod` from this directory for the registry advisory check.

## Review rules

1. Treat Knip findings as candidates, not deletion instructions. Dynamic imports, route registration, scripts, Vite configuration, and Supabase Edge Function references can look unused to static analysis.
2. Semgrep's `auto` config is fetched from the Semgrep registry at scan time. Review findings and rule IDs before changing code.
3. OSV-Scanner reports known advisories against the lockfile. Do not upgrade dependencies in bulk; check direct/transitive ownership, breaking changes, and the package-manager lockfile first.
4. Gitleaks scans Git history. Archived documentation may contain historical dummy examples that remain visible in old commits even after they are corrected in the current tree. Verify whether a match is a real credential before taking action. If a real credential is found, revoke/rotate it first; merely deleting the string does not invalidate an exposed secret. Do not paste secret values into issues or logs.
5. These commands are manual/local and do not use GitHub Actions. They are not wired into production build, so a scan finding cannot unexpectedly block or alter a deployment.
6. A clean scan is not proof that the application is secure. Supabase RLS, Edge Function authorization, storage access, and role-specific workflows still require targeted tests.

## Baseline notes

- ESLint, TypeScript, Playwright, and Node's built-in test runner already exist; do not install duplicates.
- The current app TypeScript configuration has `strict: false`. Enabling strict mode globally is deferred until a measured, file-by-file migration is prepared.
- The Semgrep npm `min-release-age` warning on `app/.npmrc` is not applicable: this app uses pnpm, whose seven-day setting belongs in `pnpm-workspace.yaml`. The canonical URL in `index.html` is not an externally fetched script or stylesheet, so the generic missing-integrity rule there is not applicable.
- Keep security scanning separate from production build until the baseline is understood and false positives are triaged.
