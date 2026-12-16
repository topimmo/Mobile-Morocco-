import { Link } from 'react-router-dom';
import { MapPin, Star, ChevronRight, Shield } from 'lucide-react';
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
  return (
    <Link to={`/vendor/${store.id}`} className="block">
      <div className="rounded-xl border border-[#E7E2D9] bg-white p-5 group hover:border-[#D65B2A]/40 hover:bg-[#F5F2EC] transition-all duration-200">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-xl overflow-hidden bg-white flex-shrink-0 border border-[#E7E2D9]">
            <img src={store.logo} alt={store.name} className="w-full h-full object-cover" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-sm text-[#17212B] group-hover:text-[#B95120] transition-colors truncate">
                {store.name}
              </h3>
              {store.verified && (
                <Shield className="h-3.5 w-3.5 text-[#174A3A] flex-shrink-0" />
              )}
            </div>
            <Badge variant="outline" className="text-[10px] border-[#E7E2D9] text-[#687482] mt-1">
              {store.type}
            </Badge>
            {store.directoryUnconfirmed && <Badge variant="outline" className="mt-1 ml-1 text-[10px] border-amber-300 text-amber-700">Fiche à confirmer</Badge>}
          </div>
        </div>

        <div className="flex items-center gap-3 mt-4 text-xs text-[#687482]">
          <span className="flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {store.location}
          </span>
          <span className="flex items-center gap-1">
            <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
            {store.rating}
            <span className="text-[#687482]">({store.reviews})</span>
          </span>
        </div>

        <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#E7E2D9]">
          <span className="text-xs text-[#687482]">{store.listings} annonces</span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D65B2A]">Voir la boutique <ChevronRight className="h-3 w-3" /></span>
        </div>
      </div>
    </Link>
  );
}
