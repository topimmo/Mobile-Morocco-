import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { enforceEdgeRateLimit } from "../_shared/rate-limit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "Retry-After",
  "Cache-Control": "no-store, max-age=0",
  "Pragma": "no-cache",
};
const json = (body: Record<string, unknown>, status = 200, extraHeaders: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8", ...extraHeaders },
  });

const allowedRights = new Set(["licensed", "permission_granted", "public_domain"]);
const allowedContentRights = new Set([...allowedRights, "public_source_reference", "original_copy"]);
const allowedCandidateStatuses = new Set(["ready_for_preview", "approved"]);
const publicFields = [
  "title", "name", "name_ar", "name_fr", "store_type", "brand", "model", "category", "description", "description_ar",
  "description_fr", "price", "currency", "condition", "city", "storage", "ram",
  "battery", "screen", "processor", "graphics", "specifications", "working_hours",
  "working_days", "services", "warranty", "availability", "phone", "whatsapp", "website", "address",
  "address_ar", "address_fr", "email", "estimated_duration", "device_types", "price_on_request",
] as const;

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeData(input: unknown, allowContact: boolean): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const source = input as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const key of publicFields) {
    if (!allowContact && ["phone", "whatsapp", "website", "address", "address_ar", "address_fr", "email"].includes(key)) continue;
    const value = source[key];
    if (value === null || value === undefined) continue;
    if (typeof value === "string") output[key] = value.slice(0, 2000);
    else if (typeof value === "number" || typeof value === "boolean") output[key] = value;
    else if (Array.isArray(value)) output[key] = value.slice(0, 30);
    else if (typeof value === "object" && ["specifications", "working_hours"].includes(key)) output[key] = value;
  }
  return output;
}

function safeMedia(input: unknown): Array<{ url: string; alt: string; referenceOnly: boolean }> {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 8).flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const media = entry as Record<string, unknown>;
    const rightsStatus = String(media.rights_status);
    const referenceOnly = rightsStatus === "public_source_reference";
    if (typeof media.url !== "string" || (!allowedRights.has(rightsStatus) && !referenceOnly)) return [];
    if (typeof media.rights_evidence !== "string" || media.rights_evidence.trim().length < 8) return [];
    try {
      const parsed = new URL(media.url);
      if (parsed.protocol !== "https:") return [];
      return [{ url: parsed.toString(), alt: typeof media.alt === "string" ? media.alt.slice(0, 160) : "صورة مرجعية", referenceOnly }];
    } catch {
      return [];
    }
  });
}

function storedMedia(input: unknown, altFallback: string, referenceOnly: boolean) {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 8).flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const media = entry as Record<string, unknown>;
    if (typeof media.image_url !== "string" || !media.image_url.startsWith("https://")) return [];
    return [{
      url: media.image_url,
      alt: String(media.alt_text_ar || media.alt_text_fr || altFallback).slice(0, 160),
      referenceOnly,
    }];
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return json({ error: "preview_service_unavailable" }, 503);

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { "x-mm-client-ip": request.headers.get("cf-connecting-ip") ?? "" } },
  });
  try {
    const rateLimit = await enforceEdgeRateLimit(admin, request, {
      scope: "merchant_preview",
      targetId: "00000000-0000-4000-8000-000000000011",
      maxRequests: 30,
      windowSeconds: 600,
    });
    if (!rateLimit.allowed) {
      return json({ error: "rate_limit_exceeded" }, 429, { "Retry-After": String(rateLimit.retryAfterSeconds) });
    }
  } catch {
    return json({ error: "rate_limit_unavailable" }, 503);
  }

  try {
    const payload = await request.json();
    const token = typeof payload?.token === "string" ? payload.token.trim() : "";
    const action = typeof payload?.action === "string" ? payload.action : "view";
    if (typeof token !== "string" || token.length > 100 || !["view", "approve", "decline"].includes(action)) {
      return json({ error: "invalid_request" }, 400);
    }
    if (!/^[A-Za-z0-9_-]{40,100}$/.test(token)) return json({ error: "invalid_or_expired_link" }, 404);

    const tokenHash = await sha256Hex(token);
    const { data: prospect, error: prospectError } = await admin
      .from("merchant_prospects")
      .select("id,business_name,business_type,city,consent_status,preview_status,preview_expires_at,linked_store_id,public_contact,source_url")
      .eq("preview_token_hash", tokenHash)
      .maybeSingle();

    if (prospectError || !prospect) return json({ error: "invalid_or_expired_link" }, 404);
    if (!prospect.preview_expires_at || new Date(prospect.preview_expires_at).getTime() <= Date.now()) {
      return json({ error: "invalid_or_expired_link" }, 404);
    }
    if (!["shared", "ready", "approved"].includes(prospect.preview_status) ||
        ["declined", "withdrawn"].includes(prospect.consent_status)) {
      return json({ error: "preview_unavailable" }, 410);
    }

    if (action === "approve" || action === "decline") {
      const { data: consentResult, error: consentError } = await admin.rpc(
        "record_merchant_preview_consent",
        { p_token_hash: tokenHash, p_action: action },
      );
      if (consentError || !consentResult?.success) return json({ error: "consent_record_failed" }, 409);
      return json(consentResult);
    }
    if (action !== "view") return json({ error: "invalid_action" }, 400);

    const { data: candidates, error: candidatesError } = await admin
      .from("catalog_import_candidates")
      .select("id,candidate_type,candidate_data,media_manifest,source_rights_status,source_rights_notes,consent_status,review_status,source_url,source_name")
      .eq("prospect_id", prospect.id)
      .in("review_status", Array.from(allowedCandidateStatuses))
      .in("source_rights_status", Array.from(allowedContentRights))
      .not("consent_status", "in", '("declined","withdrawn")')
      .order("created_at", { ascending: false })
      .limit(100);

    if (candidatesError) return json({ error: "preview_unavailable" }, 503);

    const eligibleCandidates = (candidates || []).filter((candidate) =>
      typeof candidate.source_rights_notes === "string" && candidate.source_rights_notes.trim().length >= 8
    );
    const allowContact = prospect.consent_status === "granted";
    let storeProfile: Record<string, unknown> = {};
    const previewItems: Array<Record<string, unknown>> = [];

    if (prospect.linked_store_id) {
      const { data: store } = await admin.from("stores")
        .select("name_ar,name_fr,description_ar,description_fr,store_type,address_ar,address_fr,phone,whatsapp,email,website,working_hours,working_days")
        .eq("id", prospect.linked_store_id).maybeSingle();
      if (store) storeProfile = safeData(store, allowContact);

      const { data: storeImages } = await admin.from("store_images")
        .select("image_url,alt_text_ar,alt_text_fr,sort_order")
        .eq("store_id", prospect.linked_store_id)
        .order("sort_order", { ascending: true })
        .limit(8);
      const gallery = storedMedia(storeImages, prospect.business_name, true);
      if (gallery.length) {
        previewItems.push({
          id: "linked-store-gallery",
          type: "store",
          data: { title: prospect.business_name, description: "صور صفحة المتجر المسجلة حالياً" },
          media: gallery,
        });
      }

      const { data: linkedItems } = await admin.from("items")
        .select("id,item_type,title_ar,title_fr,description_ar,description_fr,price,price_text,currency,condition,brand,model,phone_details,computer_details,details,status,stock_quantity,item_images(image_url,alt_text_ar,alt_text_fr,sort_order)")
        .eq("store_id", prospect.linked_store_id)
        .eq("is_demo", false)
        .in("status", ["approved", "pending"])
        .order("created_at", { ascending: false })
        .limit(50);
      const candidateIds = new Set(eligibleCandidates.map((candidate) => candidate.id));
      for (const item of linkedItems || []) {
        const details = item.details && typeof item.details === "object" ? item.details as Record<string, unknown> : {};
        const importedCandidateId = typeof details.merchant_candidate_id === "string" ? details.merchant_candidate_id : "";
        if (importedCandidateId && candidateIds.has(importedCandidateId)) continue;
        const phone = item.phone_details && typeof item.phone_details === "object" ? item.phone_details as Record<string, unknown> : {};
        const computer = item.computer_details && typeof item.computer_details === "object" ? item.computer_details as Record<string, unknown> : {};
        const data = safeData({
          title: item.title_ar || item.title_fr,
          description_ar: item.description_ar,
          description_fr: item.description_fr,
          price: item.price,
          currency: item.currency,
          condition: item.condition,
          brand: item.brand,
          model: item.model,
          storage: phone.storage || computer.storage,
          battery: phone.battery,
          ram: computer.ram,
          processor: computer.processor,
          screen: computer.screen,
          graphics: computer.graphics,
          specifications: details.specifications || computer,
          availability: item.status === "approved" ? "معروض حالياً في المتجر" : "مسودة تحتاج مراجعة صاحب المتجر",
        }, true);
        previewItems.push({
          id: item.id,
          type: item.item_type === "phone" || item.item_type === "computer" ? "item" : "item",
          data,
          media: storedMedia(item.item_images, String(data.title || prospect.business_name), item.status !== "approved"),
        });
      }

      const { data: services } = await admin.from("repair_services")
        .select("id,service_name_ar,service_name_fr,description_ar,description_fr,device_types,price,price_on_request,estimated_duration,status,is_demo")
        .eq("store_id", prospect.linked_store_id)
        .eq("is_demo", false)
        .in("status", ["approved", "pending"])
        .order("created_at", { ascending: false })
        .limit(30);
      for (const service of services || []) {
        previewItems.push({
          id: service.id,
          type: "repair_service",
          data: safeData({
            title: service.service_name_ar || service.service_name_fr,
            description_ar: service.description_ar,
            description_fr: service.description_fr,
            device_types: service.device_types,
            price: service.price,
            price_on_request: service.price_on_request,
            estimated_duration: service.estimated_duration,
            availability: service.status === "approved" ? "خدمة معروضة حالياً" : "خدمة تحتاج مراجعة صاحب المتجر",
          }, true),
          media: [],
        });
      }
    }

    // A store candidate is the source of the merchant profile, not a fake product card.
    const storeCandidate = eligibleCandidates.find((candidate) => candidate.candidate_type === "store");
    if (storeCandidate) {
      const sourceProfile = safeData(storeCandidate.candidate_data, allowContact && storeCandidate.consent_status === "granted");
      const profileMap: Record<string, string> = {
        description_ar: "description_ar",
        description_fr: "description_fr",
        address: "address_ar",
        phone: "phone",
        whatsapp: "whatsapp",
        website: "website",
        working_hours: "working_hours",
        working_days: "working_days",
      };
      for (const [sourceKey, targetKey] of Object.entries(profileMap)) {
        if (sourceProfile[sourceKey] !== undefined && sourceProfile[sourceKey] !== null && sourceProfile[sourceKey] !== "") {
          storeProfile[targetKey] = sourceProfile[sourceKey];
        }
      }
      if (sourceProfile.title || sourceProfile.name) {
        storeProfile.name_ar = sourceProfile.title || sourceProfile.name;
        storeProfile.name_fr = sourceProfile.title || sourceProfile.name;
      }
      const storeMedia = safeMedia(storeCandidate.media_manifest);
      if (storeMedia.length) {
        previewItems.push({
          id: storeCandidate.id,
          type: "store",
          sourceUrl: storeCandidate.source_url,
          data: safeData(storeCandidate.candidate_data, allowContact && storeCandidate.consent_status === "granted"),
          media: storeMedia,
        });
      }
    }

    for (const candidate of eligibleCandidates) {
      if (candidate.candidate_type === "store") continue;
      previewItems.push({
        id: candidate.id,
        type: candidate.candidate_type,
        sourceUrl: candidate.source_url,
        data: safeData(candidate.candidate_data, allowContact && candidate.consent_status === "granted"),
        media: safeMedia(candidate.media_manifest),
      });
    }

    return json({
      merchant: {
        name: prospect.business_name,
        type: prospect.business_type,
        city: prospect.city,
        consentStatus: prospect.consent_status,
        contact: allowContact ? prospect.public_contact : null,
        sourceUrl: prospect.source_url,
        profile: storeProfile,
      },
      items: previewItems.slice(0, 100),
      notice: "معاينة خاصة للتاجر فقط. لا تعني الموافقة على النشر العام. الصور المرجعية أو المسودات لا تُنشر قبل التحقق والموافقة.",
    });
  } catch (error) {
    console.error("merchant-preview failed", error);
    return json({ error: "invalid_request" }, 400);
  }
});
