import { BannerSlot } from '@/components/common/BannerSlot';
import type { AdPlacement } from '@/types/ads';
import type { PageKey, SlotType } from '@/lib/supabase/ads';

interface AdBannerProps {
  placement: AdPlacement;
  className?: string;
}

const slotByPlacement: Record<AdPlacement, { page: PageKey; slot: SlotType }> = {
  homepage: { page: 'home', slot: 'top' },
  category: { page: 'category', slot: 'top' },
  product: { page: 'listing_details', slot: 'bottom' },
  search: { page: 'listings', slot: 'top' },
  'vendor-profile': { page: 'store_details', slot: 'bottom' },
  sidebar: { page: 'home', slot: 'sidebar' },
  footer: { page: 'home', slot: 'bottom' },
};

export function AdBanner({ placement, className = '' }: AdBannerProps) {
  const target = slotByPlacement[placement];
  return (
    <div className={`w-full min-w-0 ${className}`}>
      <BannerSlot page={target.page} slot={target.slot} showPlaceholder={false} />
    </div>
  );
}
