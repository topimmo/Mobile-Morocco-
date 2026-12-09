import { supabase } from "./client";

export type PublicCounterTable =
  | "ads"
  | "items"
  | "listings"
  | "repair_services"
  | "repair_shops"
  | "stores";

export type MarketplaceCounterType = "view" | "phone" | "whatsapp";
export type AdCounterType = "click" | "impression";

export function trackPublicCounter(
  table: "ads",
  id: string,
  counterType: AdCounterType,
): Promise<boolean>;
export function trackPublicCounter(
  table: Exclude<PublicCounterTable, "ads">,
  id: string,
  counterType: MarketplaceCounterType,
): Promise<boolean>;
export async function trackPublicCounter(
  table: PublicCounterTable,
  id: string,
  counterType: AdCounterType | MarketplaceCounterType,
): Promise<boolean> {
  if (!id) return false;

  if (import.meta.env.VITE_PUBLIC_ANALYTICS_EDGE_ENABLED === "true") {
    const { data, error } = await supabase.functions.invoke("public-analytics-events", {
      body: { table, id, counterType },
    });
    if (error) {
      console.warn("Public analytics event was not accepted:", error.message);
      return false;
    }
    return data?.accepted === true;
  }

  // Compatibility path for the staged rollout. Revoke these RPC grants only
  // after the Edge function is deployed and the client flag is enabled.
  let error: { message: string } | null = null;
  if (table === "ads") {
    if (counterType === "click") {
      ({ error } = await supabase.rpc("increment_ad_click", { p_ad_id: id }));
    } else if (counterType === "impression") {
      ({ error } = await supabase.rpc("increment_ad_impression", { p_ad_id: id }));
    } else {
      return false;
    }
  } else if (table === "items") {
    if (!["view", "phone", "whatsapp"].includes(counterType)) return false;
    ({ error } = await supabase.rpc("increment_item_counter", {
      p_item_id: id,
      p_counter_type: counterType,
    }));
  } else if (table === "listings") {
    if (counterType === "view") {
      ({ error } = await supabase.rpc("increment_listing_view", { p_listing_id: id }));
    } else if (counterType === "phone" || counterType === "whatsapp") {
      ({ error } = await supabase.rpc("increment_counter", {
        p_table_name: "listings",
        p_column_name: counterType === "phone" ? "phone_clicks" : "whatsapp_clicks",
        p_row_id: id,
      }));
    } else {
      return false;
    }
  } else if (table === "repair_services") {
    if (!["view", "phone", "whatsapp"].includes(counterType)) return false;
    ({ error } = await supabase.rpc("increment_service_counter", {
      p_service_id: id,
      p_counter_type: counterType,
    }));
  } else if (table === "repair_shops") {
    if (!["view", "phone", "whatsapp"].includes(counterType)) return false;
    ({ error } = await supabase.rpc("increment_shop_counter", {
      p_shop_id: id,
      p_counter_type: counterType,
    }));
  } else if (table === "stores") {
    if (!["view", "phone", "whatsapp"].includes(counterType)) return false;
    ({ error } = await supabase.rpc("increment_store_counter", {
      p_store_id: id,
      p_counter_type: counterType,
    }));
  }

  if (error) {
    console.warn("Legacy public analytics RPC failed:", error.message);
    return false;
  }
  return true;
}
