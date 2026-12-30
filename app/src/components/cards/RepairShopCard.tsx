import { ExternalLink, Globe, ImageOff, MapPin, MessageCircle, Phone, ShieldCheck, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getSafeExternalWebsiteUrl } from '@/lib/publicWebsite';

export interface RepairShopCardLabels {
  confirmed: string;
  unconfirmed: string;
  noImage: string;
  noDescription: string;
  call: string;
  callUnavailable: string;
  whatsapp: string;
  website: string;
  map: string;
}

export interface RepairShopCardData {
  id: string;
  name: string;
  description: string;
  location: string;
  address: string;
  phone: string | null;
  whatsapp: string | null;
  website: string | null;
  image: string | null;
  specialties: string[];
  directoryOwnerConfirmed: boolean;
  directoryUnconfirmed: boolean;
  directoryNotice: string | null;
  latitude: number | null;
  longitude: number | null;
}

interface RepairShopCardProps {
  shop: RepairShopCardData;
  labels: RepairShopCardLabels;
  isRTL?: boolean;
  onPhoneClick?: () => void;
  onWhatsAppClick?: () => void;
}

function getWhatsAppNumber(value: string): string {
  return value.replace(/\D/g, '').replace(/^0/, '212');
}

export function RepairShopCard({
  shop,
  labels,
  isRTL = false,
  onPhoneClick,
  onWhatsAppClick,
}: RepairShopCardProps) {
  const mapUrl = shop.latitude !== null && shop.longitude !== null
    ? 'https://www.google.com/maps?q=' + shop.latitude + ',' + shop.longitude
    : shop.address
      ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([shop.name, shop.address, shop.location, 'Morocco'].join(' '))
      : null;
  const websiteUrl = getSafeExternalWebsiteUrl(shop.website);
  const whatsappNumber = shop.whatsapp ? getWhatsAppNumber(shop.whatsapp) : '';

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#E7E2D9] bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="relative aspect-[16/9] overflow-hidden bg-[#F5F2EC]">
        {shop.image ? (
          <img src={shop.image} alt={shop.name} loading="lazy" decoding="async" width={800} height={450} sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-[#9AA4AD]" role="img" aria-label={labels.noImage}>
            <ImageOff className="h-9 w-9" />
            <span className="text-xs">{labels.noImage}</span>
          </div>
        )}
        <div className={'absolute top-3 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#174A3A] shadow-sm ' + (isRTL ? 'right-3' : 'left-3')}>
          {shop.directoryOwnerConfirmed
            ? <><ShieldCheck className="h-3.5 w-3.5" />{labels.confirmed}</>
            : <><Wrench className="h-3.5 w-3.5" />{labels.unconfirmed}</>}
        </div>
      </div>
      <div className={'flex flex-1 flex-col gap-3 p-4 sm:p-5 ' + (isRTL ? 'text-right' : '')}>
        <div className={'flex items-start gap-3 ' + (isRTL ? 'flex-row-reverse' : '')}>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F2EC]">
            <Wrench className="h-5 w-5 text-[#D65B2A]" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold leading-6 text-[#17212B]">{shop.name}</h2>
            <p className={'mt-1 flex items-center gap-1 text-xs text-[#687482] ' + (isRTL ? 'flex-row-reverse' : '')}>
              <MapPin className="h-3.5 w-3.5 shrink-0" />{shop.location}
            </p>
          </div>
        </div>
        {shop.directoryUnconfirmed && shop.directoryNotice && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">{shop.directoryNotice}</p>
        )}
        <p className="line-clamp-3 min-h-[3.75rem] text-sm leading-6 text-[#596675]">{shop.description || labels.noDescription}</p>
        {shop.specialties.length > 0 && (
          <div className={'flex flex-wrap gap-1.5 ' + (isRTL ? 'flex-row-reverse' : '')}>
            {shop.specialties.slice(0, 5).map(tag => <span key={tag} className="rounded-full bg-[#F5F2EC] px-2.5 py-1 text-xs text-[#596675]">{tag}</span>)}
            {shop.specialties.length > 5 && <span className="px-1 py-1 text-xs text-[#687482]">+{shop.specialties.length - 5}</span>}
          </div>
        )}
        {shop.address && (
          <p className={'flex items-start gap-1.5 text-xs text-[#687482] ' + (isRTL ? 'flex-row-reverse' : '')}>
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span>{shop.address}</span>
          </p>
        )}
        <div className={'mt-auto flex flex-wrap gap-2 border-t border-[#E7E2D9] pt-3 ' + (isRTL ? 'flex-row-reverse' : '')}>
          {shop.phone ? (
            <a href={'tel:' + shop.phone} onClick={onPhoneClick}><Button size="sm"><Phone className="mr-1 h-4 w-4" />{labels.call}</Button></a>
          ) : <Button size="sm" disabled variant="outline">{labels.callUnavailable}</Button>}
          {whatsappNumber && (
            <a href={'https://wa.me/' + whatsappNumber} onClick={onWhatsAppClick} target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="outline"><MessageCircle className="mr-1 h-4 w-4" />{labels.whatsapp}</Button>
            </a>
          )}
          {websiteUrl && <a href={websiteUrl} target="_blank" rel="noopener noreferrer"><Button size="sm" variant="outline"><Globe className="mr-1 h-4 w-4" />{labels.website}</Button></a>}
          {mapUrl && <a href={mapUrl} target="_blank" rel="noopener noreferrer"><Button size="sm" variant="outline"><ExternalLink className="mr-1 h-4 w-4" />{labels.map}</Button></a>}
        </div>
      </div>
    </article>
  );
}
