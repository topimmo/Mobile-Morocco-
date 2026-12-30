import { BannerSlot } from '@/components/common/BannerSlot';
import type { PageKey } from '@/lib/supabase/ads';
import type { AdPlacement } from '@/types/ads';

interface AdBannerProps {
  placement: AdPlacement;
  className?: string;
  showFallback?: boolean;
}

const paidPageByPlacement: Partial<Record<AdPlacement, PageKey>> = {
  homepage: 'home',
  category: 'category',
  product: 'item_details',
  search: 'listings',
  'vendor-profile': 'store_details',
};

export function AdBanner({ placement, className = '', showFallback = false }: AdBannerProps) {
  const page = paidPageByPlacement[placement];
  if (!page) return null;

  return <BannerSlot page={page} slot="top" className={className} showFallback={showFallback} />;
}
