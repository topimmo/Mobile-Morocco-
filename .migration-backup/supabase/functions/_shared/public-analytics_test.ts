import {
  isAllowedPublicAnalyticsCounter,
  isValidPublicAnalyticsTargetId,
} from "./public-analytics.ts";

Deno.test("allows only supported public analytics counters", () => {
  if (!isAllowedPublicAnalyticsCounter("ads", "click")) throw new Error("Ad click rejected");
  if (!isAllowedPublicAnalyticsCounter("ads", "impression")) throw new Error("Ad impression rejected");
  if (!isAllowedPublicAnalyticsCounter("items", "view")) throw new Error("Item view rejected");
  if (!isAllowedPublicAnalyticsCounter("stores", "whatsapp")) throw new Error("Store WhatsApp click rejected");
  if (isAllowedPublicAnalyticsCounter("profiles", "view")) throw new Error("Unknown table accepted");
  if (isAllowedPublicAnalyticsCounter("ads", "view")) throw new Error("Unsupported ad counter accepted");
  if (isAllowedPublicAnalyticsCounter("items", "click")) throw new Error("Unsupported item counter accepted");
});

Deno.test("requires a valid UUID target identifier", () => {
  if (!isValidPublicAnalyticsTargetId("123e4567-e89b-42d3-a456-426614174000")) {
    throw new Error("Valid UUID rejected");
  }
  if (isValidPublicAnalyticsTargetId("not-a-uuid")) throw new Error("Invalid UUID accepted");
  if (isValidPublicAnalyticsTargetId("123e4567-e89b-42d3-a456-426614174000 OR true")) {
    throw new Error("SQL-like identifier accepted");
  }
});
