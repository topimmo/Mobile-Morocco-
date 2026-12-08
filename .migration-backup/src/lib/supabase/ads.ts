import { supabase } from './client';

export type PageKey = 'home' | 'categories' | 'listings' | 'listing_details' | 'repair_shops' | 'repair_shop_details' | 'advertise' | 'services' | 'stores' | 'store_details' | 'phones' | 'spare_parts' | 'equipment' | 'item_details' | 'category' | 'city' | 'computers' | 'computer-parts' | 'computer-repair';
export type SlotType = 'top' | 'middle' | 'bottom' | 'sidebar';

export interface AdCampaign {
  id: string;
  advertiser_id: string;
  title: string;
  banner_desktop_url: string | null;
  banner_mobile_url: string | null;
  target_url: string;
  status: 'draft' | 'submitted' | 'pending_review' | 'approved' | 'active' | 'expired' | 'rejected' | 'paused' | 'completed';
  payment_status: 'pending' | 'uploaded' | 'verified' | 'rejected';
  start_date: string;
  end_date: string;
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

export async function getActiveBanner(page: PageKey, slot: SlotType) {
  const today = new Date().toISOString().split('T')[0];
  
  const { data: booking, error } = await supabase
    .from('ad_bookings')
    .select(`
      id,campaign_id,page,slot,start_date,end_date,status,
      campaign:ad_campaigns!inner(id,title,target_url,banner_desktop_url,banner_mobile_url,status,payment_status,start_date,end_date)
    `)
    .eq('page', page)
    .eq('slot', slot)
     .eq('status', 'confirmed')
    .in('campaign.status', ['approved', 'active'])
    .eq('campaign.payment_status', 'verified')
    .lte('start_date', today)
    .gte('end_date', today)
    .lte('campaign.start_date', today)
    .gte('campaign.end_date', today)
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !booking) {
    return null;
  }

  // Defense in depth: never serve a campaign unless payment was verified.
  const bookingWithCampaign = booking as typeof booking & { campaign?: AdCampaign };
  const campaign = bookingWithCampaign.campaign;
  if (!campaign || !['approved', 'active'].includes(campaign.status) || campaign.payment_status !== 'verified' || campaign.start_date > today || campaign.end_date < today) {
    return null;
  }

  return { booking, campaign };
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
