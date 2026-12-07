import { supabase } from "@/lib/supabase/client";

export type MarketplaceCounterEntity = "listing" | "item" | "service" | "shop" | "store";
export type MarketplaceCounterType = "view" | "phone" | "whatsapp";

const secureCounterEventsEnabled = () =>
  import.meta.env.VITE_MARKETPLACE_COUNTER_EVENTS_ENABLED === "true";

async function recordSecureCounterEvent(
  entityType: MarketplaceCounterEntity,
  entityId: string,
  counterType: MarketplaceCounterType,
): Promise<void> {
  const issued = await supabase.functions.invoke("marketplace-counter-events", {
    body: { action: "issue", entityType, entityId, counterType },
  });
  if (issued.error || typeof issued.data?.token !== "string") {
    throw issued.error ?? new Error("Marketplace counter token was not issued");
  }

  const recorded = await supabase.functions.invoke("marketplace-counter-events", {
    body: { action: "record", token: issued.data.token },
  });
  if (recorded.error) throw recorded.error;
  if (recorded.data?.accepted !== true) {
    throw new Error("Marketplace counter event was rejected");
  }
}

async function recordLegacyCounterEvent(
  entityType: MarketplaceCounterEntity,
  entityId: string,
  counterType: MarketplaceCounterType,
): Promise<void> {
  switch (entityType) {
    case "listing": {
      if (counterType !== "view") return;
      const { error } = await supabase.rpc("increment_listing_view", { p_listing_id: entityId });
      if (error) throw error;
      return;
    }
    case "item": {
      const { error } = await supabase.rpc("increment_item_counter", { p_item_id: entityId, p_counter_type: counterType });
      if (error) throw error;
      return;
    }
    case "service": {
      const { error } = await supabase.rpc("increment_service_counter", { p_service_id: entityId, p_counter_type: counterType });
      if (error) throw error;
      return;
    }
    case "shop": {
      const { error } = await supabase.rpc("increment_shop_counter", { p_shop_id: entityId, p_counter_type: counterType });
      if (error) throw error;
      return;
    }
    case "store": {
      const { error } = await supabase.rpc("increment_store_counter", { p_store_id: entityId, p_counter_type: counterType });
      if (error) throw error;
      return;
    }
  }
}

/**
 * Record a public marketplace counter event.
 * The secure path is opt-in until its SQL and Edge Function are deployed and verified in staging.
 * When enabled, failures fail closed; they never fall back to the publicly callable legacy RPCs.
 */
export async function recordMarketplaceCounter(
  entityType: MarketplaceCounterEntity,
  entityId: string,
  counterType: MarketplaceCounterType,
): Promise<void> {
  try {
    if (secureCounterEventsEnabled()) {
      await recordSecureCounterEvent(entityType, entityId, counterType);
    } else {
      await recordLegacyCounterEvent(entityType, entityId, counterType);
    }
  } catch (error) {
    console.error("Marketplace counter event failed:", { entityType, counterType, error });
  }
}
