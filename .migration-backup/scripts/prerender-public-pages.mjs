import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const DIST = path.resolve('dist');
const SITE = 'https://www.mobilemorocco.com';
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY;

const categories = [
  { path: '/phones', type: 'phone', title: 'Smartphones au Maroc', description: 'Découvrez les annonces publiques de smartphones neufs, d’occasion et reconditionnés au Maroc.' },
  { path: '/computers', type: 'computer', title: 'Ordinateurs au Maroc', description: 'Consultez les annonces publiques d’ordinateurs portables et de bureau au Maroc.' },
  { path: '/phone-parts', type: 'spare_part', title: 'Pièces détachées pour téléphones', description: 'Trouvez des pièces détachées et accessoires pour téléphones auprès des vendeurs au Maroc.' },
  { path: '/computer-parts', type: 'computer_part', title: 'Pièces détachées informatiques', description: 'Parcourez les annonces de pièces et composants informatiques au Maroc.' },
  { path: '/equipment', type: 'equipment', title: 'Équipements électroniques', description: 'Découvrez les équipements et matériels électroniques proposés au Maroc.' },
  { path: '/spare-parts', type: 'spare_part', title: 'Pièces détachées au Maroc', description: 'Parcourez les annonces de pièces détachées disponibles au Maroc.' },
  { path: '/category', type: null, title: 'Toutes les catégories', description: 'Explorez les annonces de téléphones, ordinateurs, pièces et équipements sur Mobile Morocco.' },
];

const esc = (value = '') => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

function jsonLd(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

async function fetchPublicTable(table, select, limit = 100) {
  if (!SUPABASE_URL || !SUPABASE_KEY) return [];
  const url = new URL(`/rest/v1/${table}`, SUPABASE_URL);
  url.searchParams.set('select', select);
  url.searchParams.set('status', 'eq.approved');
  url.searchParams.set('order', 'created_at.desc');
  url.searchParams.set('limit', String(limit));
  try {
    const response = await fetch(url, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      console.warn(`[prerender] ${table}: Supabase returned HTTP ${response.status}; continuing with static page copy.`);
      return [];
    }
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.warn(`[prerender] ${table}: ${error.message}; continuing with static page copy.`);
    return [];
  }
}

function card(item, href, label) {
  const title = item.title_fr || item.title_ar || item.name_fr || item.name_ar || label;
  const price = item.price == null ? '' : `<p><strong>${esc(Number(item.price).toLocaleString('fr-MA'))} ${esc(item.currency || 'MAD')}</strong></p>`;
  const image = item.images?.[0]?.image_url;
  return `<article><h2><a href="${esc(href)}">${esc(title)}</a></h2>${image ? `<img src="${esc(image)}" alt="${esc(title)}" loading="lazy" width="320" height="240">` : ''}${price}<p>${esc(item.description_fr || item.description_ar || item.address_fr || '')}</p></article>`;
}

function pageContent(title, description, cards = [], intro = '') {
  return `<main id="seo-content"><nav aria-label="Navigation principale"><a href="/">Accueil</a> · <a href="/phones">Smartphones</a> · <a href="/computers">Ordinateurs</a> · <a href="/stores">Boutiques</a> · <a href="/services">Réparation</a></nav><header><h1>${esc(title)}</h1><p>${esc(description)}</p>${intro ? `<p>${esc(intro)}</p>` : ''}</header><section aria-label="Contenu public">${cards.length ? cards.join('') : '<p>Les annonces publiques correspondantes seront affichées ici lorsqu’elles seront disponibles.</p>'}</section><footer><p>Mobile Morocco — marketplace marocaine dédiée aux téléphones, à l’informatique et aux services de réparation.</p></footer></main>`;
}

function updateMeta(html, title, description, canonical, schema) {
  const setMeta = (source, attribute, key, content) => {
    const pattern = new RegExp(`<meta\\s+[^>]*${attribute}=["']${key}["'][^>]*>`, 'i');
    const tag = `<meta ${attribute}="${key}" content="${esc(content)}" />`;
    return pattern.test(source) ? source.replace(pattern, tag) : source.replace('</head>', `  ${tag}\\n</head>`);
  };
  let output = html.replace(/<title>.*?<\\/title>/is, `<title>${esc(title)} | Mobile Morocco</title>`);
  output = setMeta(output, 'name', 'description', description);
  output = setMeta(output, 'property', 'og:title', title);
  output = setMeta(output, 'property', 'og:description', description);
  output = setMeta(output, 'property', 'og:url', canonical);
  output = output.replace(/<link\\s+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${esc(canonical)}" />`);
  output = output.replace(/<script type="application\\/ld\\+json">[\\s\\S]*?<\\/script>/i, '');
  output = output.replace('</head>', `<script type="application/ld+json">${jsonLd(schema)}</script>\\n</head>`);
  return output;
}

async function writeRoute(baseHtml, route, title, description, cards, schema, intro = '') {
  const html = updateMeta(baseHtml, title, description, `${SITE}${route === '/' ? '' : route}`, schema)
    .replace('<div id="root">', `<div id="root">${pageContent(title, description, cards, intro)}`);
  const target = route === '/' ? path.join(DIST, 'index.html') : path.join(DIST, route.replace(/^\\//, ''), 'index.html');
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, html, 'utf8');
}

const baseHtml = await readFile(path.join(DIST, 'index.html'), 'utf8');
const [items, stores, services, repairShops] = await Promise.all([
  fetchPublicTable('items', 'id,slug,item_type,title_fr,title_ar,description_fr,description_ar,price,currency,condition,created_at,images:item_images(image_url,sort_order)', 500),
  fetchPublicTable('stores', 'id,slug,name_fr,name_ar,description_fr,description_ar,address_fr,created_at,images:store_images(image_url,sort_order)', 200),
  fetchPublicTable('repair_services', 'id,service_name_fr,service_name_ar,description_fr,description_ar,price,created_at', 200),
  fetchPublicTable('repair_shops', 'id,name_fr,name_ar,description_fr,description_ar,address_fr,created_at', 200),
]);

for (const category of categories) {
  const selected = category.type ? items.filter(item => item.item_type === category.type) : items;
  const cards = selected.slice(0, 60).map(item => card(item, `/listing/${encodeURIComponent(item.id)}`, 'Annonce'));
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: category.title,
    description: category.description,
    url: `${SITE}${category.path}`,
    isPartOf: { '@id': `${SITE}/#website` },
  };
  await writeRoute(baseHtml, category.path, category.title, category.description, cards, schema, `${selected.length} annonce(s) publique(s) disponible(s) dans cette catégorie.`);
}

const homeCards = [
  ...items.slice(0, 8).map(item => card(item, `/listing/${encodeURIComponent(item.id)}`, 'Annonce')),
  ...stores.slice(0, 4).map(store => card(store, `/seller/${encodeURIComponent(store.id)}`, 'Boutique')),
];
await writeRoute(
  baseHtml, '/', 'Annonces mobiles et tech au Maroc',
  'Achetez et vendez smartphones, ordinateurs, accessoires et pièces détachées au Maroc. Trouvez des boutiques et des services de réparation.',
  homeCards,
  { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Mobile Morocco', url: `${SITE}/`, inLanguage: ['fr-MA', 'ar-MA'] },
  'Explorez les annonces publiques, les boutiques approuvées et les services de réparation au Maroc.'
);

await writeRoute(baseHtml, '/stores', 'Boutiques de téléphonie et informatique au Maroc', 'Découvrez les boutiques approuvées de téléphones, informatique et accessoires au Maroc.', stores.slice(0, 100).map(store => card(store, `/seller/${encodeURIComponent(store.id)}`, 'Boutique')), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Boutiques Mobile Morocco', url: `${SITE}/stores` });
await writeRoute(baseHtml, '/services', 'Services de réparation au Maroc', 'Trouvez des services de réparation de téléphones et équipements électroniques au Maroc.', services.slice(0, 100).map(service => card(service, '/services', 'Service')), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Services de réparation', url: `${SITE}/services` });
await writeRoute(baseHtml, '/repair/phones', 'Réparation de téléphones au Maroc', 'Consultez les services de réparation de smartphones proposés au Maroc.', services.slice(0, 100).map(service => card(service, '/services', 'Service')), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Réparation de téléphones', url: `${SITE}/repair/phones` });
await writeRoute(baseHtml, '/repair-shops', 'Ateliers de réparation au Maroc', 'Découvrez les ateliers de réparation approuvés au Maroc.', repairShops.slice(0, 100).map(shop => card(shop, '/repair-shops', 'Atelier')), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Ateliers de réparation', url: `${SITE}/repair-shops` });

for (const item of items) {
  const routeId = item.id;
  const title = item.title_fr || item.title_ar || 'Annonce';
  const description = item.description_fr || item.description_ar || `${title} — annonce publiée sur Mobile Morocco au Maroc.`;
  const image = item.images?.[0]?.image_url;
  const productSchema = {
    '@context': 'https://schema.org', '@type': 'Product', name: title,
    description, image: image ? [image] : undefined,
    offers: item.price == null ? undefined : { '@type': 'Offer', price: item.price, priceCurrency: item.currency || 'MAD', availability: 'https://schema.org/InStock', url: `${SITE}/listing/${routeId}` },
  };
  await writeRoute(baseHtml, `/listing/${encodeURIComponent(routeId)}`, title, description, [card(item, `/listing/${encodeURIComponent(routeId)}`, 'Annonce')], productSchema);
}

for (const store of stores) {
  const routeId = store.id;
  const title = store.name_fr || store.name_ar || 'Boutique';
  const description = store.description_fr || store.description_ar || `${title} — boutique référencée sur Mobile Morocco au Maroc.`;
  await writeRoute(baseHtml, `/seller/${encodeURIComponent(routeId)}`, title, description, [card(store, `/seller/${encodeURIComponent(routeId)}`, 'Boutique')], { '@context': 'https://schema.org', '@type': 'Store', name: title, description, url: `${SITE}/seller/${routeId}` });
}

console.log(`[prerender] Generated category and public pages: ${categories.length + 5 + items.length + stores.length}; approved items: ${items.length}; approved stores: ${stores.length}; services: ${services.length}; repair shops: ${repairShops.length}.`);
