import { Link } from 'react-router-dom';
import { PublicLayout } from '@/components/layout';
import { SEO } from '@/components/SEO';

const sections = [
  {
    title: 'Produits et équipements',
    description: 'Explorez les catégories de produits technologiques disponibles au Maroc.',
    links: [
      { path: '/category', label: 'Toutes les catégories' },
      { path: '/phones', label: 'Smartphones et téléphones' },
      { path: '/phone-parts', label: 'Pièces pour téléphones' },
      { path: '/computers', label: 'Ordinateurs' },
      { path: '/computer-parts', label: 'Pièces pour ordinateurs' },
      { path: '/equipment', label: 'Équipements informatiques' },
    ],
  },
  {
    title: 'Boutiques et services',
    description: 'Trouvez des vendeurs, des magasins et des professionnels de la réparation.',
    links: [
      { path: '/stores', label: 'Boutiques' },
      { path: '/repair/phones', label: 'Services de réparation' },
      { path: '/repair-shops', label: 'Ateliers de réparation' },
    ],
  },
];

export function SiteMapPage() {
  return (
    <PublicLayout>
      <SEO
        title="Plan du site"
        description="Accédez aux catégories de smartphones, ordinateurs, pièces, boutiques et services de réparation de Mobile Morocco."
        canonical="/sitemap"
      />
      <section className="container mx-auto max-w-5xl px-4 py-12">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-[#17212B]">Plan du site</h1>
          <p className="mt-2 text-sm text-[#687482]">Toutes les rubriques publiques de Mobile Morocco.</p>
        </header>
        <div className="grid gap-6 md:grid-cols-2">
          {sections.map((section) => (
            <section key={section.title} className="rounded-2xl border border-[#E7E2D9] bg-white p-6">
              <h2 className="text-xl font-semibold text-[#17212B]">{section.title}</h2>
              <p className="mt-2 text-sm text-[#687482]">{section.description}</p>
              <ul className="mt-5 space-y-3">
                {section.links.map((link) => (
                  <li key={link.path}>
                    <Link className="text-sm font-medium text-[#B95120] underline-offset-4 hover:underline" to={link.path}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </PublicLayout>
  );
}
