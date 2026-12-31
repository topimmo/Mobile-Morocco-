# Public traffic load test

This k6 scenario exercises the public Vercel delivery layer and SPA routes with up to 1,000 concurrent virtual users. It does **not** authenticate users or measure Supabase database write capacity.

## Run against a preview deployment

```bash
k6 run -e BASE_URL=https://YOUR-VERCEL-PREVIEW-URL load-tests/public-traffic.js
```

The test ramps to 250, 500, then 1,000 virtual users, holds 1,000 users for one minute, and ramps down. It checks HTTP status, SPA document delivery, failed-request rate, and p95 response time.

## Production safety

Production traffic tests are blocked by default. Only run against production with explicit operational approval and:

```bash
k6 run -e BASE_URL=https://www.mobilemorocco.com -e ALLOW_PRODUCTION_LOAD_TEST=1 load-tests/public-traffic.js
```

Run this during a planned window and monitor Vercel usage, Supabase health, and error rates. Passing this test demonstrates public-route delivery under the tested conditions; it is not proof that authenticated database-heavy workflows can sustain 1,000 concurrent users.


## Full marketplace traffic test (pages + API reads)

`marketplace-full-traffic.js` adds a concurrent read-only API scenario on top of SPA page delivery:

```bash
k6 run -e BASE_URL=https://YOUR-PREVIEW-URL \
  -e SUPABASE_URL=https://YOUR-STAGING-REF.supabase.co \
  -e SUPABASE_ANON_KEY=YOUR_ANON_KEY \
  -e ALLOW_SUPABASE_LOAD_TEST=1 \
  -e MAX_VUS=1000 \
  load-tests/marketplace-full-traffic.js
```

Keep `ALLOW_PRODUCTION_LOAD_TEST=1` and `ALLOW_SUPABASE_LOAD_TEST=1` unset for normal runs. Run against a staging database first; only schedule a production window after checking Supabase compute/connection metrics and Vercel Firewall 429 logs.
