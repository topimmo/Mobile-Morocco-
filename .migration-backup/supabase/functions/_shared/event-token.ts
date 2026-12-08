export type CommercialAdEventType = "impression" | "click";

export interface CommercialAdEventClaims {
  v: 1;
  campaignId: string;
  bookingId: string;
  page: string;
  slot: string;
  eventType: CommercialAdEventType;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
}

const encoder = new TextEncoder();
const MAX_TOKEN_TTL_SECONDS = 300;
const CLOCK_SKEW_SECONDS = 30;

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64Url(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error("Invalid base64url");
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  if (encoder.encode(secret).byteLength < 32) {
    throw new Error("HMAC secret must contain at least 32 bytes");
  }
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function validateClaims(claims: CommercialAdEventClaims): void {
  if (
    claims.v !== 1 ||
    !claims.campaignId ||
    !claims.bookingId ||
    !claims.page ||
    !claims.slot ||
    !["impression", "click"].includes(claims.eventType) ||
    !Number.isSafeInteger(claims.issuedAt) ||
    !Number.isSafeInteger(claims.expiresAt) ||
    claims.expiresAt <= claims.issuedAt ||
    claims.expiresAt - claims.issuedAt > MAX_TOKEN_TTL_SECONDS ||
    claims.nonce.length < 16
  ) {
    throw new Error("Invalid commercial ad event claims");
  }
}

export async function signCommercialAdEventToken(
  claims: CommercialAdEventClaims,
  secret: string,
): Promise<string> {
  validateClaims(claims);
  const key = await importHmacKey(secret);
  const payload = toBase64Url(encoder.encode(JSON.stringify(claims)));
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifyCommercialAdEventToken(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<CommercialAdEventClaims | null> {
  try {
    if (token.length > 4096) return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const key = await importHmacKey(secret);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      fromBase64Url(parts[1]),
      encoder.encode(parts[0]),
    );
    if (!valid) return null;

    const decoded = new TextDecoder().decode(fromBase64Url(parts[0]));
    const claims = JSON.parse(decoded) as CommercialAdEventClaims;
    validateClaims(claims);
    if (
      claims.issuedAt > nowSeconds + CLOCK_SKEW_SECONDS ||
      claims.expiresAt <= nowSeconds
    ) return null;
    return claims;
  } catch {
    return null;
  }
}
