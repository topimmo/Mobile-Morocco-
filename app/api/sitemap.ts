const SITE = 'https://www.mobilemorocco.com';
const STATIC_PATHS = [
  '/', '/about', '/contact', '/faq', '/terms', '/privacy', '/sitemap',
  '/phones', '/computers', '/phone-parts', '/spare-parts',
  '/spare-parts/banque', '/computer-parts', '/equipment', '/gaming',
  '/repair/phones', '/repair/computers', '/computer-repair',
  '/services', '/repair-shops', '/stores',
];

function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function urlEntry(path: string, date?: string | null): string {
  const lastmod = date && !Number.isNaN(Date.parse(date)) ? `<lastmod>${new Date(date).toISOString()}</lastmod>` : '';
  return `<url><loc>${xmlEscape(SITE + path)}</loc>${lastmod}</url>`;
}

export default async function handler(_req: any, res: any) {
  const baseUrl = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const entries = STATIC_PATHS.map((path) => urlEntry(path));

  if (baseUrl && anonKey) {
    const headers = { apikey: anonKey, Authorization: `Bearer ${anonKey}` };
    const fetchApprovedRows = async (table: string, select: string, maxRows: number) => {
      const rows: any[] = [];
      for (let offset = 0; offset < maxRows; offset += 1000) {
        const response = await fetch(
          `${baseUrl}/rest/v1/${table}?select=${select}&status=eq.approved&order=created_at.desc&limit=1000`,
          { headers: { ...headers, Range: `${offset}-${Math.min(offset + 999, maxRows - 1)}` } },
        );
        if (!response.ok) break;
        const batch = await response.json();
        if (!Array.isArray(batch) || batch.length === 0) break;
        rows.push(...batch);
        if (batch.length < 1000) break;
      }
      return rows;
    };

    const [itemsResult, storesResult] = await Promise.allSettled([
      fetchApprovedRows('items', 'id,created_at,updated_at', 10000),
      fetchApprovedRows('stores', 'id,slug,created_at,updated_at', 5000),
    ]);
    if (itemsResult.status === 'fulfilled') {
      for (const item of itemsResult.value) {
        if (typeof item.id === 'string' && /^[0-9a-f-]{36}$/i.test(item.id)) entries.push(urlEntry(`/listing/${item.id}`, item.updated_at || item.created_at));
      }
    }
    if (storesResult.status === 'fulfilled') {
      for (const store of storesResult.value) {
        const identifier = typeof store.slug === 'string' && store.slug.length ? store.slug : store.id;
        if (typeof identifier === 'string' && /^[a-z0-9\\u0600-\\u06ff-]{1,120}$/i.test(identifier)) entries.push(urlEntry(`/seller/${encodeURIComponent(identifier)}`, store.updated_at || store.created_at));
      }
    }
  }

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`);
}
