# Security hardening notes

## Current production verification — 2026-12-29

This section records read-only checks against Supabase project `mobile` (`xijqpcpsalqgnwbqvpho`). It supersedes the older rollout statements below where they conflict.

- Supabase reports the project as `ACTIVE_HEALTHY`.
- The production migration history includes the security hardening migrations for job applications and Storage, public analytics/review rate limits, isolation of public counter wrappers, least-privilege grants, subscription/admin helper isolation, and commercial-ad event hardening. The latest recorded migration at this check is `20261226140516` (`edge_rate_limit_trusted_ip_forwarding`).
- Read-only privilege checks confirm `anon` cannot UPDATE `public.job_applications`; authenticated UPDATE remains granted for the existing RLS/admin workflow. The `aa_guard_job_application_update` trigger is present.
- The `aa_guard_ad_analytics_metrics` trigger is present, protecting advertiser-controlled updates to ad impression/click metrics.
- A live catalog query found no `SECURITY DEFINER` function in the `public` schema executable by `anon`. The public counter entry points are invoker wrappers; their privileged implementations are in `private`. A small set of narrowly scoped private helper functions is intentionally executable by anonymous/authenticated callers for public counters and ad delivery/events. The rate-limit implementation itself is not executable by either role.
- Supabase Security Advisor still reports **Leaked Password Protection Disabled**. This remains an open production Auth setting and has not been changed by this repository work.
- The current Supabase issues response reports 27 unused-index notices. These are informational candidates, not automatic deletion targets. It also reports two private rate-limit tables with RLS enabled and no policies; this is default-deny defense in depth and must not be “fixed” with permissive policies.
- The earlier notes referring to 97 overlapping permissive-policy warnings and 43 unused indexes are historical counts, not current verified counts. The latest issues response did not return the former warning; do not claim historical counts as current.

## Implemented protections

- `job_applications`: a BEFORE UPDATE guard protects identity/content fields and allows only the job owner to accept/reject pending applications or the applicant to withdraw their own pending application. Admin and trusted service-role/Postgres operations retain their intended privileged behavior.
- Storage uploads: item images are constrained to the uploader UUID path. Store image uploads additionally validate ownership of the referenced store. Public image reads are preserved; owner-only update/delete policies replace legacy bucket-wide permissive policies.
- Public analytics: counter operations are allow-listed and rate-limited by scope, target, and client identity. The public RPC wrappers delegate to narrowly scoped private helpers. Limits reduce casual abuse; they are not billing-grade proof of unique human impressions/clicks.
- Reviews: submissions are limited to three per store per hour per client identity; reviewer names and phone values are normalized/validated.
- Ad events: events are rate-limited; newly inserted rows do not persist raw IP addresses. Historical rows are not retroactively deleted by the hardening migration.
- Advertiser updates cannot directly inflate `ads.impressions` or `ads.clicks`; a database trigger reserves these metrics for the controlled analytics path.
- Anonymous execution of `owns_store` is revoked; authenticated callers retain execution for existing RLS policies.

## Remaining verification and follow-up

- **Leaked-password protection:** enable in Supabase Dashboard → Authentication → Settings → Password Security after reviewing the expected sign-in experience. This is an Auth configuration action, not a repository migration; it remains disabled according to the live advisor.
- **Trusted client IP:** the rate limiter prefers Cloudflare `cf-connecting-ip`. If absent, it falls back to authenticated user ID or best-effort client headers such as User-Agent, which can be spoofed. The trusted-header path has not yet been independently verified end-to-end at the deployed edge.
- **Browser and load tests:** the database regression SQL requires suitable test users and an approved item. Full browser/E2E, all-five-account-role workflows, cross-account RLS tests, and load tests have not been completed in this session.
- **Migration source parity:** production migration history is available, but filename/source parity across all historical migrations still needs a separate reconciliation. Do not rewrite migration history or create a baseline by guessing.
- **Unused indexes:** retain until representative query statistics and workload impact justify any removal.
- **Private schema:** keep `private` out of the Supabase Data API exposed-schema list. Schema USAGE grants alone are not proof that the schema is exposed through PostgREST; verify the project API configuration separately.

## Safety constraints

- No production database, migration, user data, Auth setting, RLS policy, Storage policy, or Vercel Firewall setting was changed during the verification recorded above.
- Do not apply further schema changes until a restorable backup exists and the exact migration state/source parity has been reconciled.
