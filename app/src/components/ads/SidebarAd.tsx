import { BannerSlot } from '@/components/common/BannerSlot';
import type { PageKey } from '@/lib/supabase/ads';

interface SidebarAdProps {
  className?: string;
  maxAds?: number;
  page?: PageKey;
}

export function SidebarAd({ className = '', page = 'home' }: SidebarAdProps) {
  return (
    <div className={`flex min-w-0 flex-col gap-4 ${className}`}>
      <BannerSlot page={page} slot="sidebar" showPlaceholder={false} />
    </div>
  );
}
