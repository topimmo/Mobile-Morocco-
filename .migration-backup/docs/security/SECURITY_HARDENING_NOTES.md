# Security hardening notes

## Changes in this branch

- `job_applications` updates retain the authenticated table grant needed by the existing admin ALL policy. A BEFORE UPDATE guard trigger protects identity/content fields and permits job owners to accept/reject pending applications and applicants to withdraw their own pending applications. Admin and trusted service_role/Postgres operations retain privileged behavior.
- Storage uploads are constrained to the uploader UUID as the first path segment. Store image uploads additionally validate ownership of the referenced store. Public image SELECT policies remain. Legacy Storage owner metadata is considered for delete/update compatibility; new writes use owner_id.
- Public analytics RPCs retain their existing narrow allowlists and are throttled by scope, target and client identity. All item/store/shop/service/listing counter wrappers delegate to the throttled bump_counter function. Review submissions are limited to 3 per store per hour per client identity; reviewer_phone is normalized and validated to 8–15 digits. Ad events are limited to 40 per campaign/event type per minute. Counter calls are limited to 30 views or 10 contact events per target/type per minute. These limits reduce casual abuse but are not a billing-grade proof of unique human impressions/clicks.
- Advertiser UPDATE requests can no longer directly change ads.impressions or ads.clicks; the database trigger reserves these metrics for the rate-limited analytics RPCs. The frontend update helper also omits these fields.
- Rate-limit buckets store a salted hash, not a raw IP address, and old buckets are opportunistically deleted after 48 hours. New ad_events rows have ip_address cleared by the trigger; existing historical values are not deleted by this migration.
- Anonymous execution of owns_store is revoked; authenticated callers retain execution for existing RLS policies.
- Claude-BugHunter installer pins an upstream commit and installs Agent Skills for Codex without changing shell startup files.

## Important limitations and rollout steps

- Cloudflare cf-connecting-ip is preferred. If absent, the limiter falls back to authenticated user ID or User-Agent/client info. User-Agent is spoofable, so this fallback is best-effort. Confirm the trusted request headers in Supabase before production rollout.
- The seven public counter RPC endpoints remain callable by anon/authenticated intentionally because public pages call them. They still run as SECURITY DEFINER and will remain visible to the Supabase linter; their bodies must stay narrowly allowlisted and rate-limited. owns_store is different: anonymous EXECUTE is revoked. Do not interpret the remaining lint warnings as fixed or remove the counter RPCs without replacing the public analytics path.
- auth_leaked_password_protection remains disabled in the live Auth configuration. Enable it in Supabase Dashboard > Authentication > Settings > Password Security after reviewing the user experience. This branch does not change live Auth configuration.
- No migration in this branch has been applied to production. First apply on a disposable Supabase branch/staging project and validate registration/login for all five account types, image uploads, listing counters, reviews (including invalid/valid reviewer_phone), campaign analytics, admin moderation, and service-role jobs. The current regression SQL still requires suitable existing test users and an approved item; it is not fixture-independent.
- Browser/E2E and load tests have not yet been run against this branch. Vercel READY confirms deployment completion only; it does not validate database migrations or runtime permissions.

## Findings intentionally deferred

- The 97 multiple-permissive-policy performance warnings need table-by-table policy equivalence review before consolidation. PostgreSQL combines permissive policies with OR; a careless merge can widen or narrow access. No policy consolidation is included in this security patch.
- The 43 currently-unused indexes are retained. Reassess only after representative production query statistics exist; removing them now may regress future workloads.
- Leaked-password protection is disabled in the live Auth configuration. The available project connector cannot change this Auth setting; enable it in Supabase Dashboard → Authentication → Settings → Password Security. Supabase documents that this feature is available on Pro and above: https://supabase.com/docs/guides/auth/password-security.
- Verify that cf-connecting-ip is injected by the trusted edge and cannot be supplied by clients in the deployed request path. If it is absent, the User-Agent fallback is spoofable and does not provide strong per-person abuse resistance.
