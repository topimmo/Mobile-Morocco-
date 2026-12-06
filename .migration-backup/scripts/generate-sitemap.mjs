import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const SITE_URL = (process.env.VITE_SITE_URL || 'https://www.mobilemorocco.com').replace(/\/$/, '');
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY;
const OUTPUT = resolve(process.cwd(), 'public/sitemap.xml');

const staticPaths = [
  '/', '/phones', '/computers', '/phone-parts', '/spare-parts',
  '/computer-parts', '/equipment', '/repair/phones', '/services',
  '/repair-shops', '/stores',
];

const escapeXml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;');

const urls = new Map();
for (const path of staticPaths) {
  urls.set(path, { path, lastmod: null });
}

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.warn('[sitemap] Supabase build variables are missing; keeping the static route sitemap. Dynamic listing URLs were not generated.');
} else {
  const base = SUPABASE_URL.replace(/\/$/, '');
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const endpoint = new URL('/rest/v1/items', base);
    endpoint.searchParams.set('select', 'slug,updated_at');
    endpoint.searchParams.set('status', 'eq.approved');
    endpoint.searchParams.set('slug', 'not.is.null');
    endpoint.searchParams.set('order', 'updated_at.desc,slug.asc');
    endpoint.searchParams.set('limit', String(pageSize));

    const response = await fetch(endpoint, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Range: `${offset}-${offset + pageSize - 1}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Supabase sitemap query failed (${response.status}): ${await response.text()}`);
    }

    const rows = await response.json();
    for (const row of rows) {
      if (!row.slug || typeof row.slug !== 'string') continue;
      const path = `/listing/${encodeURIComponent(row.slug)}`;
      urls.set(path, { path, lastmod: row.updated_at || null });
    }

    if (rows.length < pageSize) break;
    offset += pageSize;
  }

  console.log(`[sitemap] Added ${urls.size - staticPaths.length} approved listing URLs.`);
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>\n`
  + `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`
  + [...urls.values()].map(({ path, lastmod }) => {
      const date = lastmod ? `<lastmod>${escapeXml(new Date(lastmod).toISOString())}</lastmod>` : '';
      return `  <url><loc>${escapeXml(SITE_URL + path)}</loc>${date}</url>`;
    }).join('\n')
  + '\n</urlset>\n';

await writeFile(OUTPUT, xml, 'utf8');
console.log(`[sitemap] Wrote ${urls.size} URLs to public/sitemap.xml.`);
