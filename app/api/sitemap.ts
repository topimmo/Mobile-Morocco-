const SITE = 'https://www.mobilemorocco.com';
const STATIC_PATHS = [
  '/', '/about', '/contact', '/faq', '/terms', '/privacy', '/sitemap',
  '/phones', '/computers', '/phone-parts', '/spare-parts',
  '/spare-parts/banque', '/computer-parts', '/equipment', '/gaming',
  '/repair/phones', '/repair/computers', '/computer-repair',
  '/services', '/repair-shops', '/stores',
];
const PAGE_SIZE = 1000;
const MAX_URLS = 50000;

function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function urlEntry(path: string, date?: string | null): string {
  const lastmod = date && !Number.isNaN(Date.parse(date)) ? `<lastmod>${new Date(date).toISOString()}</lastmod>` : '';
  return `<url><loc>${xmlEscape(SITE + path)}</loc>${lastmod}</url>`;
}

async function fetchPage(baseUrl: string, anonKey: string, resource: 'items' | 'stores', offset: number) {
  const isItems = resource === 'items';
  // Keep every approved product listing indexable, including products whose store profile is not yet owner-confirmed.
  // Store profile URLs remain limited to owner-confirmed stores.
  const select = isItems ? 'id,created_at,updated_at' : 'id,slug,created_at,updated_at';
  const verificationFilter = isItems ? '' : '&directory_verification_status=eq.owner_confirmed';
  const url = `${baseUrl}/rest/v1/${resource}?select=${encodeURIComponent(select)}&status=eq.approved${verificationFilter}&order=created_at.desc,id.asc&limit=${PAGE_SIZE}`;
  const response = await fetch(url, {
    headers: {
      apikey: anonKey,
      Authorization: 'Bearer ' + anonKey,
      Range: `${offset}-${offset + PAGE_SIZE - 1}`,
    },
  });
  if (!response.ok) {
    console.warn(`[sitemap] ${resource} page at offset ${offset} returned ${response.status}`);
    return [];
  }
  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}

export default async function handler(_req: any, res: any) {
  const baseUrl = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const entries = STATIC_PATHS.map((path) => urlEntry(path));

  if (baseUrl && anonKey) {
    let itemOffset = 0;
    let storeOffset = 0;
    let itemsDone = false;
    let storesDone = false;

    while (entries.length < MAX_URLS && (!itemsDone || !storesDone)) {
      const [itemsResult, storesResult] = await Promise.allSettled([
        itemsDone ? Promise.resolve([]) : fetchPage(baseUrl, anonKey, 'items', itemOffset),
        storesDone ? Promise.resolve([]) : fetchPage(baseUrl, anonKey, 'stores', storeOffset),
      ]);

      if (itemsResult.status === 'fulfilled') {
        const rows = itemsResult.value;
        for (const item of rows) {
          if (entries.length >= MAX_URLS) break;
          if (typeof item.id === 'string' && /^[0-9a-f-]{36}$/i.test(item.id)) {
            entries.push(urlEntry(`/listing/${item.id}`, item.updated_at || item.created_at));
          }
        }
        itemsDone = rows.length < PAGE_SIZE;
        itemOffset += rows.length;
      } else {
        console.warn('[sitemap] Could not load owner-confirmed listings:', itemsResult.reason);
        itemsDone = true;
      }

      if (storesResult.status === 'fulfilled') {
        const rows = storesResult.value;
        for (const store of rows) {
          if (entries.length >= MAX_URLS) break;
          const identifier = typeof store.slug === 'string' && store.slug.length ? store.slug : store.id;
          if (typeof identifier === 'string' && /^[a-z0-9\u0600-\u06ff-]{1,120}$/i.test(identifier)) {
            entries.push(urlEntry(`/seller/${encodeURIComponent(identifier)}`, store.updated_at || store.created_at));
          }
        }
        storesDone = rows.length < PAGE_SIZE;
        storeOffset += rows.length;
      } else {
        console.warn('[sitemap] Could not load approved stores:', storesResult.reason);
        storesDone = true;
      }
    }
  } else {
    console.warn('[sitemap] Supabase environment variables missing; serving static URLs only.');
  }

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${entries.join('')}</urlset>`);
}
