export type MarketplaceCounterEntity = "listing" | "item" | "service" | "shop" | "store";
export type MarketplaceCounterType = "view" | "phone" | "whatsapp";

export interface MarketplaceCounterClaims {
  v: 1;
  entityType: MarketplaceCounterEntity;
  entityId: string;
  counterType: MarketplaceCounterType;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
  ipHash: string;
}

const encoder = new TextEncoder();
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HEX_64_RE = /^[0-9a-f]{64}$/i;
const MAX_TTL_SECONDS = 120;
const CLOCK_SKEW_SECONDS = 15;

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

function validateClaims(claims: MarketplaceCounterClaims): void {
  const validEntity = ["listing", "item", "service", "shop", "store"].includes(claims.entityType);
  const validCounter = claims.counterType === "view" ||
    (claims.entityType !== "listing" && ["phone", "whatsapp"].includes(claims.counterType));
  if (
    claims.v !== 1 ||
    !validEntity ||
    !UUID_RE.test(claims.entityId) ||
    !validCounter ||
    !Number.isSafeInteger(claims.issuedAt) ||
    !Number.isSafeInteger(claims.expiresAt) ||
    claims.expiresAt <= claims.issuedAt ||
    claims.expiresAt - claims.issuedAt > MAX_TTL_SECONDS ||
    !/^[0-9a-f]{48}$/i.test(claims.nonce) ||
    !HEX_64_RE.test(claims.ipHash)
  ) throw new Error("Invalid marketplace counter claims");
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  if (encoder.encode(secret).byteLength < 32) throw new Error("HMAC secret must contain at least 32 bytes");
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signMarketplaceCounterToken(claims: MarketplaceCounterClaims, secret: string): Promise<string> {
  validateClaims(claims);
  const key = await importHmacKey(secret);
  const payload = toBase64Url(encoder.encode(JSON.stringify(claims)));
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return `${payload}.${toBase64Url(new Uint8Array(signature))}`;
}

export async function verifyMarketplaceCounterToken(
  token: string,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<MarketplaceCounterClaims | null> {
  try {
    if (token.length > 2048) return null;
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const key = await importHmacKey(secret);
    const valid = await crypto.subtle.verify("HMAC", key, fromBase64Url(parts[1]), encoder.encode(parts[0]));
    if (!valid) return null;
    const claims = JSON.parse(new TextDecoder().decode(fromBase64Url(parts[0]))) as MarketplaceCounterClaims;
    validateClaims(claims);
    if (claims.issuedAt > nowSeconds + CLOCK_SKEW_SECONDS || claims.expiresAt <= nowSeconds) return null;
    return claims;
  } catch {
    return null;
  }
}
