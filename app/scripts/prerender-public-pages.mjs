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

  {
    path: '/phones',
    title: 'Smartphones au Maroc | Annonces et vendeurs',
    description: 'Consultez les annonces de smartphones au Maroc. Comparez les modèles, les prix et les informations publiées, puis contactez directement le vendeur.',
    heading: 'Acheter et comparer des smartphones au Maroc',
    body: 'Mobile Morocco aide les acheteurs au Maroc à découvrir des annonces de téléphones et smartphones publiées par des vendeurs. Consultez les informations disponibles sur chaque appareil, vérifiez son état et son prix, puis contactez directement le vendeur avant toute transaction.',
    sections: [['Que trouver dans cette rubrique ?','Des annonces de téléphones et smartphones, avec les détails fournis par chaque vendeur : marque, modèle, état, prix et photos lorsqu’ils sont disponibles.'],['Comment choisir un téléphone ?','Comparez le modèle, la capacité de stockage, l’état de la batterie, l’état général, les accessoires et le prix. Demandez au vendeur de confirmer les informations avant de vous déplacer.'],['Acheter en toute prudence','Mobile Morocco met les utilisateurs en relation et ne reçoit pas le paiement. Vérifiez le téléphone et convenez directement des modalités avec le vendeur.']],
    faqs: [['Où trouver des smartphones à vendre au Maroc ?','Consultez les annonces de smartphones sur Mobile Morocco et contactez directement le vendeur de chaque annonce.'],['Mobile Morocco vend-il les téléphones ?','Non. La plateforme héberge des annonces publiées par les utilisateurs et facilite la mise en relation.'],['Les prix sont-ils garantis ?','Non. Le prix affiché est communiqué par l’annonceur et doit être confirmé directement auprès de lui.']],
  },
  {
    path: '/computers',
    title: 'Ordinateurs au Maroc | Annonces et équipements',
    description: 'Découvrez des annonces d’ordinateurs portables et de matériel informatique au Maroc. Comparez les caractéristiques et contactez les vendeurs.',
    heading: 'Ordinateurs et matériel informatique au Maroc',
    body: 'Cette rubrique rassemble les annonces d’ordinateurs publiées sur Mobile Morocco. Consultez les détails disponibles et comparez les appareils selon leur marque, modèle, processeur, mémoire, stockage, état et prix.',
    sections: [['Informations à comparer','Vérifiez notamment le processeur, la mémoire RAM, le stockage SSD ou HDD, l’écran, la batterie pour un ordinateur portable, l’état général et les accessoires.'],['Contacter le vendeur','Chaque annonce est publiée par son vendeur. Posez vos questions et vérifiez les caractéristiques avant de conclure.']],
    faqs: [['Quels ordinateurs puis-je trouver ?','La rubrique permet de consulter les annonces d’ordinateurs publiées et approuvées sur la plateforme. Les disponibilités varient selon les vendeurs.'],['Puis-je comparer les caractéristiques ?','Oui. Utilisez les informations détaillées de chaque annonce et les outils de comparaison disponibles sur le site.']],
  },
  {
    path: '/phone-parts',
    title: 'Pièces détachées pour téléphones au Maroc',
    description: 'Recherchez des pièces détachées pour téléphones au Maroc et vérifiez la marque, le modèle et la compatibilité annoncés.',
    heading: 'Pièces détachées pour téléphones au Maroc',
    body: 'Mobile Morocco permet de découvrir des annonces de pièces détachées pour téléphones. Pour éviter les erreurs de compatibilité, comparez précisément la marque et la référence du téléphone avec les informations communiquées par le vendeur.',
    sections: [['Compatibilité avant achat','Confirmez la référence exacte de l’appareil et la version de la pièce. Demandez des photos réelles et vérifiez si la pièce est neuve, d’occasion ou issue d’un téléphone donneur.'],['Pièces recherchées','Les annonces peuvent concerner des écrans, batteries, caméras, cartes mères, connecteurs, boutons et autres composants selon les publications disponibles.']],
    faqs: [['Comment trouver une pièce compatible ?','Recherchez par marque et modèle exact, puis demandez au vendeur de confirmer la compatibilité avec la référence complète de votre téléphone.'],['Les pièces sont-elles toutes neuves ?','Non. L’état dépend de chaque annonce : vérifiez la description et les photos auprès du vendeur.']],
  },
  {
    path: '/spare-parts',
    title: 'Pièces et téléphones donneurs au Maroc',
    description: 'Trouvez des annonces de pièces de rechange et de téléphones donneurs au Maroc. Vérifiez les composants disponibles et leur état.',
    heading: 'Pièces de rechange et téléphones donneurs',
    body: 'Cette rubrique regroupe les annonces de pièces détachées et de téléphones donneurs publiées sur Mobile Morocco. Les informations sur les composants récupérables et leur état doivent être vérifiées dans chaque annonce auprès du vendeur.',
    sections: [['Banque de pièces','Les téléphones donneurs peuvent être proposés pour récupérer des composants tels que l’écran, la batterie, la caméra ou la carte mère. La disponibilité et l’état varient selon l’appareil.'],['Vérifier avant commande','Demandez la référence exacte, des photos sous plusieurs angles et la confirmation du fonctionnement de la pièce recherchée.']],
    faqs: [['Qu’est-ce qu’un téléphone donneur ?','C’est un téléphone proposé principalement pour récupérer certaines pièces réutilisables. Chaque composant doit être décrit et vérifié séparément.'],['Comment demander une pièce rare ?','Consultez les annonces disponibles et contactez les vendeurs en indiquant la marque, le modèle exact et la pièce recherchée.']],
  },
  {
    path: '/computer-parts',
    title: 'Pièces informatiques au Maroc',
    description: 'Consultez les annonces de composants et pièces pour ordinateurs au Maroc. Vérifiez les références et la compatibilité avant achat.',
    heading: 'Composants et pièces pour ordinateurs',
    body: 'Découvrez les annonces de pièces et composants informatiques publiées sur Mobile Morocco. Vérifiez les références techniques et la compatibilité avec votre ordinateur avant de contacter le vendeur.',
    sections: [['Compatibilité technique','Comparez les références, le format, les connecteurs, les dimensions et les exigences électriques selon le composant.'],['État et garantie','Demandez si la pièce est neuve ou d’occasion, si elle a été testée et quelles conditions le vendeur propose.']],
  },
  {
    path: '/equipment',
    title: 'Accessoires et équipements électroniques au Maroc',
    description: 'Parcourez les annonces d’accessoires et équipements électroniques au Maroc et contactez directement les vendeurs.',
    heading: 'Accessoires et équipements électroniques',
    body: 'Retrouvez les annonces d’accessoires et d’équipements publiées sur Mobile Morocco. Consultez les photos, les références, l’état et les conditions indiquées par chaque vendeur.',
    sections: [['Avant de choisir','Vérifiez la compatibilité, les connectiques, la puissance, les dimensions et le contenu exact du colis.'],['Annonces disponibles','Les produits visibles dépendent des annonces publiées et approuvées par les utilisateurs.']],
  },
  {
    path: '/gaming',
    title: 'Gaming et jeux vidéo au Maroc',
    description: 'Découvrez les annonces de matériel gaming et d’équipements de jeux vidéo au Maroc.',
    heading: 'Matériel gaming et jeux vidéo au Maroc',
    body: 'Explorez les annonces de matériel gaming et de jeux vidéo publiées sur Mobile Morocco. Comparez les caractéristiques, l’état et les accessoires inclus, puis contactez le vendeur.',
    sections: [['Équipements','Selon les annonces, cette rubrique peut présenter des consoles, accessoires, périphériques et équipements gaming.'],['Conseils avant achat','Vérifiez le fonctionnement, les références exactes, les accessoires inclus et l’état réel du matériel.']],
  },
  {
    path: '/repair/phones',
    title: 'Réparation de téléphones au Maroc | Services',
    description: 'Trouvez des services de réparation de téléphones au Maroc et contactez les prestataires pour connaître les délais et tarifs.',
    heading: 'Services de réparation de téléphones au Maroc',
    body: 'Mobile Morocco aide les particuliers à découvrir des prestataires proposant des services de réparation de téléphones. Les prestations, tarifs et délais sont définis directement avec chaque professionnel.',
    sections: [['Prestations possibles','Les professionnels peuvent proposer le diagnostic, le remplacement d’écran ou de batterie, la réparation de connecteurs et d’autres interventions selon leurs compétences.'],['Demander un devis','Décrivez la marque, le modèle et la panne. Demandez le prix, le délai, les pièces utilisées et les conditions de garantie avant de confier votre appareil.']],
    faqs: [['Comment trouver un réparateur de téléphone ?','Consultez les services et ateliers référencés sur Mobile Morocco, filtrez par ville lorsque cette option est disponible et contactez le prestataire.'],['Mobile Morocco fixe-t-il les tarifs ?','Non. Les tarifs et conditions sont communiqués par chaque prestataire.']],
  },
  {
    path: '/repair/computers',
    title: 'Réparation d’ordinateurs au Maroc',
    description: 'Découvrez des services de réparation d’ordinateurs et contactez les techniciens au Maroc pour un diagnostic ou un devis.',
    heading: 'Réparation d’ordinateurs et assistance informatique',
    body: 'Cette rubrique aide à trouver des professionnels proposant des services de réparation et d’assistance informatique au Maroc. Expliquez la panne et demandez un diagnostic avant toute intervention.',
    sections: [['Interventions possibles','Selon les compétences du prestataire : diagnostic matériel, réparation, remplacement de composants, maintenance et assistance logicielle.'],['Avant de confier votre ordinateur','Sauvegardez vos données lorsque cela est possible et demandez les conditions de diagnostic, le devis et les délais.']],
  },
  {
    path: '/repair-shops',
    title: 'Ateliers de réparation au Maroc',
    description: 'Recherchez des ateliers de réparation de téléphones et d’ordinateurs au Maroc, par ville et spécialité.',
    heading: 'Trouver un atelier de réparation au Maroc',
    body: 'Mobile Morocco présente un répertoire d’ateliers de réparation référencés sur la plateforme. Consultez les informations publiées, les spécialités et les coordonnées disponibles, puis contactez directement l’atelier.',
    sections: [['Choisir un atelier','Comparez les spécialités, la localisation et les informations de contact. Demandez un diagnostic et un devis avant toute réparation.'],['Informations des professionnels','Les coordonnées et descriptions sont fournies par les ateliers et peuvent évoluer. Confirmez les horaires et la disponibilité avant de vous déplacer.']],
  },
  {
    path: '/services',
    title: 'Services de réparation au Maroc | Mobile Morocco',
    description: 'Parcourez les services de réparation de téléphones et d’ordinateurs proposés par des prestataires au Maroc.',
    heading: 'Services de réparation et assistance technique',
    body: 'Le répertoire Mobile Morocco permet de découvrir des services de réparation publiés par des professionnels. Les visiteurs peuvent consulter les descriptions et contacter les prestataires pour obtenir des informations à jour.',
    sections: [['Téléphones et smartphones','Recherchez un service de diagnostic, de réparation ou de remplacement de composants.'],['Ordinateurs','Découvrez les services d’assistance et de réparation informatique selon les annonces disponibles.'],['Devis et conditions','Les tarifs, délais et garanties éventuelles sont à confirmer directement auprès du prestataire.']],
  },
  {
    path: '/stores',
    title: 'Boutiques de téléphonie et informatique au Maroc',
    description: 'Découvrez les boutiques et vendeurs de téléphones, ordinateurs, accessoires et pièces détachées référencés au Maroc.',
    heading: 'Boutiques de téléphonie et informatique au Maroc',
    body: 'Mobile Morocco aide les visiteurs à découvrir des boutiques et vendeurs référencés dans les domaines de la téléphonie et de l’informatique. Consultez les profils disponibles, leur localisation et leurs annonces approuvées.',
    sections: [['Consulter un profil','Les profils peuvent présenter une description, des coordonnées, un site web et les produits publiés par la boutique.'],['Contacter une boutique','Vérifiez directement la disponibilité, le prix et les conditions de vente avec le professionnel.']],
  },


  {
    path: '/spare-parts/banque',
    title: 'Banque de téléphones donneurs et pièces récupérables au Maroc',
    description: 'Consultez les annonces de téléphones donneurs au Maroc et vérifiez les composants disponibles, leur état et la référence exacte du modèle.',
    heading: 'Banque de téléphones donneurs et pièces récupérables',
    body: 'Cette rubrique est destinée aux personnes qui recherchent des composants issus de téléphones donneurs. Chaque annonce doit préciser le modèle exact, les pièces proposées et l’état de chaque composant. Confirmez ces informations et la disponibilité directement avec le vendeur.',
    sections: [['Pièces et composants','Les annonces peuvent mentionner des écrans, batteries, caméras, cartes mères, connecteurs ou autres composants. La présence et le fonctionnement de chaque pièce doivent être confirmés séparément.'],['Informations à demander','Demandez la référence exacte du téléphone donneur, des photos réelles de plusieurs côtés et l’état de la pièce recherchée avant tout accord.']],
    faqs: [['Comment rechercher une pièce issue d’un téléphone donneur ?','Indiquez la marque, le modèle exact et le composant recherché, puis vérifiez l’état et la compatibilité auprès du vendeur.'],['Toutes les pièces d’un téléphone donneur fonctionnent-elles ?','Non. Le fonctionnement doit être indiqué pour chaque composant et confirmé directement avec le vendeur.']],
  },
  {
    path: '/computer-repair',
    title: 'Dépannage et réparation informatique au Maroc',
    description: 'Trouvez des professionnels proposant du dépannage et de la réparation informatique au Maroc.',
    heading: 'Dépannage et réparation informatique au Maroc',
    body: 'Mobile Morocco aide les visiteurs à découvrir des professionnels proposant du dépannage informatique, du diagnostic et de la réparation d’ordinateurs. Les prestations et conditions sont à confirmer directement auprès du professionnel.',
    sections: [['Décrire la panne','Précisez le type d’ordinateur, la marque, le modèle et les symptômes observés pour faciliter le premier échange.'],['Demander un devis','Avant toute intervention, demandez le coût du diagnostic, le devis, le délai estimé et les conditions applicables aux pièces remplacées.']],
  },

];

const esc = (value) => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
for (const page of pages) {
  const canonical = `https://www.mobilemorocco.com${page.path}`;
  const sections = (page.sections || page.faqs).map(([heading, body]) => `<section><h2>${esc(heading)}</h2><p>${esc(body)}</p></section>`).join('');
  const content = `<main lang="fr" dir="ltr"><nav aria-label="Fil d’Ariane"><a href="/">Accueil</a> / <span>${esc(page.title)}</span></nav><h1>${esc(page.heading)}</h1><p>${esc(page.body)}</p><div>${sections}</div><p><a href="/contact">Nous contacter</a> · <a href="/sitemap">Plan du site</a></p></main>`;
  const schema = { '@context':'https://schema.org', '@type': page.faqs ? 'FAQPage' : (['/phones','/computers','/phone-parts','/spare-parts','/computer-parts','/equipment','/gaming','/repair/phones','/repair/computers','/repair-shops','/services','/stores'].includes(page.path) ? 'CollectionPage' : 'WebPage'), name:page.title, description:page.description, url:canonical, inLanguage:'fr-MA', isPartOf:{'@type':'WebSite',name:'Mobile Morocco',url:'https://www.mobilemorocco.com/'}, ...(page.faqs ? { mainEntity: page.faqs.map(([question, answer]) => ({ '@type':'Question', name:question, acceptedAnswer:{ '@type':'Answer', text:answer } })) } : {}) };
  let html = template
  .replace(/<title>[^<]*<\/title>/, `<title>${esc(homepage.title)} | Mobile Morocco</title>`)
  .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${esc(homepage.description)}" />`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/>/, `<link rel="canonical" href="${canonical}" />`)
  .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${esc(homepage.title)} | Mobile Morocco" />`)
  .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, `<meta property="og:description" content="${esc(homepage.description)}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/>/, `<meta property="og:url" content="${canonical}" />`)
    .replace('<div id="root"></div>', `<div id="root">${content}</div>`)
    .replace('</head>', `<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script></head>`);
  const target = join(dist, page.path.slice(1), 'index.html');
  await mkdir(dirname(target), { recursive:true });
  await writeFile(target, html, 'utf8');
}

const homepage = {
  title: 'Annonces de téléphones, smartphones et informatique au Maroc',
  description: 'Achetez et vendez des téléphones, smartphones, ordinateurs, pièces détachées et accessoires au Maroc. Découvrez les boutiques et services de réparation référencés par ville.',
};
const homepageContent = `<main lang="fr" dir="ltr">
  <nav aria-label="Fil d’Ariane"><a href="/">Accueil</a> / <span>Mobile Morocco</span></nav>
  <h1>Petites annonces de téléphones, smartphones et informatique au Maroc</h1>
  <p>Mobile Morocco est une plateforme marocaine de petites annonces et de mise en relation. Parcourez les rubriques de téléphones, smartphones, ordinateurs, pièces détachées et accessoires, ou découvrez les boutiques et les services de réparation référencés au Maroc.</p>
  <section><h2>Annonces de smartphones et téléphones au Maroc</h2><p>Comparez les informations publiées sur les téléphones neufs et d’occasion, les modèles, les prix et les photos disponibles. Vérifiez les caractéristiques et contactez directement le vendeur avant tout achat.</p><p><a href="/phones">Voir les annonces de smartphones</a></p></section>
  <section><h2>Ordinateurs et matériel informatique</h2><p>Explorez les annonces d’ordinateurs portables, de matériel informatique, de composants et d’équipements. Consultez les détails de chaque annonce et confirmez la disponibilité auprès du vendeur.</p><p><a href="/computers">Voir les ordinateurs</a> · <a href="/computer-parts">Pièces informatiques</a></p></section>
  <section><h2>Pièces détachées et accessoires</h2><p>Recherchez des pièces pour téléphones et ordinateurs, des composants et des accessoires. Vérifiez toujours la référence et la compatibilité avec le vendeur.</p><p><a href="/phone-parts">Pièces pour téléphones</a> · <a href="/equipment">Accessoires et équipements</a></p></section>
  <section><h2>Réparation de téléphones et d’ordinateurs au Maroc</h2><p>Découvrez les ateliers et les prestataires de réparation référencés. Consultez les spécialités et les informations de localisation disponibles, puis demandez un devis directement au professionnel.</p><p><a href="/repair/phones">Réparation de téléphones</a> · <a href="/repair/computers">Réparation d’ordinateurs</a> · <a href="/repair-shops">Ateliers par ville et quartier</a></p></section>
  <section><h2>Boutiques et vendeurs au Maroc</h2><p>Consultez les profils publics des boutiques et vendeurs, les annonces approuvées et les informations qu’ils ont choisi de publier.</p><p><a href="/stores">Découvrir les boutiques</a> · <a href="/sitemap">Plan du site</a></p></section>
  <section><h2>Conseils pour acheter en toute prudence</h2><p>Vérifiez l’état réel du produit, ses caractéristiques, son prix et l’identité de votre interlocuteur. Mobile Morocco facilite la mise en relation ; les accords et transactions sont conclus directement entre acheteurs et vendeurs.</p></section>
  <p><a href="/about">À propos</a> · <a href="/contact">Contacter Mobile Morocco</a></p>
</main>`;
let homepageHtml = template
  .replace(/<title>[^<]*<\/title>/, `<title>${esc(homepage.title)} | Mobile Morocco</title>`)
  .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${esc(homepage.description)}" />`)
  .replace(/<meta property="og:title" content="[^"]*"\s*\/>/, `<meta property="og:title" content="${esc(homepage.title)} | Mobile Morocco" />`)
  .replace(/<meta property="og:description" content="[^"]*"\s*\/>/, `<meta property="og:description" content="${esc(homepage.description)}" />`)
  .replace('<div id="root"></div>', `<div id="root">${homepageContent}</div>`);
await writeFile(join(dist, 'index.html'), homepageHtml, 'utf8');

console.log(`Pre-rendered ${pages.length} public information pages.`);
