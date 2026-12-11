import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const root = process.cwd();
const dist = join(root, 'dist');
const template = await readFile(join(dist, 'index.html'), 'utf8');
const pages = [
  {
    path: '/about',
    title: 'À propos de Mobile Morocco',
    description: 'Découvrez Mobile Morocco, la plateforme marocaine de petites annonces et de mise en relation pour téléphones, ordinateurs, pièces détachées, boutiques et réparation.',
    heading: 'La technologie mobile et informatique, plus simple à découvrir au Maroc.',
    body: 'Mobile Morocco est une plateforme marocaine de petites annonces et de mise en relation consacrée aux téléphones et à l’informatique. Découvrez des annonces publiées par les vendeurs, trouvez des boutiques et identifiez des prestataires de réparation.',
    sections: [['Acheter et vendre','Consultez les annonces de téléphones, ordinateurs, accessoires et pièces détachées.'],['Trouver un professionnel','Découvrez les boutiques et ateliers de réparation présents sur la plateforme.'],['Comparer et s’informer','Consultez les informations disponibles sur les produits pour faciliter votre choix.']],
  },
  {
    path: '/contact',
    title: 'Contactez Mobile Morocco',
    description: 'Contactez l’équipe Mobile Morocco pour une question, une demande d’assistance ou un signalement.',
    heading: 'Une question sur la plateforme ou besoin d’assistance ?',
    body: 'Écrivez à notre équipe à l’adresse officielle ci-dessous. Pour accélérer le traitement, indiquez le lien de la page concernée et décrivez clairement votre demande.',
    sections: [['Adresse e-mail officielle','info@mobilemorocco.com'],['Sécurité','N’envoyez jamais votre mot de passe ni vos coordonnées bancaires par e-mail.']],
  },
  {
    path: '/faq',
    title: 'Questions fréquentes | Mobile Morocco',
    description: 'Réponses aux questions sur les annonces, les vendeurs, les réparateurs et l’utilisation de Mobile Morocco.',
    heading: 'Questions fréquentes',
    body: 'Mobile Morocco est une plateforme d’annonces et de mise en relation. Les produits et services sont proposés par les utilisateurs et professionnels concernés.',
    faqs: [['Mobile Morocco vend-il directement les produits ?','Non. Les annonces sont publiées par les utilisateurs et professionnels.'],['Comment acheter un produit ?','Consultez l’annonce, vérifiez les informations et contactez directement le vendeur. Convenez des conditions avant tout paiement.'],['Comment publier une annonce ?','Créez un compte, connectez-vous puis accédez à votre espace pour publier une annonce. Certaines publications peuvent être soumises à vérification.'],['Comment trouver un réparateur ?','Consultez les rubriques de réparation de téléphones et d’ordinateurs ainsi que le répertoire des ateliers.'],['Mobile Morocco garantit-il les transactions ?','Non. La plateforme ne reçoit pas le paiement des ventes et ne garantit ni l’état ni la livraison des produits. Vérifiez le produit et votre interlocuteur avant toute transaction.'],['Comment signaler une annonce ?','Écrivez à info@mobilemorocco.com en indiquant le lien de l’annonce et le motif du signalement.']],
  },
  {
    path: '/terms',
    title: 'Conditions générales d’utilisation | Mobile Morocco',
    description: 'Conditions générales d’utilisation de la plateforme Mobile Morocco.',
    heading: 'Conditions générales d’utilisation',
    body: 'Ces conditions encadrent l’accès et l’utilisation des services de publication et de consultation d’annonces de Mobile Morocco.',
    sections: [['Objet de la plateforme','Mobile Morocco propose des outils de publication, de consultation et de mise en relation dans les domaines des téléphones, de l’informatique, des accessoires, des pièces détachées et de la réparation.'],['Rôle de la plateforme','Les ventes, prestations, paiements, livraisons, garanties et négociations sont conclus directement entre les utilisateurs. Mobile Morocco n’est pas partie à ces accords.'],['Comptes et annonces','Les utilisateurs doivent fournir des informations exactes, protéger leurs identifiants et disposer des droits nécessaires sur les contenus publiés. Les contenus illicites, trompeurs ou portant atteinte aux droits d’autrui sont interdits.'],['Transactions','Les utilisateurs doivent vérifier l’identité de leur interlocuteur, l’état du produit ou du service, le prix et les modalités de remise avant toute transaction.'],['Contact','Pour toute question, contactez info@mobilemorocco.com. Ce texte constitue un cadre général d’utilisation et ne remplace pas un avis juridique adapté.']],
  },
  {
    path: '/privacy',
    title: 'Politique de confidentialité | Mobile Morocco',
    description: 'Politique de confidentialité de Mobile Morocco : informations traitées, utilisation, sécurité et demandes des utilisateurs.',
    heading: 'Politique de confidentialité',
    body: 'Cette page décrit les grandes catégories d’informations pouvant être traitées lors de l’utilisation de la plateforme et les finalités associées.',
    sections: [['Informations concernées','Selon votre utilisation, la plateforme peut traiter les informations de compte, coordonnées, profil, annonces publiées et messages adressés au support.'],['Utilisation','Ces informations servent au fonctionnement des comptes, à l’affichage des annonces et profils, à la mise en relation, à l’assistance, à la sécurité et à la prévention des abus.'],['Informations publiques','Les informations incluses dans une annonce ou un profil destiné au public peuvent être consultées par les visiteurs. Évitez de publier des données sensibles ou inutiles.'],['Prestataires techniques et sécurité','Le service s’appuie sur des prestataires techniques, notamment pour l’hébergement et les bases de données. Des mesures techniques et organisationnelles raisonnables sont utilisées pour protéger les informations.'],['Vos demandes','Pour demander l’accès, la rectification ou la suppression d’informations liées à votre compte, écrivez à info@mobilemorocco.com depuis l’adresse associée au compte.']],
  },
];

const esc = (value) => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
for (const page of pages) {
  const canonical = `https://www.mobilemorocco.com${page.path}`;
  const sections = (page.sections || page.faqs).map(([heading, body]) => `<section><h2>${esc(heading)}</h2><p>${esc(body)}</p></section>`).join('');
  const content = `<main lang="fr" dir="ltr"><nav aria-label="Fil d’Ariane"><a href="/">Accueil</a> / <span>${esc(page.title)}</span></nav><h1>${esc(page.heading)}</h1><p>${esc(page.body)}</p><div>${sections}</div><p><a href="/contact">Nous contacter</a> · <a href="/sitemap">Plan du site</a></p></main>`;
  const schema = { '@context':'https://schema.org', '@type': page.path === '/faq' ? 'FAQPage' : 'WebPage', name:page.title, description:page.description, url:canonical, inLanguage:'fr-MA', isPartOf:{'@type':'WebSite',name:'Mobile Morocco',url:'https://www.mobilemorocco.com/'}, ...(page.faqs ? { mainEntity: page.faqs.map(([question, answer]) => ({ '@type':'Question', name:question, acceptedAnswer:{ '@type':'Answer', text:answer } })) } : {}) };
  let html = template
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(page.title)} | Mobile Morocco</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${esc(page.description)}" />`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${canonical}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${esc(page.title)} | Mobile Morocco" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, `<meta property="og:description" content="${esc(page.description)}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/>/, `<meta property="og:url" content="${canonical}" />`)
    .replace('<div id="root"></div>', `<div id="root">${content}</div>`)
    .replace('</head>', `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script></head>`);
  const target = join(dist, page.path.slice(1), 'index.html');
  await mkdir(dirname(target), { recursive:true });
  await writeFile(target, html, 'utf8');
}
console.log(`Pre-rendered ${pages.length} public information pages.`);
