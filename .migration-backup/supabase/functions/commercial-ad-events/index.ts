import { verifyCommercialAdEventToken } from "../_shared/event-token.ts";
import {
  isCommercialAdEventIngestionEnabled,
  isEligibleCommercialDelivery,
  type CommercialBooking,
  type CommercialCampaign,
  type CommercialSlot,
} from "../_shared/eligibility.ts";
import {
  insertEvent,
  jsonResponse,
  originAllowed,
  selectRows,
  serviceCredentials,
} from "../_shared/http.ts";

async function readBoundedBody(request: Request, maxBytes: number): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function eventKey(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": originAllowed(origin) ? (origin ?? "") : "",
      "Access-Control-Allow-Methods": "POST,OPTIONS",
      "Access-Control-Allow-Headers": "authorization, apikey, content-type",
      "Vary": "Origin",
    } });
  }
  if (!originAllowed(origin)) return jsonResponse({ accepted: false }, 403, origin);
  if (request.method !== "POST") return jsonResponse({ accepted: false }, 405, origin);
  if (
    Deno.env.get("COMMERCIAL_ADS_ENABLED") !== "true" ||
    !isCommercialAdEventIngestionEnabled(Deno.env.get("COMMERCIAL_AD_EVENTS_ENABLED"))
  ) {
    return jsonResponse({ accepted: false }, 503, origin);
  }

  const secret = Deno.env.get("COMMERCIAL_AD_HMAC_SECRET");
  const credentials = serviceCredentials();
  if (!secret || new TextEncoder().encode(secret).length < 32 || !credentials) {
    return jsonResponse({ accepted: false }, 503, origin);
  }

  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > 4096) {
      return jsonResponse({ accepted: false }, 413, origin);
    }
    const rawBody = await readBoundedBody(request, 4096);
    if (rawBody === null) return jsonResponse({ accepted: false }, 413, origin);

    let body: { token?: unknown };
    try {
      body = JSON.parse(rawBody) as { token?: unknown };
    } catch {
      return jsonResponse({ accepted: false }, 400, origin);
    }
    if (!body || typeof body.token !== "string" || body.token.length > 4096) {
      return jsonResponse({ accepted: false }, 400, origin);
    }
    const claims = await verifyCommercialAdEventToken(body.token, secret);
    if (!claims) return jsonResponse({ accepted: false }, 202, origin);

    const [slots, bookings] = await Promise.all([
      selectRows<CommercialSlot>(credentials, "banner_slots", {
        select: "id,page,slot,is_active,sales_enabled,verified_at",
        page: `eq.${claims.page}`,
        slot: `eq.${claims.slot}`,
        is_active: "eq.true",
        sales_enabled: "eq.true",
        verified_at: "not.is.null",
        limit: "2",
      }),
      selectRows<CommercialBooking>(credentials, "ad_bookings", {
        select: "id,campaign_id,page,slot,start_date,end_date,status,approved_at,hold_expires_at",
        id: `eq.${claims.bookingId}`,
        campaign_id: `eq.${claims.campaignId}`,
        page: `eq.${claims.page}`,
        slot: `eq.${claims.slot}`,
        status: "eq.confirmed",
        approved_at: "not.is.null",
        limit: "1",
      }),
    ]);
    if (slots.length !== 1 || bookings.length !== 1) {
      return jsonResponse({ accepted: false }, 202, origin);
    }

    const campaigns = await selectRows<CommercialCampaign>(credentials, "ad_campaigns", {
      select: "id,title,slot,target_url,banner_desktop_url,banner_mobile_url,status,payment_status,creative_approved_at,payment_verified_at,approved_at,start_date,end_date,pricing_model",
      id: `eq.${claims.campaignId}`,
      status: "in.(approved,active)",
      payment_status: "eq.verified",
      creative_approved_at: "not.is.null",
      payment_verified_at: "not.is.null",
      pricing_model: "eq.fixed",
      limit: "1",
    });
    if (campaigns.length !== 1 ||
      !isEligibleCommercialDelivery(slots[0], bookings[0], campaigns[0])) {
      return jsonResponse({ accepted: false }, 202, origin);
    }

    const recorded = await insertEvent(credentials, {
      campaign_id: claims.campaignId,
      booking_id: claims.bookingId,
      event_type: claims.eventType,
      page: claims.page,
      slot: claims.slot,
      event_key: await eventKey(body.token),
      validated_at: new Date().toISOString(),
      event_source: "trusted_edge",
      risk_class: "unscored",
    });

    return jsonResponse({ accepted: true, recorded }, 202, origin);
  } catch {
    return jsonResponse({ accepted: false }, 503, origin);
  }
});
