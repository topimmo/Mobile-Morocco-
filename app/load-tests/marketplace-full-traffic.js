import http from 'k6/http';
import { check, sleep } from 'k6';

const baseUrl = (__ENV.BASE_URL || 'http://localhost:4173').replace(/\/$/, '');
const supabaseUrl = (__ENV.SUPABASE_URL || '').replace(/\/$/, '');
const supabaseAnonKey = __ENV.SUPABASE_ANON_KEY || '';
const allowProduction = __ENV.ALLOW_PRODUCTION_LOAD_TEST === '1';
const allowSupabaseLoad = __ENV.ALLOW_SUPABASE_LOAD_TEST === '1';

// Safety guards: this scenario hits real read endpoints, so production requires explicit opt-in.
if (/mobilemorocco\.com$/i.test(new URL(baseUrl).hostname) && !allowProduction) {
  throw new Error('Refusing to load-test production pages without ALLOW_PRODUCTION_LOAD_TEST=1.');
}
if (supabaseUrl && !allowSupabaseLoad) {
  throw new Error('Set ALLOW_SUPABASE_LOAD_TEST=1 to allow read-only API load against Supabase (prefer a staging project).');
}
if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY are required for the API read scenario.');
}

const maxVus = Number(__ENV.MAX_VUS || 1000);
const apiThreshold = Number(__ENV.API_P95_MS || 2500);

export const options = {
  scenarios: {
    public_pages: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: Math.round(maxVus * 0.25) },
        { duration: '2m', target: Math.round(maxVus * 0.5) },
        { duration: '2m', target: maxVus },
        { duration: '1m', target: maxVus },
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
      exec: 'pages',
      tags: { scenario_type: 'pages' },
    },
    supabase_public_reads: {
      executor: 'constant-vus',
      vus: Math.max(5, Math.round(maxVus / 10)),
      duration: '8m',
      startTime: '10s',
      exec: 'apiReads',
      tags: { scenario_type: 'api' },
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{scenario_type:pages}': ['p(95)<2500'],
    [`http_req_duration{scenario_type:api}`]: [`p(95)<${apiThreshold}`],
  },
};

const routes = ['/', '/phones', '/repair-shops', '/stores', '/compare'];
const jsonHeaders = {
  apikey: supabaseAnonKey,
  Authorization: `Bearer ${supabaseAnonKey}`,
  'Content-Type': 'application/json',
};

export function pages() {
  const route = routes[Math.floor(Math.random() * routes.length)];
  const response = http.get(`${baseUrl}${route}`, {
    tags: { route },
    redirects: 3,
    timeout: '15s',
  });
  check(response, {
    'public route returns HTTP 200': (r) => r.status === 200,
    'SPA document is returned': (r) => (r.headers['Content-Type'] || '').includes('text/html'),
  });
  sleep(1 + Math.random() * 2);
}

// Read-only requests mirroring a homepage visit. Never sends writes.
export function apiReads() {
  const batch = http.batch([
    ['GET', `${baseUrl}/api/public-home`, null, { headers: { Accept: 'application/json' }, timeout: '15s', tags: { api: 'cached-home' } }],
    ['POST', `${supabaseUrl}/rest/v1/rpc/get_public_homepage_category_counts`, '{}', { headers: jsonHeaders, timeout: '15s', tags: { api: 'rpc-counts' } }],
  ]);
  for (const res of batch) {
    check(res, { 'read endpoint status < 400': (r) => r.status >= 200 && r.status < 400 });
  }
  sleep(1 + Math.random() * 2);
}
