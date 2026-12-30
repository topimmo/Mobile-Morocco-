import { Link } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { MapPin, Eye, Phone, Zap, ImageOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { isUsableListingImage } from '@/lib/publicListingImages';
import type { ListingCardData } from './ListingCard';

interface FeaturedListingCardProps {
  listing: ListingCardData;
}

function FeaturedListingImage({ src, alt }: { src?: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-[#F7F7F5]">
      {src && !failed ? (
        <img src={src} alt={alt} width={640} height={480} sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 33vw" loading="lazy" decoding="async"
          onError={() => setFailed(true)} className="h-full w-full object-contain p-2 sm:p-3" />
      ) : (
        <ImageOff className="h-10 w-10 text-gray-300" aria-label="Image indisponible" />
      )}
    </div>
  );
}

export function FeaturedListingCard({ listing }: FeaturedListingCardProps) {
  const priceLabel = listing.priceText || `${listing.price.toLocaleString('fr-MA')} MAD`;
  return (
    <Link to={`/listing/${listing.id}`} className="block h-full">
      <article className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E67E22]/30 bg-white transition-all duration-200 group hover:border-[#D65B2A] hover:shadow-md hover:-translate-y-0.5">
        <div className="flex items-center gap-1.5 border-b border-[#F3E5DC] bg-[#FDF6F1] px-3 py-2">
          <Zap className="h-3.5 w-3.5 shrink-0 text-[#D65B2A]" aria-hidden="true" />
          <span className="text-xs font-semibold text-[#B95120]">Annonce récente</span>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden bg-[#F7F7F5]">
          <FeaturedListingImage src={isUsableListingImage(listing.image) ? listing.image : null} alt={listing.title} />
          <Badge className="absolute top-2.5 left-2.5 bg-green-100 text-green-800 text-xs px-2 py-0.5 hover:bg-green-100">{listing.condition}</Badge>
          <div className="absolute top-2.5 right-2.5 flex items-center gap-1 px-2 py-1 rounded-md bg-black/60 text-xs text-white"><Eye className="h-3 w-3" aria-hidden="true" />{listing.views}</div>
        </div>
        <div className="flex flex-1 flex-col p-3 sm:p-4">
          <h3 className="font-semibold text-sm sm:text-base text-[#17212B] group-hover:text-[#B95120] transition-colors line-clamp-2 leading-snug min-h-[2.5rem]">{listing.title}</h3>
          <div className="mt-2 flex items-center gap-1.5 text-xs text-[#687482]">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{listing.location}</span>
          </div>
          <p className="mt-1.5 truncate text-xs text-[#687482]">Vendeur : {listing.seller}</p>
          <div className="mt-auto pt-3">
            <div className="flex items-center justify-between gap-2 border-t border-[#E7E2D9] pt-3">
              <span className="text-sm sm:text-base font-mono-jet font-bold text-[#B95120] leading-tight">{priceLabel}</span>
              <Button type="button" size="sm" variant="outline" disabled={!listing.phone}
                title={listing.phone ? 'Appeler le vendeur' : 'Téléphone indisponible'}
                aria-label={listing.phone ? `Appeler le vendeur de ${listing.title}` : 'Téléphone indisponible'}
                className="h-10 w-10 shrink-0 px-0 border-[#E67E22]/30 text-[#B95120] hover:bg-[#D65B2A] hover:text-white"
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (listing.phone) window.location.href = `tel:${listing.phone}`; }}>
                <Phone className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      </article>
    </Link>
  );
}
