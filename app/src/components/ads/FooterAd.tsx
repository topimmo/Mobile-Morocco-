import { BannerSlot } from '@/components/common/BannerSlot';
import type { PageKey } from '@/lib/supabase/ads';

interface FooterAdProps {
  className?: string;
  page?: PageKey;
}

export function FooterAd({ className = '', page = 'home' }: FooterAdProps) {
  return (
    <div className={`w-full min-w-0 py-4 sm:py-6 ${className}`}>
      <BannerSlot page={page} slot="bottom" showPlaceholder />
    </div>
  );
}
