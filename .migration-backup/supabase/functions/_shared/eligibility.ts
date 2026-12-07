export interface CommercialSlot {
  id: string;
  page: string;
  slot: string;
  is_active: boolean;
  sales_enabled: boolean;
  verified_at: string | null;
  verified_by: string | null;
}

export interface CommercialBooking {
  id: string;
  campaign_id: string;
  page: string;
  slot: string;
  start_date: string;
  end_date: string;
  status: string;
  approved_at: string | null;
  approved_by: string | null;
  hold_expires_at: string | null;
}

export interface CommercialCampaign {
  id: string;
  title: string;
  slot: string;
  target_url: string;
  banner_desktop_url: string | null;
  banner_mobile_url: string | null;
  status: string;
  payment_status: string;
  creative_approved_at: string | null;
  creative_approved_by: string | null;
  payment_verified_at: string | null;
  payment_verified_by: string | null;
  approved_at: string | null;
  approved_by: string | null;
  start_date: string;
  end_date: string;
  pricing_model: string | null;
}

/** Event ingestion stays off until a distributed rate limiter and fraud controls exist. */
export function isCommercialAdEventIngestionEnabled(value: string | undefined): boolean {
  return value === "true";
}

export function isSafeHttpsUrl(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isEligibleCommercialDelivery(
  slot: CommercialSlot,
  booking: CommercialBooking,
  campaign: CommercialCampaign,
  now = new Date(),
): boolean {
  const today = now.toISOString().slice(0, 10);
  const holdExpiry = booking.hold_expires_at
    ? Date.parse(booking.hold_expires_at)
    : null;
  const holdIsValid = holdExpiry === null ||
    (Number.isFinite(holdExpiry) && holdExpiry > now.getTime());

  return slot.is_active &&
    slot.sales_enabled &&
    Boolean(slot.verified_at) &&
    Boolean(slot.verified_by) &&
    booking.page === slot.page &&
    booking.slot === slot.slot &&
    booking.status === "confirmed" &&
    Boolean(booking.approved_at) &&
    Boolean(booking.approved_by) &&
    holdIsValid &&
    booking.start_date <= today &&
    booking.end_date >= today &&
    campaign.slot === slot.slot &&
    campaign.status === "active" &&
    campaign.payment_status === "verified" &&
    Boolean(campaign.creative_approved_at) &&
    Boolean(campaign.creative_approved_by) &&
    Boolean(campaign.payment_verified_at) &&
    Boolean(campaign.payment_verified_by) &&
    Boolean(campaign.approved_at) &&
    Boolean(campaign.approved_by) &&
    campaign.start_date <= today &&
    campaign.end_date >= today &&
    campaign.pricing_model === "fixed" &&
    isSafeHttpsUrl(campaign.target_url);
}
