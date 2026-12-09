const allowedOrigins = (Deno.env.get("COMMERCIAL_AD_ALLOWED_ORIGINS") ??
  "https://www.mobilemorocco.com,https://mobilemorocco.com")
  .split(",").map((value) => value.trim()).filter(Boolean);

export function corsHeaders(origin: string | null): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Vary": "Origin",
  });
  if (origin && allowedOrigins.includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

export function originAllowed(origin: string | null): boolean {
  return !origin || allowedOrigins.includes(origin);
}

export function jsonResponse(
  body: unknown,
  status = 200,
  origin: string | null = null,
): Response {
  const headers = corsHeaders(origin);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(body), { status, headers });
}

export function serviceCredentials(): { url: string; key: string } | null {
  const url = Deno.env.get("SUPABASE_URL");
  const legacyKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  let secretKey = legacyKey;
  if (!secretKey) {
    try {
      const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
      secretKey = keys.default;
    } catch {
      return null;
    }
  }
  return url && secretKey ? { url: url.replace(/\/$/, ""), key: secretKey } : null;
}

export async function selectRows<T>(
  credentials: { url: string; key: string },
  table: string,
  params: Record<string, string>,
): Promise<T[]> {
  const url = new URL(`${credentials.url}/rest/v1/${table}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const headers = new Headers({
    apikey: credentials.key,
    Accept: "application/json",
  });
  if (credentials.authorization) headers.set("Authorization", credentials.authorization);
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error("Database query failed");
  return await response.json() as T[];
}

export async function insertEvent(
  credentials: { url: string; key: string },
  event: Record<string, unknown>,
): Promise<boolean> {
  const url = new URL(`${credentials.url}/rest/v1/ad_events`);
  url.searchParams.set("on_conflict", "event_key");
  const response = await fetch(url, {
    method: "POST",
    headers: {
      apikey: credentials.key,
      ...(credentials.authorization ? { Authorization: credentials.authorization } : {}),
      "Content-Type": "application/json",
      Prefer: "resolution=ignore-duplicates,return=representation",
    },
    body: JSON.stringify(event),
  });
  if (!response.ok) throw new Error("Event insert failed");
  const rows = await response.json() as unknown[];
  return rows.length > 0;
}
