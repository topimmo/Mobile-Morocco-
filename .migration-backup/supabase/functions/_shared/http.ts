const allowedOrigins = (Deno.env.get("COMMERCIAL_AD_ALLOWED_ORIGINS") ??
  "https://www.mobilemorocco.com,https://mobilemorocco.com")
  .split(",").map((value) => value.trim()).filter(Boolean);

export function corsHeaders(origin: string | null): Headers {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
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

export interface ServiceCredentials {
  url: string;
  key: string;
  authorization?: string;
}

export function serviceCredentials(): ServiceCredentials | null {
  const url = Deno.env.get("SUPABASE_URL");
  const legacyKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (url && legacyKey) {
    return {
      url: url.endsWith("/") ? url.slice(0, -1) : url,
      key: legacyKey,
      authorization: `Bearer ${legacyKey}`,
    };
  }

  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    const secretKey = keys.default;
    // Opaque sb_secret_* keys belong in apikey only; they are not JWTs.
    return url && typeof secretKey === "string"
      ? { url: url.endsWith("/") ? url.slice(0, -1) : url, key: secretKey }
      : null;
  } catch {
    return null;
  }
}

export async function selectRows<T>(
  credentials: ServiceCredentials,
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
  credentials: ServiceCredentials,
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
