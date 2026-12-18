import { useEffect, useState } from 'react';
import { getActiveBanner, logAdImpression, logAdClick } from '@/lib/supabase/ads';
import type { AdCampaign, PageKey, SlotType } from '@/lib/supabase/ads';
import { cn } from '@/lib/utils';

interface BannerSlotProps {
  page: PageKey;
  slot: SlotType;
  className?: string;
}

type ActiveBanner = {
  booking: { id: string };
  campaign: AdCampaign;
};

/**
 * Public commercial inventory is server-authoritative: getActiveBanner only
 * returns a confirmed booking whose campaign is active and payment-verified.
 * No demo creative, local mock campaign, or AdSense fallback is rendered.
 */
export function BannerSlot({ page, slot, className }: BannerSlotProps) {
  const [banner, setBanner] = useState<ActiveBanner | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const result = await getActiveBanner(page, slot);
        if (!active) return;
        setBanner(result as ActiveBanner | null);
        if (result) {
          await logAdImpression(result.campaign.id, result.booking.id, page, slot);
        }
      } catch (error) {
        console.error('Commercial banner load failed:', error);
        if (active) setBanner(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    setLoading(true);
    void load();
    return () => { active = false; };
  }, [page, slot]);

  if (loading || !banner) return null;

  const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
  const bannerUrl = isMobile ? banner.campaign.banner_mobile_url : banner.campaign.banner_desktop_url;
  if (!bannerUrl) return null;

  return (
    <div className={cn('w-full overflow-hidden', className)}>
      <a
        href={banner.campaign.target_url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={banner.campaign.title}
        onClick={() => {
          void logAdClick(banner.campaign.id, banner.booking.id, page, slot).catch((error) => {
            console.error('Commercial banner click could not be recorded:', error);
          });
        }}
        className="block w-full"
      >
        <img
          src={bannerUrl}
          alt={banner.campaign.title}
          className="mx-auto h-auto max-h-[250px] w-full object-contain"
          loading="lazy"
          decoding="async"
        />
      </a>
    </div>
  );
}
