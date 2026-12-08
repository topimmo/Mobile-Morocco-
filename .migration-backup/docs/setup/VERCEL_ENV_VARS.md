# Vercel Environment Variables Setup

## Required Environment Variables

These MUST be set in Vercel for the application to work:

### 1. VITE_SUPABASE_URL
- **Description**: Your Supabase project URL
- **Example**: `https://xxxxxxxxxxx.supabase.co`
- **Where to find**: Supabase Dashboard → Settings → API → Project URL
- **Environment**: Production, Preview, Development

### 2. VITE_SUPABASE_ANON_KEY
- **Description**: Your Supabase anonymous/public key
- **Example**: Supabase publishable/anon key
- **Where to find**: Supabase Dashboard → Settings → API
- **Environment**: Production, Preview, Development

---

## Optional Public Environment Variables

### Application Settings

- `VITE_APP_ENV`: application mode (default: `production`)
- `VITE_BASE_URL`: application base path (default: `/`)
- `VITE_ADMIN_ADS_EMAIL`: public contact address for ad requests
- `VITE_FROM_EMAIL`: public sender label/address only; not an authentication secret

**Important:** Every `VITE_*` variable is embedded in the browser bundle. Treat it as public. Do not add Resend API keys, Supabase service-role keys, passwords, or other private credentials with the `VITE_` prefix.

## Server-side email secrets

There is currently no verified Resend API integration in the frontend source. Do not configure a Resend key in a `VITE_*` variable. If server-side email delivery is introduced, implement it through a Supabase Edge Function or another trusted server endpoint and read `RESEND_API_KEY` from that server's secret store. Never return the key to the browser.

## Automatic Environment Variables

Vercel and GitHub Actions provide certain environment variables automatically.

- `VERCEL_GIT_COMMIT_SHA`: commit SHA provided by Vercel.
- `GITHUB_SHA`: commit SHA provided by GitHub Actions.

## How to Set in Vercel

1. Open the Vercel project dashboard.
2. Go to **Settings → Environment Variables**.
3. Add only the public Supabase URL/key and the optional public application settings above.
4. Keep private credentials in server-side secret stores only.
5. Redeploy after changing build-time environment variables.

## Security Checklist

- [ ] No secret uses the `VITE_` prefix.
- [ ] No real credentials are committed to Git.
- [ ] Supabase RLS policies protect all exposed data.
- [ ] Any future email-sending endpoint authenticates and rate-limits requests.
- [ ] Server-side secrets are never returned in API responses or browser bundles.
