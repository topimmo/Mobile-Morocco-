import {
  signLegacyAdEventToken,
  verifyLegacyAdEventToken,
  type LegacyAdEventClaims,
  type LegacyAdEventType,
} from "../_shared/legacy-ad-event-token.ts";
import {
  jsonResponse,
  originAllowed,
  selectRows,
  serviceCredentials,
} from "../_shared/http.ts";

interface LegacyAd {
  id: string;
  is_active: boolean;
  start_date: string;
  end_date: string;
}

function clientIp(request: Request): string | null {
  // Cloudflare's edge-provided address is preferred. Never trust a body/query IP.
  const value = request.headers.get("cf-connecting-ip")?.trim() ?? "";
  if (!value || value.length > 64 || !/^[0-9a-fA-F:.]+$/.test(value)) return null;
  return value;
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function randomNonce(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function recordWithDatabase(
  credentials: { url: string; key: string },
  claims: LegacyAdEventClaims,
): Promise<boolean> {
  const response = await fetch(`${credentials.url}/rest/v1/rpc/record_legacy_ad_event`, {
    method: "POST",
    headers: {
      apikey: credentials.key,
      Authorization: `Bearer ${credentials.key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      p_ad_id: claims.adId,
      p_event_type: claims.eventType,
      p_nonce_hash: await sha256(claims.nonce),
      p_ip_hash: claims.ipHash,
    }),
  });
  if (!response.ok) throw new Error("Legacy event database RPC failed");
  return await response.json() as boolean;
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: {
      "Access-Control-Allow-Origin": originAllowed(origin) ? (origin ?? "") : "",
      "Access-Control-Allow-Methods": "POST,OPTIONS",
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Vary": "Origin",
    } });
  }
  if (!originAllowed(origin)) return jsonResponse({ accepted: false }, 403, origin);
  if (request.method !== "POST") return jsonResponse({ accepted: false }, 405, origin);
  if (Deno.env.get("LEGACY_AD_EVENTS_ENABLED") !== "true") {
    return jsonResponse({ accepted: false }, 503, origin);
  }

  const secret = Deno.env.get("LEGACY_AD_EVENT_HMAC_SECRET");
  const credentials = serviceCredentials();
  if (!secret || new TextEncoder().encode(secret).length < 32 || !credentials) {
    return jsonResponse({ accepted: false }, 503, origin);
  }

  const ip = clientIp(request);
  if (!ip) return jsonResponse({ accepted: false }, 503, origin);
  const ipHash = await sha256(`${secret}:${ip}`);

  try {
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (contentLength > 4096) return jsonResponse({ accepted: false }, 413, origin);
    const body = await request.json();
    if (!body || typeof body !== "object") return jsonResponse({ accepted: false }, 400, origin);

    if (body.action === "issue") {
      const adId = typeof body.adId === "string" ? body.adId : "";
      const eventType = body.eventType as LegacyAdEventType;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(adId) ||
        !["impression", "click"].includes(eventType)) {
        return jsonResponse({ accepted: false }, 400, origin);
      }
      const now = new Date();
      const ads = await selectRows<LegacyAd>(credentials, "ads", {
        select: "id,is_active,start_date,end_date",
        id: `eq.${adId}`,
        is_active: "eq.true",
        start_date: `lte.${now.toISOString()}`,
        end_date: `gte.${now.toISOString()}`,
        limit: "1",
      });
      if (ads.length !== 1) return jsonResponse({ accepted: false }, 202, origin);

      const issuedAt = Math.floor(Date.now() / 1000);
      const claims: LegacyAdEventClaims = {
        v: 1,
        adId,
        eventType,
        issuedAt,
        expiresAt: issuedAt + 120,
        nonce: randomNonce(),
        ipHash,
      };
      return jsonResponse({
        accepted: true,
        token: await signLegacyAdEventToken(claims, secret),
      }, 200, origin);
    }

    if (body.action === "record" && typeof body.token === "string") {
      const claims = await verifyLegacyAdEventToken(body.token, secret);
      if (!claims || claims.ipHash !== ipHash) return jsonResponse({ accepted: false }, 202, origin);
      const accepted = await recordWithDatabase(credentials, claims);
      return jsonResponse({ accepted }, 202, origin);
    }

    return jsonResponse({ accepted: false }, 400, origin);
  } catch {
    return jsonResponse({ accepted: false }, 503, origin);
  }
});
