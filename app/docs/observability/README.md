# Observability, search, and quality experiments

This phase is deliberately isolated from production data and production permissions.

## Workstreams

- Sentry: see [preview-only setup](./sentry-preview-setup.md). Activation awaits a Sentry project/DSN and a pnpm-generated SDK lockfile.
- Meilisearch: see [the isolated local lab](../../search-lab/README.md). The index contains synthetic records only.
- Admin UX: the ad list adds page-scoped bulk deactivation. It reuses the existing `ads` update policy; no new role or permission is introduced.
- Image/API baseline: run `pnpm run test:e2e` after building. The performance spec attaches per-route JSON with image transfer sizes and Supabase REST timings. It records measurements rather than choosing an image CDN or rewriting queries before there is evidence.
- Quality: Playwright smoke and semantic accessibility checks are included. Axe-core 4.14.1 is pinned in the pnpm lockfile and runs locally inside Playwright; the checks cover WCAG 2.0/2.1/2.2 A/AA rules and fail on critical violations while attaching all findings for review.

## Commands

```sh
pnpm run test:search-lab
pnpm run typecheck
pnpm run build
pnpm run test:e2e
```

The Meilisearch Docker lab is separate and must be started manually from `app/search-lab`.
