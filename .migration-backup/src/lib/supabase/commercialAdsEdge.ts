import { supabase } from "./client";
import type { PageKey, SlotType } from "./ads";

export interface CommercialEdgeBanner {
  imageUrl: string;
  aspectRatio: string;
  destinationUrl: string;
  alt: string;
  impressionToken: string;
  clickToken: string;
}

export function isCommercialAdEdgeEnabled(): boolean {
  return import.meta.env.VITE_COMMERCIAL_AD_EDGE_ENABLED === "true";
}

export async function getCommercialEdgeBanner(
  page: PageKey,
  slot: SlotType,
  device: "mobile" | "desktop",
): Promise<CommercialEdgeBanner | null> {
  if (!isCommercialAdEdgeEnabled() || (slot !== "top" && slot !== "bottom" && slot !== "sidebar")) {
    return null;
  }

  const { data, error } = await supabase.functions.invoke("commercial-ad-serve", {
    body: { page, slot, device },
  });

  if (error || !data?.campaign) return null;
  const campaign = data.campaign as CommercialEdgeBanner;
  if (
    typeof campaign.imageUrl !== "string" ||
    typeof campaign.aspectRatio !== "string" ||
    typeof campaign.destinationUrl !== "string" ||
    typeof campaign.impressionToken !== "string" ||
    typeof campaign.clickToken !== "string"
  ) return null;

  return campaign;
}

export async function recordCommercialEdgeEvent(token: string): Promise<void> {
  if (!isCommercialAdEdgeEnabled() || !token) return;
  const { data, error } = await supabase.functions.invoke("commercial-ad-events", {
    body: { token },
  });
  if (error) throw error;
  if (data?.accepted !== true) throw new Error("Commercial ad event was rejected");
}
