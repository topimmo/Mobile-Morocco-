import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const dist = join(process.cwd(), 'dist');
const template = await readFile(join(dist, 'index.html'), 'utf8');
const base = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
const site = 'https://www.mobilemorocco.com';
if (!base || !key) {
  console.warn('[SEO] Supabase build variables missing; catalog prerender skipped.');
  process.exit(0);
}
const headers = { apikey: key, Authorization: 'Bearer ' + key };
const esc = (v) => String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const clean = (v, fallback) => String(v || fallback || '').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,280);
const pageLanguage = (primary, secondary) => primary ? 'fr' : secondary ? 'ar' : 'fr';
const imageUrl = (v) => v && /^https?:\/\//i.test(v) ? v : '';

async function rows(table, fields, extraFilters = '') {
  const result = [];
  const url = base + '/rest/v1/' + table + '?select=' + encodeURIComponent(fields) + '&status=eq.approved' + (extraFilters ? '&' + extraFilters : '') + '&order=created_at.desc&limit=1000';
  try {
    for (let offset = 0; offset < 5000; offset += 1000) {
      const response = await fetch(url, { headers: { ...headers, Range: offset + '-' + (offset + 999) } });
      if (!response.ok) { console.warn('[SEO] ' + table + ' prerender query failed: ' + response.status); break; }
      const data = await response.json();
      if (!Array.isArray(data) || data.length === 0) break;
      result.push(...data);
      if (data.length < 1000) break;
    }
    return result;
  } catch (error) {
    console.warn('[SEO] ' + table + ' prerender request failed:', error);
    return result;
  }
}
async function writePage(path, title, description, image, content, schema, type, noindex = false) {
  const canonical = site + path;
  const safeImage = esc(imageUrl(image));
  let html = template
    .replace(/<title>[^<]*<\/title>/, '<title>' + esc(title) + ' | Mobile Morocco</title>')
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, '<meta name="description" content="' + esc(description) + '" />')
    .replace(/<meta name="robots" content="[^"]*"\s*\/>/, '<meta name="robots" content="' + (noindex ? 'noindex, nofollow' : 'index, follow') + '" />')
    .replace(/<meta name="googlebot" content="[^"]*"\s*\/>/, '<meta name="googlebot" content="' + (noindex ? 'noindex, nofollow' : 'index, follow') + '" />')
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/, '<link rel="canonical" href="' + canonical + '" />')
    .replace(/<meta property="og:type" content="[^"]*"\s*\/>/, '<meta property="og:type" content="' + esc(type || 'website') + '" />')
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, '<meta property="og:title" content="' + esc(title) + ' | Mobile Morocco" />')
    .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, '<meta property="og:description" content="' + esc(description) + '" />')
    .replace(/<meta property="og:url" content="[^"]*"\s*\/>/, '<meta property="og:url" content="' + canonical + '" />')
    .replace(/<meta property="og:image" content="[^"]*"\s*\/>/, safeImage ? '<meta property="og:image" content="' + safeImage + '" />' : '')
    .replace(/<meta name="twitter:image" content="[^"]*"\s*\/>/, safeImage ? '<meta name="twitter:image" content="' + safeImage + '" />' : '')
    .replace('<div id="root"></div>', '<div id="root">' + content + '</div>')
    .replace('</head>', '<script type="application/ld+json">' + JSON.stringify(schema).replaceAll('<','\\u003c') + '</script></head>');
  const target = join(dist, path.replace(/^\/+/, ''), 'index.html');
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, html, 'utf8');
}

const items = await rows('items', 'id,item_type,title_fr,title_ar,description_fr,description_ar,price,currency,condition,brand,model,created_at,images:item_images(image_url,sort_order),store:stores!inner(directory_verification_status)', 'store.directory_verification_status=eq.owner_confirmed');
let itemCount = 0;
const sitemapEntries = new Map();
const staticPaths = ['/','/about','/contact','/faq','/terms','/privacy','/phones','/computers','/phone-parts','/spare-parts','/computer-parts','/equipment','/gaming','/repair/phones','/repair/computers','/repair-shops','/services','/stores','/spare-parts/banque','/computer-repair'];
for (const path of staticPaths) sitemapEntries.set(path, null);
for (const item of items) {
  if (!item.id || !/^[0-9a-f-]{36}$/i.test(item.id)) continue;
  const language = pageLanguage(item.title_fr || item.description_fr, item.title_ar || item.description_ar);
  const title = clean(item.title_fr || item.title_ar, language === 'ar' ? 'إعلان على موبايل موروكو' : 'Annonce Mobile Morocco');
  const description = clean(item.description_fr || item.description_ar, language === 'ar' ? title + ' — إعلان منشور على موبايل موروكو بالمغرب.' : title + ' — annonce publiée sur Mobile Morocco au Maroc.');
  const imgs = Array.isArray(item.images) ? item.images.filter(x => x.image_url?.includes('/storage/v1/object/public/item-images/')).slice().sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)) : [];
  const image = imageUrl(imgs[0] && imgs[0].image_url);
  const path = '/listing/' + item.id;
  const price = Number(item.price);
  const hasPrice = item.price !== null && item.price !== undefined && Number.isFinite(price) && price >= 0;
  const schema = {
    '@context':'https://schema.org', '@type':'Product', name:title, description:description, inLanguage:language === 'ar' ? 'ar-MA' : 'fr-MA',
    image:imgs.length ? imgs.map(x=>imageUrl(x.image_url)).filter(Boolean) : undefined, sku:item.id, url:site+path,
    category:item.item_type || undefined,
    brand:item.brand ? {'@type':'Brand',name:item.brand} : undefined,
    model:item.model || undefined,
    offers:hasPrice ? {'@type':'Offer',price:String(price),priceCurrency:item.currency||'MAD',itemCondition:item.condition==='new'?'https://schema.org/NewCondition':item.condition==='refurbished'?'https://schema.org/RefurbishedCondition':'https://schema.org/UsedCondition',url:site+path} : undefined
  };
  const priceHtml = hasPrice ? '<p><strong>' + (language === 'ar' ? 'الثمن:' : 'Prix :') + '</strong> ' + esc(price.toLocaleString(language === 'ar' ? 'ar-MA' : 'fr-MA')) + ' ' + esc(item.currency || 'MAD') + '</p>' : '';
  const details = [item.brand && (language === 'ar' ? 'العلامة التجارية: ' : 'Marque : ')+item.brand,item.model && (language === 'ar' ? 'الموديل: ' : 'Modèle : ')+item.model,item.condition && (language === 'ar' ? 'الحالة: ' : 'État : ')+item.condition].filter(Boolean);
  const imageHtml = image ? '<img src="' + esc(image) + '" alt="' + esc(title) + '" width="640" loading="eager" />' : '';
  const content = '<main lang="' + (language === 'ar' ? 'ar' : 'fr') + '" dir="' + (language === 'ar' ? 'rtl' : 'ltr') + '"><nav aria-label="' + (language === 'ar' ? 'مسار التنقل' : 'Fil d’Ariane') + '"><a href="/">' + (language === 'ar' ? 'الرئيسية' : 'Accueil') + '</a> / <a href="/' + (item.item_type==='computer'?'computers':item.item_type==='phone'?'phones':'spare-parts') + '">' + (language === 'ar' ? 'الإعلانات' : 'Annonces') + '</a> / <span>' + esc(title) + '</span></nav><h1>' + esc(title) + '</h1><p>' + esc(description) + '</p>' + imageHtml + priceHtml + '<ul>' + details.map(x=>'<li>'+esc(x)+'</li>').join('') + '</ul><p><a href="/contact">' + (language === 'ar' ? 'تواصل معنا' : 'Contacter Mobile Morocco') + '</a></p></main>';
  await writePage(path,title,description,image,content,schema,'product');
  sitemapEntries.set(path, item.created_at || null);
  itemCount++;
}

const stores = await rows('stores','id,slug,name_fr,name_ar,description_fr,description_ar,address_fr,created_at,directory_verification_status,city:cities(name_fr,name_ar),images:store_images(image_url,sort_order)');
let storeCount = 0;
for (const store of stores) {
  const identifier = typeof store.slug==='string' && /^[a-z0-9\u0600-\u06ff-]{1,120}$/i.test(store.slug) ? store.slug : store.id;
  if (!identifier || !/^[a-z0-9\u0600-\u06ff-]{1,120}$/i.test(identifier)) continue;
  const language = pageLanguage(store.name_fr || store.description_fr, store.name_ar || store.description_ar);
  const title = clean(store.name_fr || store.name_ar,language === 'ar' ? 'متجر على موبايل موروكو' : 'Boutique Mobile Morocco');
  const ownerConfirmed = store.directory_verification_status === 'owner_confirmed';
  const description = ownerConfirmed
    ? clean(store.description_fr || store.description_ar,language === 'ar' ? title+' — متجر مؤكد من صاحبه على موبايل موروكو.' : title+' — boutique confirmée par son propriétaire sur Mobile Morocco.')
    : clean(store.description_fr || store.description_ar,language === 'ar' ? title+' — ملف عام مستند إلى مصادر منشورة، ولم يؤكده صاحب المتجر بعد.' : title+' — fiche publique issue de sources ouvertes, non encore confirmée par le commerçant.');
  const imgs = Array.isArray(store.images) ? store.images.filter(x => x.image_url?.includes('/storage/v1/object/public/store-images/')).slice().sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)) : [];
  const image = ownerConfirmed ? imageUrl(imgs[0] && imgs[0].image_url) : '';
  const path = '/seller/' + encodeURIComponent(identifier);
  const schema = {'@context':'https://schema.org','@type':'WebPage',name:title,description:description,url:site+path,inLanguage:language === 'ar' ? 'ar-MA' : 'fr-MA',...(image ? {primaryImageOfPage:{'@type':'ImageObject',url:image}} : {}),...(ownerConfirmed ? {mainEntity:{'@type':'Organization',name:title,description:description,url:site+path}} : {}),isPartOf:{'@type':'WebSite',name:'Mobile Morocco',url:site+'/'}};
  const cityName = language === 'ar' ? store.city?.name_ar || store.city?.name_fr : store.city?.name_fr || store.city?.name_ar;
  const city = cityName ? '<p>'+esc(cityName)+'</p>' : '';
  const notice = ownerConfirmed ? '' : '<p><strong>'+ (language === 'ar' ? 'ملف عام — لم يؤكده صاحب المتجر بعد.' : 'Fiche publique — informations non encore confirmées par le commerçant.') +'</strong></p>';
  const imageHtml = image ? '<img src="'+esc(image)+'" alt="'+esc(title)+'" width="640" loading="eager" />' : '';
  const content = '<main lang="'+(language === 'ar' ? 'ar' : 'fr')+'" dir="'+(language === 'ar' ? 'rtl' : 'ltr')+'"><nav aria-label="'+(language === 'ar' ? 'مسار التنقل' : 'Fil d’Ariane')+'"><a href="/">'+(language === 'ar' ? 'الرئيسية' : 'Accueil')+'</a> / <a href="/stores">'+(language === 'ar' ? 'المتاجر' : 'Boutiques')+'</a> / <span>'+esc(title)+'</span></nav><h1>'+esc(title)+'</h1><p>'+esc(description)+'</p>'+notice+imageHtml+city+'<p><a href="/contact">'+(language === 'ar' ? 'تواصل معنا' : 'Contacter Mobile Morocco')+'</a></p></main>';
  await writePage(path,title,description,image,content,schema,'website',!ownerConfirmed);
  sitemapEntries.set(path, store.created_at || null);
  storeCount++;
}

const xmlEscape = (value) => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;');
const sitemapUrls = [...sitemapEntries.entries()].map(([path, lastmod]) => {
  const lastmodTag = lastmod && Number.isFinite(Date.parse(lastmod)) ? '<lastmod>' + new Date(lastmod).toISOString().slice(0,10) + '</lastmod>' : '';
  return '<url><loc>' + xmlEscape(site + path) + '</loc>' + lastmodTag + '</url>';
}).join('');
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + sitemapUrls + '</urlset>\n';
await writeFile(join(dist, 'sitemap.xml'), sitemap, 'utf8');
console.log('[SEO] Generated sitemap.xml with ' + sitemapEntries.size + ' public URLs.');
console.log('[SEO] Prerendered '+itemCount+' approved listings and '+storeCount+' approved stores.');
