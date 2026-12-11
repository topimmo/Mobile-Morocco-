import { Link } from 'react-router-dom';
import { PublicLayout } from '@/components/layout/PublicLayout';
import SEO from '@/components/SEO';

const sections = [
  { title: 'Accueil et découverte', links: [
    ['Accueil', '/'], ['Plan du site', '/sitemap'], ['Boutiques', '/stores'],
  ]},
  { title: 'Produits et pièces', links: [
    ['Téléphones et smartphones', '/phones'], ['Ordinateurs', '/computers'],
    ['Pièces pour téléphones', '/phone-parts'], ['Pièces détachées', '/spare-parts'],
    ['Banque de téléphones donneurs', '/spare-parts/banque'],
    ['Pièces pour ordinateurs', '/computer-parts'], ['Accessoires et équipements', '/equipment'],
  ]},
  { title: 'Services', links: [
    ['Réparation de téléphones', '/repair/phones'], ['Réparation d’ordinateurs', '/repair/computers'],
    ['Ateliers de réparation', '/repair-shops'], ['Tous les services', '/services'],
  ]},
  { title: 'À propos et assistance', links: [
    ['À propos de Mobile Morocco', '/about'], ['Contact', '/contact'], ['Questions fréquentes', '/faq'],
    ['Conditions d’utilisation', '/terms'], ['Politique de confidentialité', '/privacy'],
  ]},
];

export function SiteMapPage() {
  return (
    <PublicLayout>
      <SEO
        title="Plan du site"
        description="Retrouvez les principales rubriques publiques de Mobile Morocco : téléphones, ordinateurs, pièces détachées, boutiques, réparation et informations."
        canonical="/sitemap"
      />
      <main className="min-h-[65vh] bg-[#F7F5F0]">
        <div className="mx-auto max-w-5xl px-4 py-12 sm:py-16">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#D65B2A]">Mobile Morocco</p>
          <h1 className="font-grotesk text-3xl font-bold tracking-tight text-[#17212B] sm:text-4xl">Plan du site</h1>
          <p className="mt-4 max-w-3xl text-base leading-8 text-[#596675]">
            Accédez rapidement aux principales rubriques publiques de la plateforme. Les annonces et profils individuels sont affichés dynamiquement selon les contenus publiés.
          </p>
          <div className="mt-9 grid gap-5 md:grid-cols-2">
            {sections.map((section) => (
              <section key={section.title} className="rounded-2xl border border-[#E7E2D9] bg-white p-6 shadow-sm">
                <h2 className="mb-4 text-lg font-bold text-[#17212B]">{section.title}</h2>
                <ul className="space-y-3">
                  {section.links.map(([label, path]) => (
                    <li key={path}>
                      <Link to={path} className="text-sm font-medium text-[#596675] underline decoration-transparent underline-offset-4 transition hover:text-[#D65B2A] hover:decoration-current">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </main>
    </PublicLayout>
  );
}
