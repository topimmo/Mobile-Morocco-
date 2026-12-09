import { signCommercialAdEventToken } from "../_shared/event-token.ts";
import {
  isEligibleCommercialDelivery,
  isSafeHttpsUrl,
  type CommercialBooking,
  type CommercialCampaign,
  type CommercialSlot,
} from "../_shared/eligibility.ts";
import {
  jsonResponse,
  originAllowed,
  serviceCredentials,
  selectRows,
} from "../_shared/http.ts";

const PAGES = new Set([
  "home", "categories", "listings", "listing_details", "repair_shops",
  "repair_shop_details", "advertise", "services", "stores", "store_details",
  "phones", "spare_parts", "equipment", "item_details", "category", "city",
  "computers", "computer-parts", "computer-repair",
]);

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

function clientIp(request: Request): string | null {
  const value = request.headers.get("cf-connecting-ip")?.trim() ?? "";
  if (!value || value.length > 64 || !/^[0-9a-fA-F:.]+$/.test(value)) return null;
  return value;
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function callBooleanRpc(
  credentials: { url: string; key: string },
  rpcName: string,
  body: Record<string, unknown>,
): Promise<boolean> {
  const response = await fetch(`${credentials.url}/rest/v1/rpc/${rpcName}`, {
    method: "POST",
    headers: {
      apikey: credentials.key,
      Authorization: `Bearer ${credentials.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Commercial ad rate-limit RPC failed");
  return await response.json() as boolean;
}

function nonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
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
  if (!originAllowed(origin)) return jsonResponse({ campaign: null }, 403, origin);
  if (request.method !== "POST") return jsonResponse({ campaign: null }, 405, origin);
  if (Deno.env.get("COMMERCIAL_ADS_ENABLED") !== "true") {
    return jsonResponse({ campaign: null }, 503, origin);
  }

  const secret = Deno.env.get("COMMERCIAL_AD_HMAC_SECRET");
  const credentials = serviceCredentials();
  if (!secret || new TextEncoder().encode(secret).length < 32 || !credentials) {
    return jsonResponse({ campaign: null }, 503, origin);
  }

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("application/json")) {
      return jsonResponse({ campaign: null }, 415, origin);
    }
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > 2048) {
      return jsonResponse({ campaign: null }, 413, origin);
    }
    const rawBody = await readBoundedBody(request, 2048);
    if (rawBody === null) return jsonResponse({ campaign: null }, 413, origin);
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return jsonResponse({ campaign: null }, 400, origin);
    }
    const page = typeof body?.page === "string" ? body.page : "";
    const slotName = typeof body?.slot === "string" ? body.slot : "";
    const device = body?.device === "mobile" ? "mobile" : "desktop";
    if (!PAGES.has(page) || !["top", "bottom", "sidebar"].includes(slotName)) {
      return jsonResponse({ campaign: null }, 400, origin);
    }

    const ip = clientIp(request);
    if (!ip) return jsonResponse({ campaign: null }, 503, origin);
    const ipHash = await sha256(`${secret}:${ip}`);
    const withinRateLimit = await callBooleanRpc(credentials, "allow_commercial_ad_event_issue", {
      p_ip_hash: ipHash,
      p_page: page,
      p_slot: slotName,
    });
    if (!withinRateLimit) return jsonResponse({ campaign: null }, 429, origin);

    const today = new Date().toISOString().slice(0, 10);
    const slots = await selectRows<CommercialSlot>(credentials, "banner_slots", {
      select: "id,page,slot,is_active,sales_enabled,verified_at,is_exclusive,capacity",
      page: `eq.${page}`,
      slot: `eq.${slotName}`,
      is_active: "eq.true",
      sales_enabled: "eq.true",
      verified_at: "not.is.null",
      limit: "2",
    });
    if (slots.length !== 1) return jsonResponse({ campaign: null }, 200, origin);

    const bookings = await selectRows<CommercialBooking>(credentials, "ad_bookings", {
      select: "id,campaign_id,page,slot,start_date,end_date,status,approved_at,hold_expires_at",
      page: `eq.${page}`,
      slot: `eq.${slotName}`,
      status: "eq.confirmed",
      approved_at: "not.is.null",
      start_date: `lte.${today}`,
      end_date: `gte.${today}`,
      order: "created_at.asc",
      limit: "20",
    });

    const campaignIds = [...new Set(bookings.map((booking) => booking.campaign_id))];
    const campaigns = campaignIds.length
      ? await selectRows<CommercialCampaign>(credentials, "ad_campaigns", {
        select: "id,title,slot,target_url,banner_desktop_url,banner_mobile_url,status,payment_status,creative_approved_at,payment_verified_at,approved_at,start_date,end_date,pricing_model",
        id: `in.(${campaignIds.join(",")})`,
        status: "in.(approved,active)",
        payment_status: "eq.verified",
        creative_approved_at: "not.is.null",
        payment_verified_at: "not.is.null",
        pricing_model: "eq.fixed",
        start_date: `lte.${today}`,
        end_date: `gte.${today}`,
        limit: "20",
      })
      : [];
    const campaignsById = new Map(campaigns.map((campaign) => [campaign.id, campaign]));

    const capacity = Math.max(1, Number(slots[0].capacity ?? 1));
    const eligible: Array<{ booking: CommercialBooking; campaign: CommercialCampaign; slot: CommercialSlot }> = [];
    for (const booking of bookings) {
      const campaign = campaignsById.get(booking.campaign_id);
      if (campaign && isEligibleCommercialDelivery(slots[0], booking, campaign)) {
        const creative = device === "mobile"
          ? campaign.banner_mobile_url || campaign.banner_desktop_url
          : campaign.banner_desktop_url || campaign.banner_mobile_url;
        if (isSafeHttpsUrl(creative) && isSafeHttpsUrl(campaign.target_url)) {
          eligible.push({ booking, campaign, slot: slots[0] });
        }
      }
      if (eligible.length > capacity) break;
    }

    if (eligible.length === 0) return jsonResponse({ campaign: null }, 200, origin);
    if (eligible.length > capacity || (slots[0].is_exclusive === true && eligible.length > 1)) {
      return jsonResponse({ campaign: null }, 200, origin);
    }

    // Rotate within the configured non-exclusive capacity; never add another page slot.
    const selected = eligible[Math.floor(Math.random() * eligible.length)];
    const issuedAt = Math.floor(Date.now() / 1000);
    const makeToken = (eventType: "impression" | "click") =>
      signCommercialAdEventToken({
        v: 1,
        campaignId: selected.campaign.id,
        bookingId: selected.booking.id,
        page,
        slot: slotName,
        eventType,
        issuedAt,
        expiresAt: issuedAt + 180,
        nonce: nonce(),
      }, secret);

    const [impressionToken, clickToken] = await Promise.all([
      makeToken("impression"),
      makeToken("click"),
    ]);
    const creativeUrl = device === "mobile"
      ? selected.campaign.banner_mobile_url || selected.campaign.banner_desktop_url
      : selected.campaign.banner_desktop_url || selected.campaign.banner_mobile_url;
    const aspectRatio = slotName === "sidebar"
      ? "300 / 250"
      : device === "mobile" && selected.campaign.banner_mobile_url
      ? "320 / 100"
      : "728 / 90";

    return jsonResponse({
      campaign: {
        imageUrl: creativeUrl,
        aspectRatio,
        destinationUrl: selected.campaign.target_url,
        alt: selected.campaign.title,
        impressionToken,
        clickToken,
      },
    }, 200, origin);
  } catch {
    // Commercial delivery must never break the marketplace page.
    return jsonResponse({ campaign: null }, 503, origin);
  }
});
