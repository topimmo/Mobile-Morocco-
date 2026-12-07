import { useEffect, useRef, useState } from 'react';
import { getActiveBanner, getAdsenseUnit, logAdImpression, logAdClick } from '@/lib/supabase/ads';
import type { PageKey, SlotType } from '@/lib/supabase/ads';
import {
  getCommercialEdgeBanner,
  isCommercialAdEdgeEnabled,
  recordCommercialEdgeEvent,
  type CommercialEdgeBanner,
} from '@/lib/supabase/commercialAdsEdge';
import { cn } from '@/lib/utils';
import { Megaphone } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

interface BannerSlotProps {
  page: PageKey;
  slot: SlotType;
  showPlaceholder?: boolean;
}

// Sample banners for demo/placeholder (like "Maroc Telecom" style)
const getPlaceholderBanners = (isRTL: boolean) => ({
  top: {
    gradient: 'from-orange-500 via-orange-600 to-red-600',
    text: isRTL ? 'إعلانك هنا' : 'Votre publicité ici',
    subtext: isRTL ? 'تواصل معنا للإعلان' : 'Contactez-nous pour annoncer',
  },
  middle: {
    gradient: 'from-blue-600 via-blue-700 to-indigo-700',
    text: isRTL ? 'عروض حصرية' : 'Offres Exclusives',
    subtext: isRTL ? 'احجز مساحتك الإعلانية الآن' : 'Réservez votre espace publicitaire',
  },
  bottom: {
    gradient: 'from-green-500 via-emerald-600 to-teal-600',
    text: isRTL ? 'شريكك الموثوق' : 'Votre Partenaire de Confiance',
    subtext: isRTL ? 'منصة الهواتف المغربية' : 'Plateforme Mobile Maroc',
  },
  sidebar: {
    gradient: 'from-purple-500 via-purple-600 to-pink-600',
    text: isRTL ? 'إعلان' : 'Publicité',
    subtext: isRTL ? 'مساحة إعلانية' : 'Espace publicitaire',
  },
});

export function BannerSlot({ page, slot, showPlaceholder = true }: BannerSlotProps) {
  const [banner, setBanner] = useState<any>(null);
  const [edgeBanner, setEdgeBanner] = useState<CommercialEdgeBanner | null>(null);
  const [adsenseUnit, setAdsenseUnit] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const edgeBannerRef = useRef<HTMLDivElement | null>(null);
  const edgeEnabled = isCommercialAdEdgeEnabled();

  // Get language context with fallback
  let language = 'fr';
  try {
    const langContext = useLanguage();
    language = langContext.language;
  } catch {
    // Language context not available, using default
  }
  const isRTL = language === 'ar';
  const PLACEHOLDER_BANNERS = getPlaceholderBanners(isRTL);

  useEffect(() => {
    let cancelled = false;
    const loadBanner = async () => {
      setLoading(true);
      setBanner(null);
      setEdgeBanner(null);
      setAdsenseUnit(null);
      try {
        if (edgeEnabled) {
          const device = window.innerWidth < 768 ? 'mobile' : 'desktop';
          const trustedBanner = await getCommercialEdgeBanner(page, slot, device);
          if (!cancelled && trustedBanner) {
            setEdgeBanner(trustedBanner);
            return;
          }

          // Keep the existing AdSense fallback; no commercial placeholder is reserved.
          const unit = await getAdsenseUnit(page, slot);
          if (!cancelled && unit?.data) setAdsenseUnit(unit.data);
          return;
        }

        // Legacy path remains unchanged unless the opt-in flag is enabled.
        const activeBanner = await getActiveBanner(page, slot);
        if (activeBanner) {
          if (cancelled) return;
          setBanner(activeBanner);
          await logAdImpression(activeBanner.campaign.id, activeBanner.booking.id, page, slot);
        } else {
          const unit = await getAdsenseUnit(page, slot);
          if (!cancelled && unit?.data) setAdsenseUnit(unit.data);
        }
      } catch (error) {
        // Commercial delivery failure must not interrupt the page or ordinary ads.
        console.error('Error loading banner:', error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadBanner();
    return () => {
      cancelled = true;
    };
  }, [page, slot, edgeEnabled]);

  // Count a trusted impression only after at least 50% visibility for one second.
  const impressionToken = edgeBanner?.impressionToken;
  useEffect(() => {
    if (!edgeEnabled || !impressionToken || !edgeBannerRef.current) return;
    const element = edgeBannerRef.current;
    let dwellTimer: ReturnType<typeof setTimeout> | null = null;
    let sent = false;

    const observer = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (entry?.isIntersecting && entry.intersectionRatio >= 0.5) {
        if (!sent && !dwellTimer) {
          dwellTimer = setTimeout(() => {
            sent = true;
            void recordCommercialEdgeEvent(impressionToken).catch((error) => {
              console.error('Commercial impression event rejected:', error);
            });
          }, 1000);
        }
      } else if (dwellTimer) {
        clearTimeout(dwellTimer);
        dwellTimer = null;
      }
    }, { threshold: [0, 0.5, 1] });

    observer.observe(element);
    return () => {
      observer.disconnect();
      if (dwellTimer) clearTimeout(dwellTimer);
    };
  }, [edgeEnabled, impressionToken]);

  if (loading) {
    if (edgeEnabled) return null;
    return (
      <div className={cn(
        'w-full animate-pulse',
        slot === 'sidebar' ? 'h-64' : 'h-20 md:h-24'
      )}>
        <div className="bg-muted rounded-lg h-full w-full" />
      </div>
    );
  }

  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const bannerUrl = isMobile ? banner?.campaign.banner_mobile_url : banner?.campaign.banner_desktop_url;
  const placeholderConfig = PLACEHOLDER_BANNERS[slot] || PLACEHOLDER_BANNERS.middle;

  // Trusted commercial campaign; dimensions and wrapper remain the existing placement.
  if (edgeBanner) {
    return (
      <div
        ref={edgeBannerRef}
        className={cn(
          'banner-slot w-full overflow-hidden rounded-lg',
          slot === 'sidebar' ? 'h-auto' : ''
        )}
      >
        <a
          href={edgeBanner.destinationUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            void recordCommercialEdgeEvent(edgeBanner.clickToken).catch((error) => {
              console.error('Commercial click event rejected:', error);
            });
          }}
          className="block w-full"
        >
          <img
            src={edgeBanner.imageUrl}
            alt={edgeBanner.alt}
            className="w-full h-auto object-cover"
            loading="lazy"
          />
        </a>
      </div>
    );
  }

  // Legacy paid banner path, unchanged while the edge feature flag is disabled.
  if (banner && bannerUrl) {
    return (
      <div className={cn(
        'banner-slot w-full overflow-hidden rounded-lg',
        slot === 'sidebar' ? 'h-auto' : ''
      )}>
        <a
          href={banner.campaign.target_url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={async () => {
            try {
              await logAdClick(banner.campaign.id, banner.booking.id, page, slot);
            } catch (error) {
              console.error('Error logging click:', error);
            }
          }}
          className="block w-full"
        >
          <img
            src={bannerUrl}
            alt={banner.campaign.title}
            className="w-full h-auto object-cover"
            loading="lazy"
          />
        </a>
      </div>
    );
  }

  // Existing AdSense fallback is retained.
  if (adsenseUnit) {
    return (
      <div className={cn(
        'banner-slot w-full overflow-hidden rounded-lg bg-muted flex items-center justify-center',
        slot === 'sidebar' ? 'h-64' : 'h-20 md:h-24'
      )}>
        <div className="text-center text-muted-foreground">
          <p className="text-sm">AdSense: {adsenseUnit.unit_id}</p>
        </div>
      </div>
    );
  }

  // The trusted mode does not reserve a placeholder when no campaign is eligible.
  if (showPlaceholder && !edgeEnabled) {
    return (
      <div className={cn(
        'banner-slot w-full overflow-hidden rounded-lg',
        slot === 'sidebar' ? 'h-64' : 'py-4 md:py-6'
      )}>
        <div className={cn(
          'w-full h-full bg-gradient-to-r flex items-center justify-center px-4 py-3 md:py-4 rounded-lg',
          placeholderConfig.gradient
        )}>
          <div className="flex items-center gap-3 md:gap-4">
            <Megaphone className="h-6 w-6 md:h-8 md:w-8 text-white" />
            <div className="text-center">
              <p className="font-bold text-sm md:text-lg bg-white/70 px-3 py-2 rounded-lg text-gray-500">
                {placeholderConfig.text}
              </p>
              <p className="text-white/90 text-xs md:text-sm mt-2">
                {placeholderConfig.subtext}
              </p>
            </div>
            <Megaphone className="h-6 w-6 md:h-8 md:w-8 text-white hidden md:block" />
          </div>
        </div>
      </div>
    );
  }

  return null;
}
