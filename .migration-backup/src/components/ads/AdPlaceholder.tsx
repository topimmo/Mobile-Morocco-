import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAds } from '@/lib/ads-context';
import { AdPlacement, AD_SIZE_DIMENSIONS } from '@/types/ads';
import { getCommercialEdgeBanner, recordCommercialEdgeEvent, type CommercialEdgeBanner } from '@/lib/supabase/commercialAdsEdge';
import type { PageKey, SlotType } from '@/lib/supabase/ads';

interface AdPlaceholderProps {
  placement: AdPlacement;
  className?: string;
  maxAds?: number;
}

function resolvePage(pathname: string): PageKey {
  if (pathname === '/' || pathname === '/home') return 'home';
  if (pathname.startsWith('/category') || ['/phones', '/computers', '/phone-parts', '/spare-parts', '/equipment', '/computer-parts'].includes(pathname)) return 'category';
  if (pathname.startsWith('/listing/') || pathname === '/product') return 'item_details';
  if (pathname.startsWith('/search')) return 'listings';
  if (pathname.startsWith('/seller/') || pathname.startsWith('/vendor/') || pathname.startsWith('/stores')) return 'stores';
  return 'home';
}

function resolveSlot(placement: AdPlacement): SlotType | null {
  if (placement === 'homepage' || placement === 'category' || placement === 'product' || placement === 'search') return 'top';
  if (placement === 'sidebar' || placement === 'vendor-profile') return 'sidebar';
  if (placement === 'footer') return 'bottom';
  return null;
}

export function AdPlaceholder({ placement, className = '', maxAds = 1 }: AdPlaceholderProps) {
  const { getApprovedAdsByPlacement, recordView, recordClick } = useAds();
  const location = useLocation();
  const viewedAds = useRef<Set<string>>(new Set());
  const [paidBanner, setPaidBanner] = useState<CommercialEdgeBanner | null>(null);
  const page = useMemo(() => resolvePage(location.pathname), [location.pathname]);
  const slot = resolveSlot(placement);

  const ads = getApprovedAdsByPlacement(placement).slice(0, maxAds);
  const hasRegularAds = ads.length > 0;

  useEffect(() => {
    let active = true;
    setPaidBanner(null);
    if (hasRegularAds || !slot || (slot !== 'top' && slot !== 'bottom' && slot !== 'sidebar')) return () => { active = false; };

    const device = window.matchMedia('(max-width: 767px)').matches ? 'mobile' : 'desktop';
    void getCommercialEdgeBanner(page, slot, device).then(async result => {
      if (!active || !result) return;
      setPaidBanner(result);
      try {
        await recordCommercialEdgeEvent(result.impressionToken);
      } catch (error) {
        console.error('Paid campaign impression could not be recorded:', error);
      }
    }).catch(error => {
      console.error('Paid banner delivery failed:', error);
    });

    return () => { active = false; };
  }, [page, slot, hasRegularAds]);

  useEffect(() => {
    ads.forEach(ad => {
      if (!viewedAds.current.has(ad.id)) {
        viewedAds.current.add(ad.id);
        recordView(ad.id);
      }
    });
  }, [ads, recordView]);

  const handleAdClick = (adId: string, redirectUrl?: string) => {
    recordClick(adId);
    if (redirectUrl) window.open(redirectUrl, '_blank', 'noopener,noreferrer');
  };

  // Paid campaigns share the existing placement; they must never replace or hide
  // the ordinary user ads already assigned to that placement.
  if (!paidBanner && ads.length === 0) return null;

  const paidMaxWidth = slot === 'sidebar' ? 300 : 728;

  return (
    <div className={`w-full flex flex-col items-center gap-4 ${className}`}>
      {paidBanner && !hasRegularAds && (
        <motion.a
          href={paidBanner.destinationUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            void recordCommercialEdgeEvent(paidBanner.clickToken).catch(error => {
              console.error('Paid campaign click could not be recorded:', error);
            });
          }}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative block w-full overflow-hidden rounded-lg border border-white/10"
          style={{ maxWidth: paidMaxWidth, aspectRatio: slot === 'sidebar' ? '300 / 250' : '728 / 90' }}
        >
          <img
            src={paidBanner.imageUrl}
            alt={paidBanner.alt}
            className="w-full h-full object-cover"
            loading="lazy"
          />
          <span className="absolute top-2 left-2 rounded bg-black/65 px-2 py-0.5 text-[10px] uppercase tracking-wider text-white">Sponsored</span>
        </motion.a>
      )}

      {ads.length > 0 && (
        <div className="flex flex-wrap gap-4 justify-center w-full">
          {ads.map((ad, index) => {
            const dimensions = AD_SIZE_DIMENSIONS[ad.size];
            return (
              <motion.div
                key={ad.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1, duration: 0.4 }}
                className="relative group cursor-pointer"
                onClick={() => handleAdClick(ad.id, ad.redirectUrl)}
              >
                <div
                  className="relative overflow-hidden rounded-lg border border-white/10 glass-card transition-all duration-300 hover:scale-[1.02] hover:shadow-lg hover:shadow-accent/10"
                  style={{ maxWidth: dimensions.width, aspectRatio: `${dimensions.width}/${dimensions.height}` }}
                >
                  {ad.mediaType === 'image' ? (
                    <img src={ad.mediaUrl} alt={ad.title} className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <video src={ad.mediaUrl} className="w-full h-full object-cover" autoPlay muted loop playsInline />
                  )}
                  <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/60 backdrop-blur-sm rounded text-[10px] text-white/70 font-outfit uppercase tracking-wider">Sponsored</div>
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <div className="absolute bottom-3 left-3 right-3"><p className="text-white text-sm font-medium truncate">{ad.title}</p></div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
