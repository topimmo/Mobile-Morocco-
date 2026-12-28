import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const config = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
const headers = config.headers.find(entry => entry.source === '/(.*)')?.headers ?? [];
const value = name => headers.find(header => header.key.toLowerCase() === name.toLowerCase())?.value ?? '';

test('Vercel config defines baseline browser security headers', () => {
  assert.equal(value('X-Frame-Options'), 'SAMEORIGIN');
  assert.equal(value('X-Content-Type-Options'), 'nosniff');
  assert.equal(value('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.match(value('Strict-Transport-Security'), /max-age=\d+/);
  assert.match(value('Permissions-Policy'), /camera=\(\)/);
});

test('Content Security Policy keeps dangerous resource classes restricted', () => {
  const csp = value('Content-Security-Policy');
  assert.ok(csp.includes("default-src 'self'"));
  assert.ok(csp.includes("object-src 'none'"));
  assert.ok(csp.includes("base-uri 'self'"));
  assert.ok(csp.includes("frame-ancestors 'self'"));
  const scriptSrc = csp.split(';').find(part => part.trim().startsWith('script-src')) ?? '';
  assert.ok(scriptSrc, 'script-src directive must exist');
  assert.ok(!scriptSrc.includes("'unsafe-inline'"), 'script-src must not allow unsafe-inline');
  assert.ok(!scriptSrc.includes("'unsafe-eval'"), 'script-src must not allow unsafe-eval');
});
