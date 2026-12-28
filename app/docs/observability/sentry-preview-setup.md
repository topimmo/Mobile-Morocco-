# Sentry preview-only setup

## Current state

The app does not currently include the Sentry SDK, and no Sentry project/DSN is configured in the Vercel project. The existing Content Security Policy is intentionally restrictive and does not allow the Sentry CDN or ingest endpoints. Do not inject a remote script or weaken CSP as a workaround.

## Safe rollout sequence

1. Create a Sentry project for the browser app (React + Vite).
2. Add the Sentry React SDK through pnpm and commit the generated `app/pnpm-lock.yaml` change in the same branch. Do not hand-edit dependency resolution data.
3. Initialize Sentry before React mounts. Start with `sendDefaultPii: false`, no Session Replay, `tracesSampleRate: 0.05`, and a preview-specific environment name. Redact query strings and avoid attaching user profile fields, emails, phone numbers, listing text, or auth tokens.
4. Add `VITE_SENTRY_DSN` to the Vercel **Preview** environment only. Do not add it to Production until the preview test is accepted.
5. Update the CSP only for the exact Sentry ingest and asset hosts required by the selected Sentry region and SDK delivery method. Keep `script-src` free of `unsafe-inline` and `unsafe-eval`.
6. Trigger a Vercel preview. Verify a controlled test exception and a navigation trace appear in the Sentry project. Then remove the test-only exception and confirm no PII is attached.

## Why this is not enabled in this change

The connected GitHub/Vercel tools can edit source and inspect deployments, but they cannot generate a pnpm lockfile or create/configure a Sentry project. No DSN was supplied. The integration is therefore intentionally not activated until the SDK lockfile and preview-only DSN can be configured safely.

Official setup: https://docs.sentry.io/platforms/javascript/guides/react/
