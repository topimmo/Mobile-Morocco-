import { Link } from 'react-router-dom';
import { Home, Search } from 'lucide-react';
import { PublicLayout } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { SEO } from '@/components/SEO';

export function NotFoundPage() {
  return (
    <PublicLayout>
      <SEO title="Page introuvable" description="La page demandée n’existe pas ou a été déplacée." noindex />
      <section className="container mx-auto px-4 py-20 md:py-28 text-center">
        <p className="text-sm font-semibold tracking-widest text-[#D65B2A]">404</p>
        <h1 className="mt-3 text-3xl md:text-4xl font-bold text-[#17212B]">Cette page est introuvable</h1>
        <p className="mt-3 text-sm text-[#687482] max-w-lg mx-auto">Le lien est peut-être incorrect ou la page a été déplacée. Revenez à l’accueil ou recherchez un produit.</p>
        <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
          <Link to="/"><Button><Home className="h-4 w-4 mr-2" />Accueil</Button></Link>
          <Link to="/search"><Button variant="outline"><Search className="h-4 w-4 mr-2" />Rechercher</Button></Link>
        </div>
      </section>
    </PublicLayout>
  );
}
