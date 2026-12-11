import {
  signMarketplaceCounterToken,
  verifyMarketplaceCounterToken,
  type MarketplaceCounterClaims,
  type MarketplaceCounterEntity,
  type MarketplaceCounterType,
} from "../_shared/marketplace-counter-token.ts";
import {
  jsonResponse,
  originAllowed,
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

function clientIp(request: Request): string | null {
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
  if (!response.ok) throw new Error("Marketplace counter database RPC failed");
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
  if (Deno.env.get("MARKETPLACE_COUNTER_EVENTS_ENABLED") !== "true") {
    return jsonResponse({ accepted: false }, 503, origin);
  }

  const secret = Deno.env.get("MARKETPLACE_COUNTER_EVENT_HMAC_SECRET");
  const credentials = serviceCredentials();
  if (!secret || new TextEncoder().encode(secret).length < 32 || !credentials) {
    return jsonResponse({ accepted: false }, 503, origin);
  }

  const ip = clientIp(request);
  if (!ip) return jsonResponse({ accepted: false }, 503, origin);
  const ipHash = await sha256(`${secret}:${ip}`);

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("application/json")) {
      return jsonResponse({ accepted: false }, 415, origin);
    }
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > 4096) {
      return jsonResponse({ accepted: false }, 413, origin);
    }
    const rawBody = await readBoundedBody(request, 4096);
    if (rawBody === null) return jsonResponse({ accepted: false }, 413, origin);
    let body: Record<string, unknown>;
    try { body = JSON.parse(rawBody) as Record<string, unknown>; }
    catch { return jsonResponse({ accepted: false }, 400, origin); }
    if (!body || typeof body !== "object" || Array.isArray(body)) return jsonResponse({ accepted: false }, 400, origin);

    if (body.action === "issue") {
      const entityType = body.entityType as MarketplaceCounterEntity;
      const entityId = typeof body.entityId === "string" ? body.entityId : "";
      const counterType = body.counterType as MarketplaceCounterType;
      const validEntity = ["listing", "item", "service", "shop", "store"].includes(entityType);
      const validCounter = counterType === "view" ||
        (entityType !== "listing" && ["phone", "whatsapp"].includes(counterType));
      if (!validEntity || !validCounter ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entityId)) {
        return jsonResponse({ accepted: false }, 400, origin);
      }

      const allowed = await callBooleanRpc(credentials, "allow_marketplace_counter_issue", {
        p_entity_type: entityType,
        p_entity_id: entityId,
        p_counter_type: counterType,
        p_ip_hash: ipHash,
      });
      if (!allowed) return jsonResponse({ accepted: false }, 202, origin);

      const issuedAt = Math.floor(Date.now() / 1000);
      const claims: MarketplaceCounterClaims = {
        v: 1, entityType, entityId, counterType, issuedAt,
        expiresAt: issuedAt + 120, nonce: randomNonce(), ipHash,
      };
      return jsonResponse({ accepted: true, token: await signMarketplaceCounterToken(claims, secret) }, 200, origin);
    }

    if (body.action === "record" && typeof body.token === "string") {
      const claims = await verifyMarketplaceCounterToken(body.token, secret);
      if (!claims || claims.ipHash !== ipHash) return jsonResponse({ accepted: false }, 202, origin);
      const accepted = await callBooleanRpc(credentials, "record_marketplace_counter_event", {
        p_entity_type: claims.entityType,
        p_entity_id: claims.entityId,
        p_counter_type: claims.counterType,
        p_nonce_hash: await sha256(claims.nonce),
        p_ip_hash: claims.ipHash,
      });
      return jsonResponse({ accepted }, 202, origin);
    }

    return jsonResponse({ accepted: false }, 400, origin);
  } catch {
    return jsonResponse({ accepted: false }, 503, origin);
  }
});
