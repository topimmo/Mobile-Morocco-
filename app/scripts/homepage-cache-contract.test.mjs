import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('shared homepage endpoint caches public reads on CDN and leaves ads uncached', () => {
  const api = read('../api/public-home.ts');
  assert.match(api, /s-maxage=30, stale-while-revalidate=120/);
  assert.match(api, /Vercel-CDN-Cache-Control/);
  assert.match(api, /Prefer: 'count=exact'/);
  assert.doesNotMatch(api, /getActiveBanner|ad_campaigns/);
  assert.match(api, /if \(items\.error \|\| services\.error \|\| stores\.error\)/);
});

test('homepage tries shared API first and keeps direct Supabase fallback', () => {
  const home = read('../src/components/pages/HomePage.tsx');
  assert.match(home, /fetch\('\/api\/public-home'/);
  assert.match(home, /\(await fetchViaSharedApi\(\)\) \|\| \(await fetchDirectFromSupabase\(\)\)/);
  assert.match(home, /contentType\.includes\('application\/json'\)/);
});

test('serverless functions run in Dublin next to Supabase eu-west-1 and health endpoint is uncached', () => {
  const config = JSON.parse(read('../vercel.json'));
  assert.deepEqual(config.functions?.['api/*.ts']?.regions, ['dub1']);
  const health = read('../api/health.ts');
  assert.match(health, /'Cache-Control', 'no-store'/);
  assert.match(health, /status\(ok \? 200 : 503\)/);
});
