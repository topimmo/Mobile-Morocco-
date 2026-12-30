import { Link } from 'react-router-dom';

interface SidebarAdProps {
  className?: string;
  maxAds?: number;
}

/** A clearly labelled invitation, not a paid creative or a simulated campaign. */
export function SidebarAd({ className = '' }: SidebarAdProps) {
  return (
    <aside className={'rounded-xl border border-dashed border-[#D9B9A8] bg-[#FFF8F3] p-5 text-center ' + className} aria-label="Espace annonceur disponible">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#B95120]">Espace annonceur</p>
      <h3 className="mt-2 font-grotesk text-sm font-semibold text-[#17212B]">Donnez de la visibilité à votre marque</h3>
      <p className="mt-2 text-xs leading-relaxed text-[#71808D]">Présentez vos produits et services aux visiteurs de Mobile Morocco.</p>
      <Link to="/advertise" className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-lg bg-[#D65B2A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#B94A20]">Voir les offres publicitaires</Link>
    </aside>
  );
}
