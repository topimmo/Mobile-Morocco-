import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { SEO } from '@/components/SEO';
import ProductComparison from '@/components/ProductComparison';

export function ComparisonPage() {
  return (
    <>
      <SEO
        title="Comparer les produits - Mobile Morocco"
        description="Comparez jusqu'à 3 produits côte à côte pour faire le meilleur choix"
        canonical="/compare"
        noindex
      />
      <div className="public-site min-h-screen w-full min-w-0 max-w-full overflow-x-hidden bg-[#F7F5F0]">
        <Navigation />
        <main className="mx-auto w-full min-w-0 max-w-7xl px-3 py-5 sm:px-4 sm:py-8">
          <ProductComparison />
        </main>
        <Footer />
      </div>
    </>
  );
}
