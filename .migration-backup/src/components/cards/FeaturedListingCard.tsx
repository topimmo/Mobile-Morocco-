import { Link } from 'react-router-dom';
import { MapPin, Eye, Phone, Zap } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { ListingCardData } from './ListingCard';

interface FeaturedListingCardProps {
  listing: ListingCardData;
}

export function FeaturedListingCard({ listing }: FeaturedListingCardProps) {
  return (
    <Link to={`/listing/${listing.id}`} className="block h-full">
      <div className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#E67E22]/30 bg-white transition-all duration-200 group hover:-translate-y-1 hover:border-[#E67E22]/60 hover:shadow-lg hover:shadow-orange-500/10">
        {/* Featured Badge */}
        <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-r from-[#E67E22] to-[#D35400] px-3 py-1.5 flex items-center gap-1.5">
          <Zap className="h-3 w-3 text-white" />
          <span className="text-[10px] font-semibold text-white uppercase tracking-wider">Annonce récente</span>
        </div>

        <div className="relative mt-7 aspect-[4/3] w-full shrink-0 overflow-hidden bg-[#F4F1EB]">
          <img
            src={listing.image}
            alt={listing.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <Badge className="absolute left-2.5 top-2.5 bg-green-600 text-white text-[10px] px-2 py-0.5">
            {listing.condition}
          </Badge>
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[10px] text-white backdrop-blur-sm">
            <Eye className="h-3 w-3" />
            {listing.views}
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
        </div>

        <div className="flex flex-1 flex-col p-4">
          <h3 className="line-clamp-2 min-h-10 text-sm font-semibold leading-snug text-[#17212B] transition-colors group-hover:text-[#D65B2A]">
            {listing.title}
          </h3>

          <div className="mt-2 flex min-w-0 items-center gap-2 text-xs text-[#687482]">
            <MapPin className="h-3 w-3" />
            <span className="min-w-0 truncate">{listing.location}</span>
            <span className="ml-auto max-w-[45%] truncate text-[#687482]">Par {listing.seller}</span>
          </div>

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#E7E2D9] pt-3">
            <span className="whitespace-nowrap font-mono-jet text-base font-bold text-[#D65B2A] sm:text-lg">
              {listing.price.toLocaleString()} MAD
            </span>
            <Button
              size="sm"
              className="h-8 gap-1 bg-[#D65B2A] text-xs text-white hover:bg-[#B94A20]"
              disabled={!listing.phone}
              title={listing.phone ? 'Appeler le vendeur' : 'Téléphone indisponible'}
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (listing.phone) window.location.href = `tel:${listing.phone}`; }}
            >
              <Phone className="h-3.5 w-3.5" />
              Contacter
            </Button>
          </div>
        </div>
      </div>
    </Link>
  );
}
