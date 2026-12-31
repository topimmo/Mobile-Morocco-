/**
 * Shared, CDN-cacheable homepage read endpoint.
 * Runs public read queries once per cache window on Vercel's edge network instead of
 * issuing 4 database queries for every individual visitor's browser.
 * Uses the public anon key so Postgres RLS stays enforced. Never caches ads or private data.
 */

const ITEMS_SELECT = "id,store_id,item_type,title_ar,title_fr,price,price_text,condition,created_at,view_count,city_id,neighborhood_id,neighborhood_custom,phone,images:item_images(image_url),store:stores!inner(id,name_fr,name_ar,store_type,phone,status,directory_verification_status),city:cities(name_fr),neighborhood:neighborhoods(name)";
const SHOPS_SELECT = "id,name_ar,name_fr,description_ar,description_fr,address_fr,phone,directory_verification_status,directory_notice,specialties,lat,lng,city:cities(name_fr),neighborhood:neighborhoods(name),images:shop_images(image_url,is_cover,sort_order)";
const STORES_SELECT = "id,name_ar,name_fr,store_type,address_fr,neighborhood_custom,status,directory_verification_status,rating_avg,rating_count,city:cities(name_fr),neighborhood:neighborhoods(name),images:store_images(image_url,alt_text_ar,alt_text_fr,sort_order,is_cover)";

function parseTotalFromContentRange(range: string | null, fallback: number): number {
  if (range && range.includes('/')) {
    const total = Number(range.split('/')[1]);
    if (Number.isFinite(total)) return total;
  }
  return fallback;
}

function buildRestUrl(baseUrl: string, table: string, select: string, params: Record<string, string>): string {
  const query = new URLSearchParams({ select, ...params });
  return `${baseUrl}/rest/v1/${table}?${query.toString()}`;
}

async function fetchRestTable(
  baseUrl: string,
  key: string,
  table: string,
  select: string,
  params: Record<string, string>,
  limit: number,
) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(buildRestUrl(baseUrl, table, select, params), {
      method: 'GET',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: 'application/json',
        Prefer: 'count=exact',
        Range: `0-${limit - 1}`,
      },
      signal: controller.signal,
    });
    if (!response.ok) {
      const message = `Supabase ${table} read failed (${response.status})`;
      return { data: [], count: 0, error: message };
    }
    const data = await response.json();
    const rows = Array.isArray(data) ? data : [];
    const count = parseTotalFromContentRange(response.headers.get('content-range'), rows.length);
    return { data: rows, count, error: null };
  } catch (error) {
    return { data: [], count: 0, error: error instanceof Error ? error.message : 'Homepage query failed' };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchCategoryCounts(baseUrl: string, key: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(`${baseUrl}/rest/v1/rpc/get_public_homepage_category_counts`, {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: '{}',
      signal: controller.signal,
    });
    if (!response.ok) return { data: [], error: `Category counts RPC failed (${response.status})` };
    const data = await response.json();
    return { data: Array.isArray(data) ? data : [], error: null };
  } catch (error) {
    return { data: [], error: error instanceof Error ? error.message : 'Category counts request failed' };
  } finally {
    clearTimeout(timeout);
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD');
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }

  const baseUrl = process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!baseUrl || !key) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(503).json({ ok: false, error: 'Supabase environment variables are not configured' });
    return;
  }

  const [items, services, stores, categoryCounts] = await Promise.all([
    fetchRestTable(baseUrl, key, 'items', ITEMS_SELECT, {
      status: 'eq.approved',
      'store.status': 'eq.approved',
      'store.directory_verification_status': 'eq.owner_confirmed',
      order: 'created_at.desc',
      limit: '40',
    }, 40),
    fetchRestTable(baseUrl, key, 'repair_shops', SHOPS_SELECT, {
      status: 'eq.approved',
      order: 'created_at.desc',
      limit: '6',
    }, 6),
    fetchRestTable(baseUrl, key, 'stores', STORES_SELECT, {
      status: 'eq.approved',
      order: 'directory_verification_status.asc,created_at.desc',
      limit: '6',
    }, 6),
    fetchCategoryCounts(baseUrl, key),
  ]);

  // Fail open to no-store on upstream failure so the client can use its direct fallback immediately.
  if (items.error || services.error || stores.error) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(503).json({ ok: false, items, services, stores, categoryCounts });
    return;
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');
  res.setHeader('CDN-Cache-Control', 'public, max-age=30');
  res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=30');
  res.status(200).json({
    ok: true,
    cachedWindowSeconds: 30,
    items,
    services,
    stores,
    categoryCounts,
  });
}
