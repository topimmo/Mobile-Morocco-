import { Link } from 'react-router-dom';
import { CirclePlus as PlusCircle, TriangleAlert as AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FooterAd } from '@/components/ads';

const FOOTER_CATEGORIES = [
  { label: 'Smartphones', path: '/phones' },
  { label: 'Pièces Téléphones', path: '/phone-parts' },
  { label: 'Ordinateurs', path: '/computers' },
  { label: 'Pièces Ordinateurs', path: '/computer-parts' },
  { label: 'Accessoires et équipements', path: '/equipment' },
];

const FOOTER_SERVICES = [
  { label: 'Réparation Téléphones', path: '/repair/phones' },
  { label: 'Réparation Ordinateurs', path: '/repair/computers' },
  { label: 'Ateliers de réparation', path: '/repair-shops' },
  { label: 'Boutiques', path: '/stores' },
  { label: 'Comparer', path: '/compare' },
];

const FOOTER_EXPLORE = [
  { label: 'À propos', path: '/about' },
  { label: 'Contact', path: '/contact' },
  { label: 'FAQ', path: '/faq' },
  { label: 'Mes favoris', path: '/favorites' },
  { label: 'Comparer les appareils', path: '/compare' },
  { label: 'Boutiques', path: '/stores' },
  { label: 'Services de réparation', path: '/repair/phones' },
  { label: 'Plan du site', path: '/sitemap' },
];

export function Footer() {
  return (
    <>
      <div dir="ltr" lang="fr" className="bg-[#F7F5F0] px-4 py-4">
        <div className="container mx-auto"><FooterAd /></div>
      </div>
      <footer dir="ltr" lang="fr" className="border-t border-[#E7E2D9] bg-[#172B3A]">
      <div className="border-b border-white/10">
        <div className="container mx-auto px-4 py-12">
          <div className="rounded-2xl p-8 md:p-12 border border-white/10 bg-white/[0.04] relative overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-br from-[#D65B2A]/10 via-transparent to-transparent" />
            <div className="relative flex flex-col md:flex-row items-center gap-6 md:gap-8">
              <div className="flex-1 text-center md:text-left">
                <h3 className="font-grotesk text-2xl md:text-3xl font-bold text-white mb-2">Vous avez quelque chose à vendre?</h3>
                <p className="text-white/70 text-base">Publiez votre annonce et touchez des acheteurs partout au Maroc.</p>
              </div>
              <Link to="/post-ad" className="flex-shrink-0">
                <Button size="lg" className="bg-[#D65B2A] hover:bg-[#B94A20] text-white font-semibold px-8 py-6 text-base shadow-lg gap-2"><PlusCircle className="h-5 w-5" />Publier une Annonce</Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="border-b border-white/10">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-start gap-4 rounded-xl p-5 bg-white/[0.04] border border-white/10">
            <AlertTriangle className="h-5 w-5 text-[#E7A45B] flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-[#F0C58F] text-sm mb-1">Avertissement</h4>
              <p className="text-xs text-white/65 leading-relaxed">Mobile Morocco est une plateforme de mise en relation et d'annonces. Nous ne participons à aucune transaction commerciale, paiement, expédition ou livraison. Toutes les négociations et accords sont conclus directement entre les utilisateurs.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-12">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-8">
          <div className="col-span-2 md:col-span-1">
            <Link to="/" aria-label="Mobile Morocco - Accueil" className="flex items-center gap-2.5 mb-4">
              <img src="/brand-mark.svg" alt="" className="h-10 w-10 object-contain" />
              <span className="font-grotesk text-lg font-bold tracking-tight text-white">Mobile<span className="text-[#E4774F]"> Morocco</span></span>
            </Link>
            <p className="text-sm text-white/65 mb-4 leading-relaxed">La plateforme marocaine dédiée aux annonces mobiles et technologiques.</p>

          </div>

          <div><h5 className="font-grotesk font-semibold text-white text-sm mb-4">Catégories</h5><ul className="space-y-2.5">{FOOTER_CATEGORIES.map((item) => <li key={item.path}><Link to={item.path} className="text-sm text-white/65 hover:text-[#E4774F] transition-colors">{item.label}</Link></li>)}</ul></div>
          <div><h5 className="font-grotesk font-semibold text-white text-sm mb-4">Services</h5><ul className="space-y-2.5">{FOOTER_SERVICES.map((item) => <li key={item.path}><Link to={item.path} className="text-sm text-white/65 hover:text-[#E4774F] transition-colors">{item.label}</Link></li>)}</ul></div>
          <div><h5 className="font-grotesk font-semibold text-white text-sm mb-4">Explorer</h5><ul className="space-y-2.5">{FOOTER_EXPLORE.map((item) => <li key={item.label}><Link to={item.path} className="text-sm text-white/65 hover:text-[#E4774F] transition-colors">{item.label}</Link></li>)}</ul></div>
          <div><h5 className="font-grotesk font-semibold text-white text-sm mb-4">Informations légales</h5><ul className="space-y-2.5">
            <li><Link to="/terms" className="text-sm text-white/65 hover:text-[#E4774F] transition-colors">Conditions d’utilisation</Link></li>
            <li><Link to="/privacy" className="text-sm text-white/65 hover:text-[#E4774F] transition-colors">Confidentialité</Link></li>
            <li><a href="mailto:info@mobilemorocco.com" className="text-sm text-white/65 hover:text-[#E4774F] transition-colors">info@mobilemorocco.com</a></li>
          </ul></div>
          <div><h5 className="font-grotesk font-semibold text-white text-sm mb-4">Votre espace</h5><ul className="space-y-2.5">
            <li><Link to="/register" className="text-sm text-white/65 hover:text-[#E4774F] transition-colors">Créer un compte</Link></li>
            <li><Link to="/login" className="text-sm text-white/65 hover:text-[#E4774F] transition-colors">Se connecter</Link></li>
            <li><Link to="/dashboard" className="text-sm text-white/65 hover:text-[#E4774F] transition-colors">Espace vendeur</Link></li>
          </ul></div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container mx-auto px-4 py-4 flex flex-col md:flex-row items-center justify-between gap-2 text-xs text-white/55">
          <p>© {new Date().getFullYear()} Mobile Morocco. Tous droits réservés. Plateforme d'annonces uniquement.</p>
          <p>Développé au Maroc</p>
        </div>
      </div>
      </footer>
    </>
  );
}
