import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Eye, Phone, Heart, BarChart2 } from 'lucide-react';
import { useComparison } from '@/contexts/ComparisonContext';
import { useFavorites } from '@/contexts/FavoritesContext';
import { useToast } from '@/components/ui/use-toast';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface ListingCardData {
  id: number | string;
  title: string;
  price: number;
  condition: string;
  image: string;
  location: string;
  seller: string;
  sellerType: string;
  views: number;
  postedDate?: string;
  phone?: string | null;
}

interface ListingCardProps {
  listing: ListingCardData;
  variant?: 'default' | 'compact' | 'list';
  compareEnabled?: boolean;
  deviceType?: 'phone' | 'computer';
  selectForComparison?: boolean;
}

export function ListingCard({ listing, variant = 'default', compareEnabled = false, deviceType = 'phone', selectForComparison = false }: ListingCardProps) {
  const { addToComparison, isInComparison } = useComparison();
  const { addToFavorites, removeFromFavorites, isFavorite } = useFavorites();
  const navigate = useNavigate();
  const { toast } = useToast();
  const compareProduct = {
    id: String(listing.id),
    title: listing.title,
    price: listing.price,
    currency: 'MAD',
    condition: listing.condition === 'Neuf' ? 'new' as const : listing.condition === 'Reconditionné' ? 'refurbished' as const : 'used' as const,
    image: listing.image,
    sellerName: listing.seller,
    sellerRating: 0,
    location: listing.location,
    deviceType,
    specs: (listing as ListingCardData & { specs?: Record<string, string> }).specs,
  };
  const handleSelectForComparison = (event: React.MouseEvent) => {
    if (!selectForComparison) return;
    event.preventDefault();
    event.stopPropagation();
    const alreadyAdded = isInComparison(compareProduct.id);
    const added = addToComparison(compareProduct);
    if (!added) {
      toast({ title: 'تعذر إضافة الجهاز', description: 'تأكد من اختيار نفس نوع الأجهزة وأن عددها لا يتجاوز ثلاثة.', variant: 'destructive' });
      return;
    }
    if (!alreadyAdded) toast({ title: 'تمت الإضافة للمقارنة', description: 'تمت إضافة الجهاز إلى القائمة.' });
    navigate('/compare');
  };
  const favorite = isFavorite(compareProduct.id);
  const handleFavorite = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (favorite) removeFromFavorites(compareProduct.id);
    else addToFavorites(compareProduct);
    toast({ title: favorite ? 'تمت الإزالة من المفضلة' : 'تمت الإضافة إلى المفضلة' });
  };

  const handleCompare = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const alreadyAdded = isInComparison(compareProduct.id);
    const added = addToComparison(compareProduct);
    if (!added) {
      toast({ title: 'Limite atteinte', description: 'Vous pouvez comparer jusqu’à 3 appareils du même type. Retirez-en un pour changer de catégorie.', variant: 'destructive' });
    } else if (!alreadyAdded) {
      toast({ title: 'Ajouté à la comparaison', description: 'Ouvrez le comparateur pour voir les différences.' });
    }
  };
  if (variant === 'list') {
    return (
      <Link to={`/listing/${listing.id}`} className="block h-full" onClick={handleSelectForComparison}>
        <div className="flex h-full min-w-0 overflow-hidden rounded-xl border border-[#E7E2D9] bg-white transition-all duration-200 group hover:border-[#E67E22]/40 hover:bg-[#F5F2EC]">
          <div className="relative w-32 shrink-0 overflow-hidden sm:w-44 md:w-52">
            <img
              src={listing.image}
              alt={listing.title}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
            <Badge className="absolute top-2 left-2 bg-green-100 text-green-800 text-[10px] px-1.5 py-0.5">
              {listing.condition}
            </Badge>
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-between p-3 sm:p-4">
            <div>
              <h3 className="font-semibold text-[#17212B] group-hover:text-[#D65B2A] transition-colors line-clamp-1 text-sm sm:text-base">
                {listing.title}
              </h3>
              <div className="mt-1.5 flex min-w-0 items-center gap-2 text-xs text-[#687482]">
                <MapPin className="h-3 w-3" />
                <span className="min-w-0 truncate">{listing.location}</span>
                {listing.postedDate && (
                  <span className="ml-auto">• {listing.postedDate}</span>
                )}
              </div>
              <div className="mt-2 flex min-w-0 flex-wrap items-center gap-2">
                <Badge variant="outline" className="text-[10px] border-[#E7E2D9] text-[#687482]">
                  {listing.sellerType}
                </Badge>
                <span className="text-xs text-[#687482] truncate">{listing.seller}</span>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="whitespace-nowrap font-mono-jet text-base font-bold text-[#D65B2A] sm:text-lg">
                {listing.price.toLocaleString()} MAD
              </span>
              <div className="flex items-center gap-2">
                {compareEnabled && <Button size="icon" variant="outline" aria-label="Comparer cet appareil" title="Ajouter à la comparaison" onClick={handleCompare} className="h-8 w-8 border-[#E7E2D9] text-[#596675]"><BarChart2 className="h-4 w-4" /></Button>}
                <Button size="icon" variant="outline" aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={favorite} onClick={handleFavorite} className="h-8 w-8 border-[#E7E2D9] text-[#D65B2A]"><Heart className={`h-4 w-4 ${favorite ? 'fill-red-500 text-red-500' : ''}`} /></Button>
                <Button type="button" size="sm" variant="outline" disabled={!listing.phone} title={listing.phone ? 'Appeler le vendeur' : 'Téléphone indisponible'} onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (listing.phone) window.location.href = `tel:${listing.phone}`; }} className="border-[#E67E22]/30 text-[#D65B2A] hover:bg-[#D65B2A] hover:text-white text-xs h-8">
                  <Phone className="h-3 w-3 mr-1" />{listing.phone ? 'Appeler' : 'Indisponible'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link to={`/listing/${listing.id}`} className="block h-full" onClick={handleSelectForComparison}>
      <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-[#E7E2D9] bg-white transition-all duration-200 group hover:-translate-y-1 hover:border-[#E67E22]/40 hover:bg-[#F5F2EC] hover:shadow-lg hover:shadow-black/10">
        <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-[#F4F1EB]">
          <img
            src={listing.image}
            alt={listing.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <Badge className="absolute top-2.5 left-2.5 bg-green-100 text-green-800 text-[10px] px-2 py-0.5">
            {listing.condition}
          </Badge>
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-[10px] text-white backdrop-blur-sm">
            <Eye className="h-3 w-3" />
            {listing.views}
          </div>
          <div className="absolute bottom-2.5 right-2.5 flex items-center gap-2">
            {compareEnabled && <button type="button" aria-label="Comparer cet appareil" title="Ajouter à la comparaison" onClick={handleCompare} className="flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white transition-colors hover:bg-sky-600"><BarChart2 className="h-4 w-4" /></button>}
            <button type="button" aria-label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={favorite} onClick={handleFavorite} className="flex h-8 w-8 items-center justify-center rounded-full bg-black/65 backdrop-blur-sm text-white hover:text-red-300 transition-colors">
              <Heart className={`h-4 w-4 ${favorite ? 'fill-red-400 text-red-400' : ''}`} />
            </button>
          </div>
        </div>

        <div className="flex flex-1 flex-col p-3.5">
          <h3 className="font-semibold text-sm text-[#17212B] group-hover:text-[#D65B2A] transition-colors line-clamp-2 leading-snug min-h-[2.5rem]">
            {listing.title}
          </h3>

          <div className="mt-2 flex min-w-0 items-center gap-1.5 text-xs text-[#687482]">
            <MapPin className="h-3 w-3 flex-shrink-0" />
            <span className="min-w-0 truncate">{listing.location}</span>
          </div>

          <div className="flex items-center gap-2 mt-2">
            <Badge variant="outline" className="text-[10px] border-[#E7E2D9] text-[#687482] px-1.5 py-0">
              {listing.sellerType}
            </Badge>
            {listing.postedDate && (
              <span className="text-[10px] text-[#687482]">• {listing.postedDate}</span>
            )}
          </div>

          <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#E7E2D9] pt-3">
            <span className="text-base font-mono-jet font-bold text-[#D65B2A]">
              {listing.price.toLocaleString()} MAD
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={!listing.phone}
              title={listing.phone ? 'Appeler le vendeur' : 'Téléphone indisponible'}
              aria-label={listing.phone ? 'Appeler le vendeur' : 'Téléphone indisponible'}
              className="text-[#D65B2A] hover:bg-[#D65B2A]/10 text-xs h-7 px-2"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (listing.phone) window.location.href = `tel:${listing.phone}`; }}
            >
              <Phone className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </Link>
  );
}
