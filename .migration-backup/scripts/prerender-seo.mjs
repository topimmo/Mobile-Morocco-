import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const dist = path.resolve('dist');
const source = await readFile(path.join(dist, 'index.html'), 'utf8');

const pages = [
  {
    route: '/stores',
    title: 'Boutiques mobiles et magasins high-tech au Maroc',
    description: 'Découvrez les boutiques de téléphones, ordinateurs, accessoires et pièces détachées au Maroc. Comparez les magasins et contactez directement les vendeurs.',
    type: 'CollectionPage',
  },
  {
    route: '/repair-shops',
    title: 'Ateliers de réparation de téléphones au Maroc',
    description: 'Trouvez un atelier de réparation de téléphones près de chez vous au Maroc. Consultez les spécialités, coordonnées et sites web des réparateurs.',
    type: 'CollectionPage',
  },
  {
    route: '/services',
    title: 'Services de réparation mobile et informatique au Maroc',
    description: 'Trouvez des services de réparation de téléphones, ordinateurs et équipements high-tech partout au Maroc.',
    type: 'CollectionPage',
  },
  {
    route: '/repair/phones',
    title: 'Réparation de téléphones au Maroc',
    description: 'Découvrez les services de réparation de smartphones au Maroc : diagnostic, écran, batterie, connecteurs et dépannage.',
    type: 'CollectionPage',
  },
  {
    route: '/repair/computers',
    title: 'Réparation d’ordinateurs au Maroc',
    description: 'Trouvez des services de réparation et de maintenance d’ordinateurs et de matériel informatique au Maroc.',
    type: 'CollectionPage',
  },
  {
    route: '/phones',
    title: 'Téléphones et smartphones à vendre au Maroc',
    description: 'Achetez et vendez des smartphones neufs et d’occasion au Maroc. Découvrez les annonces de téléphones sur Mobile Morocco.',
    type: 'CollectionPage',
  },
  {
    route: '/computers',
    title: 'Ordinateurs et PC à vendre au Maroc',
    description: 'Consultez les annonces d’ordinateurs portables, PC et matériel informatique au Maroc.',
    type: 'CollectionPage',
  },
  {
    route: '/phone-parts',
    title: 'Pièces détachées pour téléphones au Maroc',
    description: 'Trouvez des pièces détachées, composants et accessoires pour smartphones au Maroc.',
    type: 'CollectionPage',
  },
  {
    route: '/computer-parts',
    title: 'Pièces et accessoires informatiques au Maroc',
    description: 'Découvrez les annonces de composants, pièces et accessoires informatiques au Maroc.',
    type: 'CollectionPage',
  },
  {
    route: '/equipment',
    title: 'Équipements et accessoires high-tech au Maroc',
    description: 'Achetez et vendez des équipements et accessoires high-tech au Maroc sur Mobile Morocco.',
    type: 'CollectionPage',
  },
  {
    route: '/spare-parts',
    title: 'Pièces et accessoires mobiles au Maroc',
    description: 'Parcourez les annonces de pièces et accessoires mobiles au Maroc.',
    type: 'CollectionPage',
  },
];

const escapeHtml = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const setMeta = (html, key, value, property = false) => {
  const attr = property ? 'property' : 'name';
  const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tag = new RegExp('<meta\\s+[^>]*' + attr + '=["\\x27]' + escapedKey + '["\\x27][^>]*>', 'i');
  const replacement = '<meta ' + attr + '="' + key + '" content="' + escapeHtml(value) + '" />';
  return tag.test(html) ? html.replace(tag, replacement) : html.replace('</head>', '    ' + replacement + '\\n  </head>');
};

for (const page of pages) {
  const canonical = 'https://www.mobilemorocco.com' + page.route;
  const title = page.title + ' | Mobile Morocco';
  let html = source.replace(/<title>[^<]*<\\/title>/i, '<title>' + escapeHtml(title) + '</title>');
  html = setMeta(html, 'description', page.description);
  html = setMeta(html, 'robots', 'index, follow');
  html = setMeta(html, 'og:type', 'website', true);
  html = setMeta(html, 'og:title', title, true);
  html = setMeta(html, 'og:description', page.description, true);
  html = setMeta(html, 'og:url', canonical, true);
  html = setMeta(html, 'twitter:title', title);
  html = setMeta(html, 'twitter:description', page.description);
  html = html.replace(/<link\\s+rel=["\\x27]canonical["\\x27][^>]*>/i, '<link rel="canonical" href="' + canonical + '" />');
  const schema = {
    '@context': 'https://schema.org',
    '@type': page.type,
    name: page.title,
    description: page.description,
    url: canonical,
    inLanguage: ['fr-MA', 'ar-MA', 'en'],
    isPartOf: { '@type': 'WebSite', name: 'Mobile Morocco', url: 'https://www.mobilemorocco.com/' },
  };
  const schemaTag = '<script type="application/ld+json" data-prerender-seo>' + JSON.stringify(schema).replace(/</g, '\\u003c') + '</script>';
  html = html.replace('</head>', '    ' + schemaTag + '\\n  </head>');
  const output = path.join(dist, page.route.slice(1), 'index.html');
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, html, 'utf8');
}
console.log('Prerendered SEO metadata for ' + pages.length + ' public routes.');
