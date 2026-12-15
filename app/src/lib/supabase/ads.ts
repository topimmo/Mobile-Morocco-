import { supabase } from './client';

export type PageKey = 'home' | 'categories' | 'listings' | 'listing_details' | 'repair_shops' | 'repair_shop_details' | 'advertise' | 'services' | 'stores' | 'store_details' | 'phones' | 'spare_parts' | 'equipment' | 'item_details' | 'category' | 'city' | 'computers' | 'computer-parts' | 'computer-repair';
export type SlotType = 'top' | 'middle' | 'bottom' | 'sidebar';

export interface AdCampaign {
  id: string;
  advertiser_id: string;
  title: string;
  banner_desktop_url: string;
  banner_mobile_url: string;
  target_url: string;
  status: 'pending' | 'active' | 'paused' | 'completed' | 'rejected';
  payment_status: 'pending' | 'uploaded' | 'verified' | 'rejected';
}

export interface AdBooking {
  id: string;
  campaign_id: string;
  page: PageKey;
  slot: SlotType;
  start_date: string;
  end_date: string;
  status: 'pending' | 'confirmed' | 'cancelled';
}

/** Return the calendar date in Morocco, matching the database publication guard. */
function getMoroccoDate() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Casablanca',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export async function getActiveBanner(page: PageKey, slot: SlotType) {
  // Keep browser-side eligibility checks aligned with the server's
  // Africa/Casablanca business date, including Morocco's seasonal UTC offset.
  const today = getMoroccoDate();

  const { data: booking, error } = await supabase
    .from('ad_bookings')
    .select(`
      id,campaign_id,page,slot,start_date,end_date,status,
      campaign:ad_campaigns(id,title,slot,target_url,banner_desktop_url,banner_mobile_url,status,payment_status,start_date,end_date)
    `)
    .eq('page', page)
    .eq('slot', slot)
    .eq('status', 'confirmed')
    .lte('start_date', today)
    .gte('end_date', today)
    .maybeSingle();

  if (error || !booking) {
    return null;
  }

  // A confirmed booking is only served after the campaign itself is approved
  // and published. Keep unapproved/paused campaigns out of public delivery.
  const bookingWithCampaign = booking as typeof booking & { campaign?: AdCampaign };
  const campaign = bookingWithCampaign.campaign;
  if (!campaign || campaign.status !== 'active' || campaign.payment_status !== 'verified') {
    return null;
  }

  return {
    booking,
    campaign,
  };
}

export async function getAdsenseUnit(page: PageKey, slot: SlotType) {
  const { data, error } = await supabase
    .from('adsense_units')
    .select('unit_id,page,slot,is_active')
    .eq('page', page)
    .eq('slot', slot)
    .eq('is_active', true)
    .maybeSingle();

  return { data, error };
}

export async function logAdImpression(
  campaignId: string,
  bookingId: string,
  page: PageKey,
  slot: SlotType
) {
  const { error } = await supabase.from('ad_events').insert({
    campaign_id: campaignId,
    booking_id: bookingId,
    event_type: 'impression',
    page,
    slot,
  });

  return { error };
}

export async function logAdClick(
  campaignId: string,
  bookingId: string,
  page: PageKey,
  slot: SlotType
) {
  const { error } = await supabase.from('ad_events').insert({
    campaign_id: campaignId,
    booking_id: bookingId,
    event_type: 'click',
    page,
    slot,
  });

  return { error };
}
