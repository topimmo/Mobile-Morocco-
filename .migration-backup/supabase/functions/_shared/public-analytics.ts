const COUNTERS_BY_TABLE: Record<string, ReadonlySet<string>> = {
  ads: new Set(["click", "impression"]),
  items: new Set(["view", "phone", "whatsapp"]),
  listings: new Set(["view", "phone", "whatsapp"]),
  repair_services: new Set(["view", "phone", "whatsapp"]),
  repair_shops: new Set(["view", "phone", "whatsapp"]),
  stores: new Set(["view", "phone", "whatsapp"]),
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isAllowedPublicAnalyticsCounter(table: string, counterType: string): boolean {
  return COUNTERS_BY_TABLE[table]?.has(counterType) ?? false;
}

export function isValidPublicAnalyticsTargetId(id: string): boolean {
  return UUID_PATTERN.test(id);
}
