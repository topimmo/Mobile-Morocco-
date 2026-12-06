# Security hardening notes

## Changes in this branch

- `job_applications` updates retain the authenticated table grant needed by the existing admin ALL policy. A BEFORE UPDATE guard trigger protects identity/content fields and permits job owners to accept/reject pending applications and applicants to withdraw their own pending applications. Admin and trusted service_role/Postgres operations retain privileged behavior.
- Storage uploads are constrained to the uploader UUID as the first path segment. Store image uploads additionally validate ownership of the referenced store. Public image SELECT policies remain. Legacy Storage owner metadata is considered for delete/update compatibility; new writes use owner_id.
- Public analytics RPCs retain their existing narrow allowlists and are throttled by scope, target and client identity. All item/store/shop/service/listing counter wrappers delegate to the throttled bump_counter function. Review submissions are limited to 3 per store per hour per client identity. Ad events are limited to 40 per campaign/event type per minute. Counter calls are limited to 30 views or 10 contact events per target/type per minute.
- Advertiser UPDATE requests can no longer directly change ads.impressions or ads.clicks; the database trigger reserves these metrics for the rate-limited analytics RPCs. The frontend update helper also omits these fields.
- Rate-limit buckets store a salted hash, not a raw IP address, and old buckets are opportunistically deleted after 48 hours.
- Anonymous execution of owns_store is revoked; authenticated callers retain execution for existing RLS policies.
- Claude-BugHunter installer pins an upstream commit and installs Agent Skills for Codex without changing shell startup files.

## Important limitations and rollout steps

- Cloudflare cf-connecting-ip is preferred. If absent, the limiter falls back to authenticated user ID or User-Agent/client info. User-Agent is spoofable, so this fallback is best-effort. Confirm the trusted request headers in Supabase before production rollout.
- Public analytics RPCs remain callable by anon/authenticated intentionally because public pages call them. Supabase SECURITY DEFINER lint warnings may remain for these intended public endpoints; access is bounded by the rate limiter.
- auth_leaked_password_protection remains disabled in the live Auth configuration. Enable it in Supabase Dashboard > Authentication > Settings > Password Security after reviewing the user experience. This branch does not change live Auth configuration.
- No migration in this branch has been applied to production. First apply on a disposable Supabase branch/staging project and validate registration/login for all five account types, image uploads, listing counters, reviews, campaign analytics, admin moderation, and service-role jobs.
- Browser/E2E and load tests have not yet been run against this branch. Vercel READY confirms deployment completion only; it does not validate database migrations or runtime permissions.