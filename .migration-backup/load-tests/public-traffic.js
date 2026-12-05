import http from 'k6/http';
import { check, sleep } from 'k6';

const baseUrl = (__ENV.BASE_URL || 'http://localhost:4173').replace(/\/$/, '');
const allowProduction = __ENV.ALLOW_PRODUCTION_LOAD_TEST === '1';

if (/mobilemorocco\.com$/i.test(new URL(baseUrl).hostname) && !allowProduction) {
  throw new Error('Refusing to load-test the production domain. Use a preview URL or explicitly set ALLOW_PRODUCTION_LOAD_TEST=1.');
}

export const options = {
  scenarios: {
    public_traffic: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: 250 },
        { duration: '2m', target: 500 },
        { duration: '2m', target: 1000 },
        { duration: '1m', target: 1000 },
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<2500'],
  },
};

const routes = ['/', '/phones', '/repair-shops', '/stores', '/compare'];

export default function () {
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
