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
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Casablanca' });
  const { data, error } = await supabase
    .from('paid_banner_delivery')
    .select('booking_id,campaign_id,title,target_url,banner_desktop_url,banner_mobile_url')
    .eq('page', page)
    .eq('slot', slot)
    .lte('start_date', today)
    .gte('end_date', today);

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
  return crypto.randomUUID();
}

async function recordAdEvent(
  campaignId: string,
  bookingId: string,
  page: PageKey,
  slot: SlotType,
  eventType: 'impression' | 'click'
) {
  const { error } = await supabase.from('ad_events').insert({
    event_key: createAdEventKey(),
    campaign_id: campaignId,
    booking_id: bookingId,
    event_type: eventType,
    page,
    slot,
  });
  return { error };
}

export async function logAdImpression(
  campaignId: string,
  bookingId: string,
  page: PageKey,
  slot: SlotType
) {
  return recordAdEvent(campaignId, bookingId, page, slot, 'impression');
}

export async function logAdClick(
  campaignId: string,
  bookingId: string,
  page: PageKey,
  slot: SlotType
) {
  return recordAdEvent(campaignId, bookingId, page, slot, 'click');
}
