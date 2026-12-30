import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Star, ChevronRight, Store, Wrench, Smartphone, Monitor, ImageOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export interface StoreCardProduct {
  id: string;
  title: string;
  price: number | null;
  image: string;
}

export interface StoreCardData {
  id: number | string;
  slug?: string | null;
  name: string;
  logo: string;
  type: string;
  location: string;
  rating: number;
  reviews: number;
  listings: number;
  verified?: boolean;
  directoryUnconfirmed?: boolean;
  verificationStatus?: string | null;
  products?: StoreCardProduct[];
}

interface StoreCardProps {
  store: StoreCardData;
}

function getStoreIllustration(type: string): string {
  const value = type.toLowerCase();
  if (/repair|réparation|reparateur|réparateur|maintenance|صيانة|إصلاح/.test(value)) return 'repair';
  if (/computer|informatique|ordinateur|pc|حاسوب|كمبيوتر/.test(value)) return 'computer';
  if (/phone|mobile|téléphone|هاتف|هواتف/.test(value)) return 'phone';
  return 'store';
}

function StoreImageFallback({ type }: { type: string }) {
  const kind = getStoreIllustration(type);
  const Icon = kind === 'repair' ? Wrench : kind === 'computer' ? Monitor : kind === 'phone' ? Smartphone : Store;
  const label = kind === 'repair' ? 'Photo réelle non fournie — illustration atelier de réparation' : kind === 'computer' ? 'Photo réelle non fournie — illustration magasin informatique' : kind === 'phone' ? 'Photo réelle non fournie — illustration magasin de téléphones' : 'Photo réelle non fournie — illustration magasin';
  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-[#E8F0F2] to-[#F5F2EC] text-[#526C78]" role="img" aria-label={label}>
      <Icon className="h-8 w-8" strokeWidth={1.5} />
      <span className="text-[8px] font-medium uppercase tracking-wide">Illustration</span>
    </div>
  );
}

function StoreProductImage({ product }: { product: StoreCardProduct }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-[#F5F2EC]">
      {!failed ? (
        <img src={product.image} alt={product.title} loading="lazy" decoding="async" width={320} height={240}
          sizes="(max-width: 640px) 40vw, 160px" onError={() => setFailed(true)}
          className="h-full w-full object-contain" />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-[#8A929A]" role="img" aria-label="Image du produit indisponible">
          <ImageOff className="h-6 w-6" />
        </div>
      )}
    </div>
  );
}

export function StoreCard({ store }: StoreCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const ownerConfirmed = store.verificationStatus === 'owner_confirmed' || store.verified === true;
  return (
    <Link to={`/seller/${encodeURIComponent(store.slug || String(store.id))}`} className="block h-full">
      <div className="h-full rounded-xl border border-[#E7E2D9] bg-white p-4 sm:p-5 group hover:border-[#D65B2A]/40 hover:bg-[#F5F2EC] transition-all duration-200">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-xl overflow-hidden bg-white flex-shrink-0 border border-[#E7E2D9]">
            {store.logo && !imageFailed && !/mobile[-_ ]?morocco|\/logo(?:[._/?-]|$)|brand-mark\.svg/i.test(store.logo)
              ? <img src={store.logo} alt={`Photo de ${store.name}`} onError={() => setImageFailed(true)} width={56} height={56} className="w-full h-full object-cover" loading="lazy" decoding="async" />
              : <StoreImageFallback type={store.type} />}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm text-[#17212B] group-hover:text-[#B95120] transition-colors truncate">{store.name}</h3>
            <Badge variant="outline" className="text-[10px] border-[#E7E2D9] text-[#687482] mt-1">{store.type}</Badge>
            <div className="mt-1"><Badge variant={ownerConfirmed ? 'default' : 'secondary'} className="text-[10px]">{ownerConfirmed ? 'Informations confirmées' : 'Fiche publique à confirmer'}</Badge></div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-4 text-xs text-[#687482]">
          <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{store.location}</span>
          <span className="flex items-center gap-1">{store.reviews > 0 ? <><Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />{store.rating.toFixed(1)} <span>({store.reviews})</span></> : <span>Pas encore d’avis</span>}</span>
        </div>
        {store.products && store.products.length > 0 ? (
          <div className="mt-4 border-t border-[#E7E2D9] pt-3">
            <p className="mb-2 text-xs font-semibold text-[#17212B]">Produits avec photos réelles</p>
            <div className="grid grid-cols-2 gap-2">
              {store.products.slice(0, 2).map(product => (
                <div key={product.id} className="min-w-0 rounded-lg border border-[#E7E2D9] bg-white p-2">
                  <StoreProductImage product={product} />
                  <p className="mt-1 line-clamp-2 text-[11px] font-medium text-[#17212B]">{product.title}</p>
                  {product.price != null && <p className="mt-1 text-xs font-bold text-[#B95120]">{product.price.toLocaleString('fr-MA')} DH</p>}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="mt-3 text-[11px] leading-5 text-[#687482]">{ownerConfirmed ? 'Aucun produit avec photo réelle fourni pour le moment.' : 'Les produits ne seront affichés qu’après confirmation par le commerçant.'}</p>
        )}
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#E7E2D9]">
          <span className="text-xs text-[#687482]">{store.listings} produits avec photos réelles</span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D65B2A]">Voir la boutique <ChevronRight className="h-3 w-3" /></span>
        </div>
      </div>
    </Link>
  );
}
