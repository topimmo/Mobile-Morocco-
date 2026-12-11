type SitemapEntry = { loc: string; lastmod?: string };
const SITE_URL = 'https://www.mobilemorocco.com';
function xmlEscape(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
function urlEntry(entry: SitemapEntry): string {
  const lastmod = entry.lastmod ? `<lastmod>${xmlEscape(entry.lastmod)}</lastmod>` : '';
  return `<url><loc>${xmlEscape(entry.loc)}</loc>${lastmod}<changefreq>weekly</changefreq><priority>0.7</priority></url>`;
}
async function fetchPublicRows(url: string, headers: Record<string, string>): Promise<any[]> {
  const rows: any[] = [];
  for (let offset = 0; offset < 50000; offset += 1000) {
    const response = await fetch(`${url}&limit=1000`, { headers: { ...headers, Range: `${offset}-${offset + 999}`, 'Range-Unit': 'items' } });
    if (!response.ok) throw new Error(`Supabase sitemap query failed: ${response.status}`);
    const page = await response.json();
    if (!Array.isArray(page) || page.length === 0) break;
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}
export default async function handler(_req: any, res: any) {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey || !/^https:\/\//i.test(supabaseUrl)) {
    res.status(503).setHeader('Content-Type', 'text/plain; charset=utf-8').send('Sitemap data source is not configured.');
    return;
  }
  try {
    const headers = { apikey: anonKey, Authorization: `Bearer ${anonKey}` };
    const [items, stores] = await Promise.all([
      fetchPublicRows(`${supabaseUrl}/rest/v1/items?select=slug,updated_at&status=eq.approved&slug=not.is.null&order=updated_at.desc`, headers),
      fetchPublicRows(`${supabaseUrl}/rest/v1/stores?select=id,updated_at&status=eq.approved&order=updated_at.desc`, headers),
    ]);
    const entries: SitemapEntry[] = [];
    const seen = new Set<string>();
    for (const item of items as Array<{ slug: string | null; updated_at?: string | null }>) {
      if (!item.slug || item.slug.length > 180 || /[\\/\\s]/.test(item.slug)) continue;
      const loc = `${SITE_URL}/listing/${encodeURIComponent(item.slug)}`;
      if (seen.has(loc)) continue;
      seen.add(loc);
      entries.push({ loc, lastmod: item.updated_at || undefined });
    }
    for (const store of stores as Array<{ id: string; updated_at?: string | null }>) {
      if (!store.id) continue;
      const loc = `${SITE_URL}/seller/${encodeURIComponent(store.id)}`;
      if (seen.has(loc)) continue;
      seen.add(loc);
      entries.push({ loc, lastmod: store.updated_at || undefined });
    }
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map(urlEntry).join('\n')}\n</urlset>`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=3600');
    res.status(200).send(xml);
  } catch (error) {
    console.error('Dynamic sitemap generation failed:', error);
    res.status(502).setHeader('Content-Type', 'text/plain; charset=utf-8').send('Unable to load public sitemap entries.');
  }
}