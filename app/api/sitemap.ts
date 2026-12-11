const SITE = 'https://www.mobilemorocco.com';
const STATIC_PATHS = [
  '/', '/about', '/contact', '/faq', '/terms', '/privacy',
  '/phones', '/computers', '/phone-parts', '/spare-parts',
  '/spare-parts/banque', '/computer-parts', '/equipment',
  '/repair/phones', '/services', '/repair-shops', '/stores',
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
    const [itemsResult, storesResult] = await Promise.allSettled([
      fetch(`${baseUrl}/rest/v1/items?select=id,created_at&status=eq.approved&order=created_at.desc&limit=5000`, { headers }),
      fetch(`${baseUrl}/rest/v1/stores?select=id,slug,created_at&status=eq.approved&order=created_at.desc&limit=2000`, { headers }),
    ]);
    if (itemsResult.status === 'fulfilled' && itemsResult.value.ok) {
      const items = await itemsResult.value.json();
      for (const item of items) {
        if (typeof item.id === 'string' && /^[0-9a-f-]{36}$/i.test(item.id)) entries.push(urlEntry(`/listing/${item.id}`, item.created_at));
      }
    }
    if (storesResult.status === 'fulfilled' && storesResult.value.ok) {
      const stores = await storesResult.value.json();
      for (const store of stores) {
        const identifier = typeof store.slug === 'string' && store.slug.length ? store.slug : store.id;
        if (typeof identifier === 'string' && /^[a-z0-9\u0600-\u06ff-]{1,120}$/i.test(identifier)) entries.push(urlEntry(`/seller/${encodeURIComponent(identifier)}`, store.created_at));
      }
    }
  }

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`);
}
