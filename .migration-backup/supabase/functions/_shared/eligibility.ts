export interface CommercialSlot {
  id: string;
  page: string;
  slot: string;
  is_active: boolean;
  sales_enabled: boolean;
  is_exclusive?: boolean;
  capacity?: number;
}

export interface CommercialBooking {
  id: string;
  campaign_id: string;
  page: string;
  slot: string;
  start_date: string;
  end_date: string;
  status: string;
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
  approved_by: string | null;
  approved_at: string | null;
  payment_method: string | null;
  payment_proof_url: string | null;
  payment_verified_by: string | null;
  payment_verified_at: string | null;
  start_date: string;
  end_date: string;
}

/** Event ingestion remains opt-in until operators enable the trusted pipeline. */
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
    booking.page === slot.page &&
    booking.slot === slot.slot &&
    booking.status === "confirmed" &&
    holdIsValid &&
    booking.start_date <= today &&
    booking.end_date >= today &&
    campaign.slot === slot.slot &&
    ["approved", "active"].includes(campaign.status) &&
    campaign.payment_status === "verified" &&
    Boolean(campaign.approved_by) &&
    Boolean(campaign.approved_at) &&
    campaign.payment_method === "manual" &&
    Boolean(campaign.payment_proof_url) &&
    Boolean(campaign.payment_verified_by) &&
    Boolean(campaign.payment_verified_at) &&
    campaign.start_date <= today &&
    campaign.end_date >= today &&
    isSafeHttpsUrl(campaign.target_url);
}
