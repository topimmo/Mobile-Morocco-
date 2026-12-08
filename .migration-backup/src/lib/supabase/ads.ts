import { supabase } from './client';

export type PageKey = 'home' | 'categories' | 'listings' | 'listing_details' | 'repair_shops' | 'repair_shop_details' | 'advertise' | 'services' | 'stores' | 'store_details' | 'phones' | 'spare_parts' | 'equipment' | 'item_details' | 'category' | 'city' | 'computers' | 'computer-parts' | 'computer-repair';
export type SlotType = 'top' | 'middle' | 'bottom' | 'sidebar';

export interface AdCampaign {
  id: string;
  title: string;
  banner_desktop_url: string | null;
  banner_mobile_url: string | null;
  target_url: string;
}

export interface AdBooking {
  id: string;
}

export async function getActiveBanner(page: PageKey, slot: SlotType) {
  const { data, error } = await supabase.rpc('get_public_active_paid_banners', {
    p_page: page,
    p_slot: slot,
  });

  if (error || !data?.length) return null;

  // Multiple confirmed campaigns can share non-exclusive inventory; rotate the creative per request.
  const selected = data[Math.floor(Math.random() * data.length)];
  return {
    booking: { id: selected.booking_id } satisfies AdBooking,
    campaign: {
      id: selected.campaign_id,
      title: selected.title,
      target_url: selected.target_url,
      banner_desktop_url: selected.banner_desktop_url,
      banner_mobile_url: selected.banner_mobile_url,
    } satisfies AdCampaign,
  };
}

export async function getAdsenseUnit(page: PageKey, slot: SlotType) {
  const { data, error } = await supabase
    .from('adsense_units')
    .select('*')
    .eq('page', page)
    .eq('slot', slot)
    .eq('is_active', true)
    .maybeSingle();

  return { data, error };
}

function createAdEventKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export async function logAdImpression(
  campaignId: string,
  bookingId: string,
  page: PageKey,
  slot: SlotType
) {
  const { error } = await supabase.rpc('record_paid_ad_event', {
    p_event_key: createAdEventKey(),
    p_campaign_id: campaignId,
    p_booking_id: bookingId,
    p_event_type: 'impression',
    p_page: page,
    p_slot: slot,
  });
  return { error };
}

export async function logAdClick(
  campaignId: string,
  bookingId: string,
  page: PageKey,
  slot: SlotType
) {
  const { error } = await supabase.rpc('record_paid_ad_event', {
    p_event_key: createAdEventKey(),
    p_campaign_id: campaignId,
    p_booking_id: bookingId,
    p_event_type: 'click',
    p_page: page,
    p_slot: slot,
  });
  return { error };
}
