import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Star, ChevronRight, Store } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export interface StoreCardData {
  id: number | string;
  name: string;
  logo: string;
  type: string;
  location: string;
  rating: number;
  reviews: number;
  listings: number;
  verified?: boolean;
  directoryUnconfirmed?: boolean;
}

interface StoreCardProps {
  store: StoreCardData;
}

export function StoreCard({ store }: StoreCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <Link to={`/vendor/${store.id}`} className="block">
      <div className="rounded-xl border border-[#E7E2D9] bg-white p-5 group hover:border-[#D65B2A]/40 hover:bg-[#F5F2EC] transition-all duration-200">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-xl overflow-hidden bg-white flex-shrink-0 border border-[#E7E2D9]">
            {store.logo && !imageFailed && !/mobile[-_ ]?morocco|\/logo(?:[._/?-]|$)|brand-mark\.svg/i.test(store.logo) ? <img src={store.logo} alt={`Photo de ${store.name}`} onError={() => setImageFailed(true)} className="w-full h-full object-cover" loading="lazy" /> : <div className="flex h-full w-full items-center justify-center bg-[#F1EEE8] text-[#8A918F]" role="img" aria-label="Photo de boutique non fournie"><Store className="h-7 w-7" /></div>}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm text-[#17212B] group-hover:text-[#B95120] transition-colors truncate">
                {store.name}
              </h3>
            </div>
            <Badge variant="outline" className="text-[10px] border-[#E7E2D9] text-[#687482] mt-1">
              {store.type}
            </Badge>
            {store.directoryUnconfirmed && <Badge variant="outline" className="mt-1 border-amber-500 text-amber-700 text-[9px]">À confirmer</Badge>}
          </div>
        </div>

        <div className="flex items-center gap-3 mt-4 text-xs text-[#687482]">
          <span className="flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {store.location}
          </span>
          <span className="flex items-center gap-1">{store.reviews > 0 ? <><Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />{store.rating.toFixed(1)} <span className="text-[#687482]">({store.reviews})</span></> : <span>Pas encore d’avis</span>}</span>
        </div>

        <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#E7E2D9]">
          <span className="text-xs text-[#687482]">{store.listings} annonces</span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D65B2A]">Voir la boutique <ChevronRight className="h-3 w-3" /></span>
        </div>
      </div>
    </Link>
  );
}
