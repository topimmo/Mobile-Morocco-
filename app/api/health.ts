/**
 * External uptime-monitoring endpoint (point UptimeRobot / Better Stack here with keyword check).
 * Checks both function availability and a 1-row public database read. Never cached.
 */
export default async function handler(_req: any, res: any) {
  const started = Date.now();
  const baseUrl = process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (!baseUrl || !key) {
    res.status(503).json({ ok: false, database: 'not_configured', latencyMs: Date.now() - started });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const response = await fetch(`${baseUrl}/rest/v1/categories?select=id&limit=1`, {
      method: 'GET',
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: controller.signal,
    });
    const ok = response.ok;
    res.status(ok ? 200 : 503).json({ ok, database: ok ? 'up' : 'error', latencyMs: Date.now() - started });
  } catch {
    res.status(503).json({ ok: false, database: 'unreachable', latencyMs: Date.now() - started });
  } finally {
    clearTimeout(timeout);
  }
}
