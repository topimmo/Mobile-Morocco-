import { supabase } from './client';

export type PageKey = 'home' | 'categories' | 'listings' | 'listing_details' | 'repair_shops' | 'repair_shop_details' | 'advertise' | 'services' | 'stores' | 'store_details' | 'phones' | 'spare_parts' | 'equipment' | 'item_details' | 'category' | 'city' | 'computers' | 'computer-parts' | 'computer-repair';
export type SlotType = 'top' | 'middle' | 'bottom' | 'sidebar';

export interface PublicAdCampaign {
  id: string;
  title: string;
  banner_desktop_url: string;
  banner_mobile_url: string;
  target_url: string;
  status: 'active';
  payment_status: 'verified';
}

export interface ActiveBanner {
  booking: {
    id: string;
    page: PageKey;
    slot: SlotType;
    start_date: string;
    end_date: string;
  };
  campaign: PublicAdCampaign;
}

export async function getActiveBanner(page: PageKey, slot: SlotType): Promise<ActiveBanner | null> {
  // Public reads go through a narrow server-side RPC. The database applies
  // payment, publication and Africa/Casablanca date checks before returning
  // only the banner fields needed by anonymous visitors.
  const { data, error } = await supabase.rpc('get_active_ad_banner', {
    p_page: page,
    p_slot: slot,
  });

  if (error || !data?.length) {
    return null;
  }

  const result = data[0] as unknown as ActiveBanner;
  if (
    !result.campaign ||
    result.campaign.status !== 'active' ||
    result.campaign.payment_status !== 'verified'
  ) {
    return null;
  }

  return result;
}

export async function logAdImpression(
  campaignId: string,
  bookingId: string,
  page: PageKey,
  slot: SlotType
) {
  const { error } = await supabase.rpc('record_commercial_ad_event', {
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
  const { error } = await supabase.rpc('record_commercial_ad_event', {
    p_campaign_id: campaignId,
    p_booking_id: bookingId,
    p_event_type: 'click',
    p_page: page,
    p_slot: slot,
  });

  return { error };
}
