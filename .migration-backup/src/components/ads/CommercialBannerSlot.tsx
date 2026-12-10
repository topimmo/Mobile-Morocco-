import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';

type Slot = 'top' | 'bottom';
type LiveCampaign = {
  id: string;
  title: string;
  target_url: string;
  banner_desktop_url: string | null;
  banner_mobile_url: string | null;
};

function moroccoDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Casablanca',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function safeHttps(value: string | null | undefined) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function CommercialBannerSlot({ slot }: { slot: Slot }) {
  const [campaign, setCampaign] = useState<LiveCampaign | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      const today = moroccoDate();
      const { data, error } = await (supabase as any)
        .from('ad_campaigns')
        .select('id,title,target_url,banner_desktop_url,banner_mobile_url,ad_bookings!inner(page,slot,status)')
        .eq('status', 'active')
        .eq('ad_bookings.page', 'home')
        .eq('ad_bookings.slot', slot)
        .eq('ad_bookings.status', 'confirmed')
        .lte('start_date', today)
        .gte('end_date', today)
        .limit(1)
        .maybeSingle();

      if (!mounted) return;
      if (error) {
        console.error('Commercial banner load failed:', error);
        setCampaign(null);
        return;
      }
      if (!data || !safeHttps(data.target_url) ||
        (!safeHttps(data.banner_desktop_url) && !safeHttps(data.banner_mobile_url))) {
        setCampaign(null);
        return;
      }
      setCampaign(data as LiveCampaign);
      setBroken(false);
    };
    void load();
    return () => { mounted = false; };
  }, [slot]);

  if (!campaign || broken) return null;
  const desktop = safeHttps(campaign.banner_desktop_url) ? campaign.banner_desktop_url : campaign.banner_mobile_url;
  const mobile = safeHttps(campaign.banner_mobile_url) ? campaign.banner_mobile_url : desktop;

  return (
    <section aria-label="Commercial advertisement" className="mx-auto w-full max-w-[970px]">
      <a
        href={campaign.target_url}
        target="_blank"
        rel="sponsored nofollow noopener noreferrer"
        aria-label={`Sponsored advertisement: ${campaign.title}`}
        className="group relative block overflow-hidden rounded-xl border border-[#E7E2D9] bg-white shadow-sm transition-shadow hover:shadow-md"
      >
        <span className="absolute left-2 top-2 z-10 rounded bg-black/65 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">
          Sponsored
        </span>
        <picture>
          {mobile && <source media="(max-width: 767px)" srcSet={mobile} />}
          <img
            src={desktop || mobile || ''}
            alt={campaign.title}
            loading="lazy"
            decoding="async"
            className="block h-auto max-h-[250px] w-full object-contain"
            onError={() => setBroken(true)}
          />
        </picture>
      </a>
    </section>
  );
}
