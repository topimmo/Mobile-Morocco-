import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { enforceEdgeRateLimit } from "../_shared/rate-limit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_URL") ?? "https://www.mobilemorocco.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "Retry-After",
  "Vary": "Origin",
};
const json = (status: number, body: Record<string, unknown>, extraHeaders: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", ...extraHeaders } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !serviceKey || !anonKey) return json(500, { error: "Server configuration missing" });

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { "x-mm-client-ip": req.headers.get("cf-connecting-ip") ?? "" } },
  });
  try {
    const rateLimit = await enforceEdgeRateLimit(admin, req, {
      scope: "invite_merchant_owner",
      targetId: "00000000-0000-4000-8000-000000000012",
      maxRequests: 5,
      windowSeconds: 600,
    });
    if (!rateLimit.allowed) {
      return json(429, { error: "rate_limit_exceeded" }, { "Retry-After": String(rateLimit.retryAfterSeconds) });
    }
  } catch {
    return json(503, { error: "rate_limit_unavailable" });
  }

  const authHeader = req.headers.get("Authorization");

  let body: { prospect_id?: string; email?: string; preview_token?: string };
  try { body = await req.json(); } catch { return json(400, { error: "Invalid JSON" }); }
  const previewTokenForLimit = typeof body.preview_token === "string" ? body.preview_token.trim() : "";
  if (previewTokenForLimit) {
    const tokenDigest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(previewTokenForLimit));
    const tokenHashForLimit = Array.from(new Uint8Array(tokenDigest), byte => byte.toString(16).padStart(2, "0")).join("");
    try {
      const tokenRateLimit = await enforceEdgeRateLimit(admin, req, {
        scope: `invite_merchant_owner_token:${tokenHashForLimit}`,
        targetId: "00000000-0000-4000-8000-000000000013",
        maxRequests: 3,
        windowSeconds: 3600,
      });
      if (!tokenRateLimit.allowed) {
        return json(429, { error: "rate_limit_exceeded" }, { "Retry-After": String(tokenRateLimit.retryAfterSeconds) });
      }
    } catch {
      return json(503, { error: "rate_limit_unavailable" });
    }
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: "A valid owner email is required" });

  let isAdmin = false;
  if (authHeader?.startsWith("Bearer ")) {
    const caller = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
    const { data: callerData } = await caller.auth.getUser();
    if (callerData.user) {
      const { data: actor } = await admin.from("profiles").select("role,is_admin").eq("id", callerData.user.id).maybeSingle();
      isAdmin = actor?.role === "admin" || actor?.is_admin === true;
    }
  }

  let prospectQuery = admin.from("merchant_prospects")
    .select("id,business_name,business_type,city,consent_status,linked_store_id,linked_repair_shop_id,invited_user_id,account_status");
  if (isAdmin && typeof body.prospect_id === "string") {
    const prospectId = typeof body.prospect_id === "string" ? body.prospect_id : "";
    if (!prospectId) return json(400, { error: "A merchant prospect is required" });
    prospectQuery = prospectQuery.eq("id", prospectId);
  } else {
    const previewToken = typeof body.preview_token === "string" ? body.preview_token.trim() : "";
    if (!/^[A-Za-z0-9_-]{40,100}$/.test(previewToken)) return json(401, { error: "A valid owner preview token is required" });
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(previewToken));
    const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    prospectQuery = prospectQuery.eq("preview_token_hash", tokenHash);
  }
  const { data: prospect, error: prospectError } = await prospectQuery.maybeSingle();
  if (prospectError || !prospect) return json(404, { error: "Merchant prospect not found" });
  if (prospect.consent_status !== "granted") return json(409, { error: "Merchant must approve the preview before receiving an account invitation" });
  const prospectId = prospect.id;
  if (!isAdmin) {
    const previewToken = String(body.preview_token || "").trim();
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(previewToken));
    const tokenHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const { data: validPreview } = await admin.from("merchant_prospects")
      .select("id").eq("id", prospect.id).eq("preview_token_hash", tokenHash)
      .gt("preview_expires_at", new Date().toISOString()).maybeSingle();
    if (!validPreview) return json(410, { error: "Preview link expired" });
  }
  if (prospect.invited_user_id && ["invited", "active"].includes(prospect.account_status)) return json(409, { error: "This merchant already has an account invitation or active account" });

  const isRepairShop = prospect.business_type === "repair_shop";
  // A linked business record may be claimed only while it is unowned.
  if (isRepairShop && prospect.linked_repair_shop_id) {
    const { data: linkedShop, error: linkedShopError } = await admin.from("repair_shops")
      .select("id,user_id").eq("id", prospect.linked_repair_shop_id).maybeSingle();
    if (linkedShopError || !linkedShop) return json(404, { error: "Linked repair shop not found" });
    if (linkedShop.user_id) return json(409, { error: "Linked repair shop already has an owner; ownership cannot be transferred by invitation" });
  } else if (!isRepairShop && prospect.linked_store_id) {
    const { data: linkedStore, error: linkedStoreError } = await admin.from("stores")
      .select("id,user_id").eq("id", prospect.linked_store_id).maybeSingle();
    if (linkedStoreError || !linkedStore) return json(404, { error: "Linked store not found" });
    if (linkedStore.user_id) return json(409, { error: "Linked store already has an owner; ownership cannot be transferred by invitation" });
  }

  const accountUserType = isRepairShop ? "repair_shop" : "seller";
  const redirectTo = "https://www.mobilemorocco.com/auth/callback?next=%2Fdashboard";
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { role: "merchant", user_type: accountUserType, full_name: prospect.business_name, shop_name: prospect.business_name },
  });
  if (inviteError || !invited.user) {
    await admin.from("merchant_prospects").update({ owner_email: email, account_status: "failed" }).eq("id", prospectId);
    return json(409, { error: "Invitation could not be sent. The email may already have an account.", detail: inviteError?.message });
  }

  const userId = invited.user.id;
  const slugBase = prospect.business_name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 42) || "merchant";
  let storeId: string | null = null;
  let repairShopId: string | null = null;

  if (isRepairShop) {
    const cityId = prospect.city
      ? (await admin.from("cities").select("id").ilike("name_fr", prospect.city).limit(1).maybeSingle()).data?.id ?? null
      : null;
    if (prospect.linked_repair_shop_id) {
      const { data: claimedShop, error } = await admin.from("repair_shops")
        .update({ user_id: userId, status: "pending", directory_verification_status: "owner_confirmed" })
        .eq("id", prospect.linked_repair_shop_id)
        .is("user_id", null)
        .select("id")
        .maybeSingle();
      if (error || !claimedShop) return json(409, { error: "Repair shop could not be claimed; it may have been assigned to another owner", detail: error?.message, user_id: userId });
      repairShopId = claimedShop.id;
    } else {
      const { data: createdShop, error } = await admin.from("repair_shops").insert({
        user_id: userId,
        name_fr: prospect.business_name,
        name_ar: prospect.business_name,
        slug: `${slugBase}-${crypto.randomUUID().slice(0, 8)}`,
        city_id: cityId,
        status: "pending",
        directory_verification_status: "owner_confirmed",
      }).select("id").single();
      if (error || !createdShop) return json(500, { error: "Account invited but repair-shop profile creation failed", detail: error?.message, user_id: userId });
      repairShopId = createdShop.id;
    }
  } else {
    storeId = prospect.linked_store_id as string | null;
    if (!storeId) {
      const { data: existing } = await admin.from("stores").select("id").eq("user_id", userId).maybeSingle();
      storeId = existing?.id ?? null;
    }
    if (storeId) {
      const storeUpdate = admin.from("stores").update({ user_id: userId, email, name_fr: prospect.business_name, name_ar: prospect.business_name, store_type: "shop" }).eq("id", storeId);
      const { data: claimedStore, error } = prospect.linked_store_id
        ? await storeUpdate.is("user_id", null).select("id").maybeSingle()
        : await storeUpdate.eq("user_id", userId).select("id").maybeSingle();
      if (error || !claimedStore) return json(409, { error: "Store could not be claimed; it may have been assigned to another owner", detail: error?.message, user_id: userId });
    } else {
      const { data: store, error } = await admin.from("stores").insert({
        user_id: userId, name_fr: prospect.business_name, name_ar: prospect.business_name,
        slug: `${slugBase}-${crypto.randomUUID().slice(0, 8)}`, store_type: "shop",
        email, status: "pending",
      }).select("id").single();
      if (error || !store) return json(500, { error: "Account invited but store creation failed", detail: error?.message, user_id: userId });
      storeId = store.id;
    }
  }

  // Import the owner's reviewed catalog into their own store as pending drafts.
  // Nothing is published automatically; the owner can confirm stock, price and photos in the dashboard.
  const { data: catalogRows, error: catalogError } = await admin.from("catalog_import_candidates")
    .select("id,candidate_type,candidate_data,source_url,source_rights_status,source_rights_notes,media_manifest,review_status")
    .eq("prospect_id", prospectId)
    .in("review_status", ["ready_for_preview", "approved"])
    .in("source_rights_status", ["licensed", "permission_granted", "public_domain", "public_source_reference", "original_copy"])
    .limit(100);
  if (catalogError) return json(500, { error: "Store linked, but catalog could not be loaded", detail: catalogError.message, user_id: userId, store_id: storeId });

  let importedItems = 0;
  const catalogImportErrors: string[] = [];
  for (const candidate of catalogRows || []) {
    if (!storeId || candidate.candidate_type !== "item") continue;
    const data = (candidate.candidate_data && typeof candidate.candidate_data === "object" ? candidate.candidate_data : {}) as Record<string, unknown>;
    const title = String(data.title || data.name || "").trim();
    if (title.length < 2) continue;
    const { data: alreadyImported } = await admin.from("items").select("id")
      .eq("store_id", storeId).contains("details", { merchant_candidate_id: candidate.id }).maybeSingle();
    if (alreadyImported) continue;

    const classification = [title, data.model, data.category, data.brand].map(value => String(value || "").toLowerCase()).join(" ");
    const itemType = /iphone|smartphone|mobile phone|galaxy|redmi|xiaomi|oppo|vivo|pixel|honor/.test(classification)
      ? "phone"
      : /pc gamer|gaming pc|laptop|thinkpad|macbook|ordinateur|portable|ryzen|core ultra|dell pro|lenovo/.test(classification)
        ? "computer"
        : /playstation|xbox|console|gaming/.test(classification) ? "gaming" : "equipment";
    const rawCondition = String(data.condition || "").toLowerCase();
    const condition = /refurb|recondition/.test(rawCondition) ? "refurbished"
      : /used|occasion|مستعمل/.test(rawCondition) ? "used" : "new";
    const numericPrice = typeof data.price === "number" ? data.price
      : typeof data.price === "string" && data.price.trim() ? Number(data.price) : null;
    const safePrice = numericPrice !== null && Number.isFinite(numericPrice) && numericPrice >= 0 ? numericPrice : null;
    const slugBase = title.toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "catalog-item";
    const details = {
      merchant_candidate_id: candidate.id,
      source_url: candidate.source_url,
      source_rights_notes: candidate.source_rights_notes,
      specifications: data.specifications || {},
      availability_source_note: data.availability || null,
      owner_confirmation_required: true,
      condition_needs_confirmation: !/new|neuf|جديد|used|occasion|مستعمل|refurb|recondition/.test(rawCondition),
    };
    const row = {
      store_id: storeId,
      item_type: itemType,
      condition,
      title_fr: title,
      title_ar: title,
      slug: `${slugBase}-${candidate.id.slice(0, 8)}`,
      description_fr: typeof data.description_fr === "string" ? data.description_fr : null,
      description_ar: typeof data.description_ar === "string" ? data.description_ar : null,
      price: safePrice,
      price_text: safePrice === null ? (typeof data.price === "string" ? data.price : null) : null,
      currency: String(data.currency || "MAD").slice(0, 16),
      brand: typeof data.brand === "string" ? data.brand : null,
      model: typeof data.model === "string" ? data.model : null,
      city_id: prospect.city ? (await admin.from("cities").select("id").ilike("name_fr", prospect.city).limit(1).maybeSingle()).data?.id ?? null : null,
      status: "pending",
      is_demo: false,
      computer_details: itemType === "computer" ? {
        processor: data.processor || null, ram: data.ram || null, storage: data.storage || null,
        screen: data.screen || null, graphics: data.graphics || null,
      } : {},
      phone_details: itemType === "phone" ? {
        storage: data.storage || null, battery: data.battery || null,
      } : {},
      details,
    };
    const { data: inserted, error: insertError } = await admin.from("items").insert(row).select("id").single();
    if (insertError || !inserted) { catalogImportErrors.push(`${title}: ${insertError?.message || "insert failed"}`); continue; }
    importedItems += 1;

    const permittedImages = Array.isArray(candidate.media_manifest) ? candidate.media_manifest.filter((media: Record<string, unknown>) =>
      typeof media.url === "string" && media.url.startsWith("https://") &&
      ["licensed", "permission_granted", "public_domain"].includes(String(media.rights_status)) &&
      typeof media.rights_evidence === "string" && media.rights_evidence.trim().length >= 8
    ) : [];
    if (permittedImages.length) {
      await admin.from("item_images").insert(permittedImages.slice(0, 8).map((media: Record<string, unknown>, index: number) => ({
        item_id: inserted.id, image_url: media.url, alt_text_fr: typeof media.alt === "string" ? media.alt : title,
        alt_text_ar: typeof media.alt === "string" ? media.alt : title, sort_order: index,
      })));
    }
  }

  const { error: profileError } = await admin.from("profiles").upsert({
    id: userId, email, full_name: prospect.business_name, display_name: prospect.business_name,
    shop_name: prospect.business_name, role: "merchant", user_type: accountUserType, store_id: storeId,
  }, { onConflict: "id" });
  if (profileError) return json(500, { error: "Account invited and store created but profile linking failed", detail: profileError.message, user_id: userId, store_id: storeId });

  const { error: prospectUpdateError } = await admin.from("merchant_prospects").update({
    owner_email: email, linked_store_id: storeId, linked_repair_shop_id: repairShopId, invited_user_id: userId,
    invited_at: new Date().toISOString(), account_status: "invited", outreach_status: "sent",
  }).eq("id", prospectId);
  if (prospectUpdateError) return json(500, { error: "Account created but CRM status update failed", detail: prospectUpdateError.message, user_id: userId, store_id: storeId });

  return json(200, { success: true, invited: true, store_id: storeId, repair_shop_id: repairShopId, user_id: userId, email, account_type: accountUserType, imported_items: importedItems, catalog_import_warnings: catalogImportErrors });
});
