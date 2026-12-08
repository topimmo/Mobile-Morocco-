import {
  signCommercialAdEventToken,
  verifyCommercialAdEventToken,
  type CommercialAdEventClaims,
} from "./event-token.ts";

const secret = "test-only-secret-with-at-least-32-bytes";
const now = 1_800_000_000;
const claims: CommercialAdEventClaims = {
  v: 1,
  campaignId: "campaign-1",
  bookingId: "booking-1",
  page: "home",
  slot: "top",
  eventType: "impression",
  issuedAt: now,
  expiresAt: now + 120,
  nonce: "nonce-with-at-least-16",
};

Deno.test("signs and verifies a short-lived commercial event token", async () => {
  const token = await signCommercialAdEventToken(claims, secret);
  const verified = await verifyCommercialAdEventToken(token, secret, now + 1);
  if (JSON.stringify(verified) !== JSON.stringify(claims)) {
    throw new Error("Verified claims did not match the signed claims");
  }
});

Deno.test("rejects a token with a modified payload", async () => {
  const token = await signCommercialAdEventToken(claims, secret);
  const [payload, signature] = token.split(".");
  const tampered = `${payload.slice(0, -1)}A.${signature}`;
  const verified = await verifyCommercialAdEventToken(tampered, secret, now + 1);
  if (verified !== null) throw new Error("Tampered token was accepted");
});

Deno.test("rejects expired tokens", async () => {
  const token = await signCommercialAdEventToken(claims, secret);
  const verified = await verifyCommercialAdEventToken(token, secret, now + 120);
  if (verified !== null) throw new Error("Expired token was accepted");
});

Deno.test("rejects tokens signed with another secret", async () => {
  const token = await signCommercialAdEventToken(claims, secret);
  const verified = await verifyCommercialAdEventToken(
    token,
    "a-different-secret-that-is-long-enough",
    now + 1,
  );
  if (verified !== null) throw new Error("Token with wrong secret was accepted");
});

Deno.test("rejects token lifetimes longer than five minutes", async () => {
  let rejected = false;
  try {
    await signCommercialAdEventToken(
      { ...claims, expiresAt: now + 301 },
      secret,
    );
  } catch {
    rejected = true;
  }
  if (!rejected) throw new Error("Long-lived token was signed");
});

Deno.test("rejects oversized commercial event tokens before decoding", async () => {
  const verified = await verifyCommercialAdEventToken("A".repeat(4097), secret, now + 1);
  if (verified !== null) throw new Error("Oversized token was accepted");
});
