import {
  signLegacyAdEventToken,
  verifyLegacyAdEventToken,
  type LegacyAdEventClaims,
} from "./legacy-ad-event-token.ts";

const secret = "legacy-ad-test-secret-with-more-than-32-bytes";
const now = 1_800_000_000;
const claims: LegacyAdEventClaims = {
  v: 1,
  adId: "b6f6e1e0-8c5b-4b4d-9b8a-0e8c7c7c1f20",
  eventType: "impression",
  issuedAt: now,
  expiresAt: now + 120,
  nonce: "0123456789abcdef0123456789abcdef0123456789abcdef",
  ipHash: "a".repeat(64),
};

Deno.test("legacy ad event token round-trips", async () => {
  const token = await signLegacyAdEventToken(claims, secret);
  const result = await verifyLegacyAdEventToken(token, secret, now + 1);
  if (JSON.stringify(result) !== JSON.stringify(claims)) throw new Error("Claims mismatch");
});

Deno.test("legacy ad event token rejects tampering", async () => {
  const token = await signLegacyAdEventToken(claims, secret);
  const [payload, signature] = token.split(".");
  if (await verifyLegacyAdEventToken(`${payload.slice(0, -1)}A.${signature}`, secret, now + 1)) {
    throw new Error("Tampered token accepted");
  }
});

Deno.test("legacy ad event token rejects expiry and wrong secret", async () => {
  const token = await signLegacyAdEventToken(claims, secret);
  if (await verifyLegacyAdEventToken(token, secret, now + 120)) throw new Error("Expired token accepted");
  if (await verifyLegacyAdEventToken(token, "wrong-secret-with-more-than-32-bytes", now + 1)) {
    throw new Error("Wrong secret accepted");
  }
});

Deno.test("legacy ad event token rejects invalid ad IDs and long TTLs", async () => {
  for (const invalid of [
    { ...claims, adId: "not-a-uuid" },
    { ...claims, expiresAt: now + 121 },
  ]) {
    let rejected = false;
    try { await signLegacyAdEventToken(invalid, secret); } catch { rejected = true; }
    if (!rejected) throw new Error("Invalid claims accepted");
  }
});
