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
}

interface StoreCardProps {
  store: StoreCardData;
}

export function StoreCard({ store }: StoreCardProps) {
  return (
    <Link to={`/vendor/${store.id}`} className="block">
      <div className="h-full rounded-xl border border-[#DFE8F1] bg-white p-5 group hover:border-[#D65B2A]/40 hover:bg-[#F5F2EC] transition-all duration-200">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-xl overflow-hidden bg-white flex-shrink-0 border border-[#E7E2D9]">
            <img
              src={store.logo || '/brand-mark.svg'}
              alt={store.name}
              loading="lazy"
              decoding="async"
              onError={(event) => {
                const image = event.currentTarget;
                if (image.dataset.fallbackApplied) return;
                image.dataset.fallbackApplied = 'true';
                image.src = '/brand-mark.svg';
                image.className = 'w-full h-full object-contain bg-[#F2F5F7] p-2';
              }}
              className="w-full h-full object-contain bg-[#F7F9FB] p-1"
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="font-semibold text-base text-[#17212B] group-hover:text-[#B95120] transition-colors truncate">
                {store.name}
              </h3>
              {store.verified && (
                <Shield className="h-3.5 w-3.5 text-[#174A3A] flex-shrink-0" />
              )}
            </div>
            <Badge variant="outline" className="text-[10px] border-[#E7E2D9] text-[#687482] mt-1">
              {store.type}
            </Badge>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 mt-4 text-sm text-[#596B7D]">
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
          <span className="text-sm text-[#596B7D]">{store.listings} annonces</span>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D65B2A]">Voir la boutique <ChevronRight className="h-3 w-3" /></span>
        </div>
      </div>
    </Link>
  );
}
