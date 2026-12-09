import {
  jsonResponse,
  originAllowed,
  serviceCredentials,
} from "../_shared/http.ts";

const TABLES = new Set([
  "ads",
  "items",
  "listings",
  "repair_services",
  "repair_shops",
  "stores",
]);

const COUNTERS_BY_TABLE: Record<string, Set<string>> = {
  ads: new Set(["click", "impression"]),
  items: new Set(["view", "phone", "whatsapp"]),
  listings: new Set(["view", "phone", "whatsapp"]),
  repair_services: new Set(["view", "phone", "whatsapp"]),
  repair_shops: new Set(["view", "phone", "whatsapp"]),
  stores: new Set(["view", "phone", "whatsapp"]),
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
  if (Deno.env.get("PUBLIC_ANALYTICS_ENABLED") !== "true") {
    return jsonResponse({ accepted: false }, 503, origin);
  }

  const salt = Deno.env.get("PUBLIC_ANALYTICS_IP_SALT");
  const credentials = serviceCredentials();
  if (!salt || new TextEncoder().encode(salt).length < 32 || !credentials) {
    return jsonResponse({ accepted: false }, 503, origin);
  }

  try {
    if (!(request.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) {
      return jsonResponse({ accepted: false }, 415, origin);
    }
    const contentLength = Number(request.headers.get("content-length") ?? "0");
    if (Number.isFinite(contentLength) && contentLength > 1024) {
      return jsonResponse({ accepted: false }, 413, origin);
    }
    const rawBody = await readBoundedBody(request, 1024);
    if (rawBody === null) return jsonResponse({ accepted: false }, 413, origin);

    let body: { table?: unknown; id?: unknown; counterType?: unknown };
    try {
      body = JSON.parse(rawBody) as { table?: unknown; id?: unknown; counterType?: unknown };
    } catch {
      return jsonResponse({ accepted: false }, 400, origin);
    }

    const table = typeof body?.table === "string" ? body.table : "";
    const id = typeof body?.id === "string" ? body.id : "";
    const counterType = typeof body?.counterType === "string" ? body.counterType : "";
    if (
      !TABLES.has(table) ||
      !UUID_PATTERN.test(id) ||
      !COUNTERS_BY_TABLE[table]?.has(counterType)
    ) {
      return jsonResponse({ accepted: false }, 400, origin);
    }

    const ip = clientIp(request);
    if (!ip) return jsonResponse({ accepted: false }, 503, origin);
    const ipHash = await sha256(`${salt}:${ip}`);
    const response = await fetch(
      `${credentials.url}/rest/v1/rpc/increment_public_analytics_counter`,
      {
        method: "POST",
        headers: {
          apikey: credentials.key,
          ...(credentials.authorization ? { Authorization: credentials.authorization } : {}),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_ip_hash: ipHash,
          p_table: table,
          p_id: id,
          p_counter_type: counterType,
        }),
      },
    );
    if (!response.ok) return jsonResponse({ accepted: false }, 503, origin);
    const accepted = await response.json() as boolean;
    return jsonResponse({ accepted: accepted === true }, 202, origin);
  } catch {
    return jsonResponse({ accepted: false }, 503, origin);
  }
});
