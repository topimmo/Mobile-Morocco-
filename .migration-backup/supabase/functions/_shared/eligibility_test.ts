import {
  isCommercialAdEventIngestionEnabled,
  isEligibleCommercialDelivery,
  isSafeHttpsUrl,
  type CommercialBooking,
  type CommercialCampaign,
  type CommercialSlot,
} from "./eligibility.ts";

const now = new Date("2026-12-07T12:00:00.000Z");
const slot: CommercialSlot = {
  id: "slot-1", page: "home", slot: "top",
  is_active: true, sales_enabled: true, is_exclusive: true, capacity: 1,
};
const booking: CommercialBooking = {
  id: "booking-1", campaign_id: "campaign-1", page: "home", slot: "top",
  start_date: "2026-12-01", end_date: "2026-12-31", status: "confirmed",
  hold_expires_at: null,
};
const campaign: CommercialCampaign = {
  id: "campaign-1", title: "Test", slot: "top", target_url: "https://example.com",
  banner_desktop_url: "https://cdn.example.com/banner.webp",
  banner_mobile_url: "https://cdn.example.com/banner-mobile.webp",
  status: "active", payment_status: "verified",
  approved_by: "admin-1",
  approved_at: "2026-12-01T00:00:00Z",
  payment_method: "manual",
  payment_proof_url: "proofs/campaign-1.pdf",
  payment_verified_by: "admin-1",
  payment_verified_at: "2026-12-01T00:00:00Z",
  start_date: "2026-12-01", end_date: "2026-12-31",
};

Deno.test("accepts an approved campaign with verified manual payment", () => {
  if (!isEligibleCommercialDelivery(slot, booking, campaign, now)) {
    throw new Error("Expected eligible delivery");
  }
});

Deno.test("accepts the admin-approved campaign state used by the review dashboard", () => {
  if (!isEligibleCommercialDelivery(slot, booking, { ...campaign, status: "approved" }, now)) {
    throw new Error("Admin-approved campaign was not eligible for delivery");
  }
});

Deno.test("rejects inactive inventory and slots disabled for sale", () => {
  if (isEligibleCommercialDelivery({ ...slot, is_active: false }, booking, campaign, now)) {
    throw new Error("Inactive slot was accepted");
  }
  if (isEligibleCommercialDelivery({ ...slot, sales_enabled: false }, booking, campaign, now)) {
    throw new Error("Inventory disabled for sale was accepted");
  }
});

Deno.test("rejects mismatched campaign slot and unapproved booking", () => {
  if (isEligibleCommercialDelivery(slot, booking, { ...campaign, slot: "bottom" }, now)) {
    throw new Error("Campaign assigned to another slot was accepted");
  }
  if (isEligibleCommercialDelivery(slot, { ...booking, status: "pending" }, campaign, now)) {
    throw new Error("Pending booking was accepted");
  }
});

Deno.test("rejects unpaid, unapproved and unverified campaigns", () => {
  if (isEligibleCommercialDelivery(slot, booking, { ...campaign, payment_status: "pending" }, now)) {
    throw new Error("Unpaid campaign was accepted");
  }
  if (isEligibleCommercialDelivery(slot, booking, { ...campaign, approved_at: null }, now)) {
    throw new Error("Unapproved creative was accepted");
  }
  if (isEligibleCommercialDelivery(slot, booking, { ...campaign, payment_verified_at: null }, now)) {
    throw new Error("Unverified payment was accepted");
  }
  if (isEligibleCommercialDelivery(slot, booking, { ...campaign, payment_method: "online" }, now)) {
    throw new Error("Non-manual payment method was accepted");
  }
  if (isEligibleCommercialDelivery(slot, booking, { ...campaign, payment_proof_url: null }, now)) {
    throw new Error("Campaign without payment proof was accepted");
  }
});

Deno.test("rejects expired or invalid booking holds and out-of-window schedules", () => {
  if (isEligibleCommercialDelivery(slot, { ...booking, hold_expires_at: "2026-12-07T11:00:00Z" }, campaign, now)) {
    throw new Error("Expired booking hold was accepted");
  }
  if (isEligibleCommercialDelivery(slot, { ...booking, hold_expires_at: "not-a-date" }, campaign, now)) {
    throw new Error("Invalid booking hold expiry was accepted");
  }
  if (isEligibleCommercialDelivery(slot, { ...booking, end_date: "2026-12-06" }, campaign, now)) {
    throw new Error("Out-of-window booking was accepted");
  }
});

Deno.test("accepts only HTTPS destinations without embedded credentials", () => {
  if (!isSafeHttpsUrl("https://example.com/path")) throw new Error("Valid HTTPS URL rejected");
  if (isSafeHttpsUrl("http://example.com")) throw new Error("HTTP URL accepted");
  if (isSafeHttpsUrl("https://user:pass@example.com")) throw new Error("Credential URL accepted");
});

Deno.test("commercial event ingestion is disabled unless explicitly enabled", () => {
  if (isCommercialAdEventIngestionEnabled(undefined)) throw new Error("Missing event flag must remain disabled");
  if (isCommercialAdEventIngestionEnabled("false")) throw new Error("False event flag must remain disabled");
  if (!isCommercialAdEventIngestionEnabled("true")) throw new Error("Explicit true event flag should enable the gate");
  if (isCommercialAdEventIngestionEnabled("TRUE")) throw new Error("Event flag must require exact lowercase true");
});

Deno.test("requires database-supported confirmed booking state and campaign approval", () => {
  if (isEligibleCommercialDelivery(slot, { ...booking, status: "approved" }, campaign, now)) {
    throw new Error("Unsupported booking status was accepted");
  }
  if (isEligibleCommercialDelivery(slot, booking, { ...campaign, approved_at: null }, now)) {
    throw new Error("Campaign without final publication approval was accepted");
  }
  if (isEligibleCommercialDelivery(slot, booking, { ...campaign, approved_by: null }, now)) {
    throw new Error("Campaign without approving admin was accepted");
  }
  if (isEligibleCommercialDelivery(slot, booking, { ...campaign, payment_verified_by: null }, now)) {
    throw new Error("Campaign without payment verifier was accepted");
  }
});
