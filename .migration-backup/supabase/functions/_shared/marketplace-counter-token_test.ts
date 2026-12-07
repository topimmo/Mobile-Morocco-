import {
  signMarketplaceCounterToken,
  verifyMarketplaceCounterToken,
  type MarketplaceCounterClaims,
} from "./marketplace-counter-token.ts";

const secret = "marketplace-counter-test-secret-longer-than-32-bytes";
const now = 1_800_000_000;
const claims: MarketplaceCounterClaims = {
  v: 1,
  entityType: "item",
  entityId: "b6f6e1e0-8c5b-4b4d-9b8a-0e8c7c7c1f20",
  counterType: "view",
  issuedAt: now,
  expiresAt: now + 120,
  nonce: "0123456789abcdef0123456789abcdef0123456789abcdef",
  ipHash: "a".repeat(64),
};

Deno.test("marketplace counter token round-trips", async () => {
  const token = await signMarketplaceCounterToken(claims, secret);
  const result = await verifyMarketplaceCounterToken(token, secret, now + 1);
  if (JSON.stringify(result) !== JSON.stringify(claims)) throw new Error("Claims mismatch");
});

Deno.test("marketplace counter token rejects tampering, expiry and wrong secret", async () => {
  const token = await signMarketplaceCounterToken(claims, secret);
  const [payload, signature] = token.split(".");
  if (await verifyMarketplaceCounterToken(`${payload.slice(0, -1)}A.${signature}`, secret, now + 1)) throw new Error("Tampered token accepted");
  if (await verifyMarketplaceCounterToken(token, secret, now + 120)) throw new Error("Expired token accepted");
  if (await verifyMarketplaceCounterToken(token, "wrong-secret-with-more-than-32-bytes", now + 1)) throw new Error("Wrong secret accepted");
});

Deno.test("listing tokens cannot represent contact clicks", async () => {
  let rejected = false;
  try {
    await signMarketplaceCounterToken({ ...claims, entityType: "listing", counterType: "phone" }, secret);
  } catch { rejected = true; }
  if (!rejected) throw new Error("Invalid listing contact counter accepted");
});
