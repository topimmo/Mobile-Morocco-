import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const helper = read('../supabase/functions/_shared/rate-limit.ts');
const preview = read('../supabase/functions/merchant-preview/index.ts');
const invite = read('../supabase/functions/invite-merchant-owner/index.ts');
const migration = read('../supabase/migrations/20261226135953_edge_function_rate_limit_rpc.sql');
const ipMigration = read('../supabase/migrations/20261226140516_edge_rate_limit_trusted_ip_forwarding.sql');
const media = read('../supabase/functions/media-review/index.ts');
const deleteUser = read('../supabase/functions/admin-delete-user/index.ts');

test('Edge rate limiter trusts only the Cloudflare client IP and uses the salted server RPC', () => {
  assert.match(helper, /cf-connecting-ip/);
  assert.match(helper, /consume_edge_function_rate_limit/);
  assert.match(helper, /trusted_client_ip_unavailable/);
  assert.doesNotMatch(helper, /x-forwarded-for/);
  for (const source of [preview, invite, media, deleteUser]) assert.match(source, /x-mm-client-ip/);
});

test('merchant preview is limited before token lookup and returns Retry-After', () => {
  assert.match(preview, /scope: "merchant_preview"/);
  assert.match(preview, /maxRequests: 30/);
  assert.match(preview, /windowSeconds: 600/);
  assert.match(preview, /rate_limit_exceeded/);
  assert.match(preview, /Retry-After/);
  assert.ok(preview.indexOf('const rateLimit = await enforceEdgeRateLimit') < preview.indexOf('from("merchant_prospects")'));
});

test('merchant invitations have IP and token-specific limits', () => {
  assert.match(invite, /scope: "invite_merchant_owner"/);
  assert.match(invite, /maxRequests: 5/);
  assert.match(invite, /windowSeconds: 600/);
  assert.match(invite, /invite_merchant_owner_token:/);
  assert.match(invite, /maxRequests: 3/);
  assert.match(invite, /windowSeconds: 3600/);
  assert.match(invite, /Retry-After/);
});

test('only service_role can execute the public rate-limit RPC', () => {
  assert.match(migration, /security definer/i);
  assert.match(migration, /revoke all on function public\.consume_edge_function_rate_limit[\s\S]*from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.consume_edge_function_rate_limit[\s\S]*to service_role/i);
});

test('authenticated media review and admin deletion endpoints are rate limited', () => {
  assert.match(media, /scope:"media_review"/);
  assert.match(media, /maxRequests:20/);
  assert.match(media, /windowSeconds:600/);
  assert.match(deleteUser, /scope: "admin_delete_user"/);
  assert.match(deleteUser, /maxRequests: 5/);
  assert.match(deleteUser, /windowSeconds: 3600/);
  assert.match(deleteUser, /rate_limit_exceeded/);
});

test('rate-limit RPC restores the trusted forwarded client IP before consuming the salted bucket', () => {
  assert.match(ipMigration, /x-mm-client-ip/);
  assert.match(ipMigration, /set_config\(/);
  assert.match(ipMigration, /private\.consume_public_write_limit/);
  assert.match(ipMigration, /revoke all on function public\.consume_edge_function_rate_limit/i);
});
