import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_URL") ?? "https://www.mobilemorocco.com",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json(401, { error: "Authentication required" });
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !serviceKey || !anonKey) return json(500, { error: "Server configuration missing" });

  const token = authHeader.slice(7);
  const caller = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: callerData, error: callerError } = await caller.auth.getUser();
  if (callerError || !callerData.user) return json(401, { error: "Invalid session" });

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: actor } = await admin.from("profiles").select("role,is_admin").eq("id", callerData.user.id).maybeSingle();
  if (!(actor?.role === "admin" || actor?.is_admin === true)) return json(403, { error: "Administrator access required" });

  let body: { prospect_id?: string; email?: string };
  try { body = await req.json(); } catch { return json(400, { error: "Invalid JSON" }); }
  const prospectId = typeof body.prospect_id === "string" ? body.prospect_id : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!prospectId || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(400, { error: "A valid owner email and prospect are required" });

  const { data: prospect, error: prospectError } = await admin.from("merchant_prospects")
    .select("id,business_name,business_type,city,consent_status,linked_store_id,invited_user_id,account_status")
    .eq("id", prospectId).maybeSingle();
  if (prospectError || !prospect) return json(404, { error: "Merchant prospect not found" });
  if (prospect.consent_status !== "granted") return json(409, { error: "Merchant must approve the preview before receiving an account invitation" });
  if (prospect.invited_user_id && ["invited", "active"].includes(prospect.account_status)) return json(409, { error: "This merchant already has an account invitation or active account" });

  // A linked store may be claimed only while it is unowned. Never transfer an existing owner's store.
  if (prospect.linked_store_id) {
    const { data: linkedStore, error: linkedStoreError } = await admin.from("stores")
      .select("id,user_id").eq("id", prospect.linked_store_id).maybeSingle();
    if (linkedStoreError || !linkedStore) return json(404, { error: "Linked store not found" });
    if (linkedStore.user_id) return json(409, { error: "Linked store already has an owner; ownership cannot be transferred by invitation" });
  }

  const redirectTo = "https://www.mobilemorocco.com/auth/callback?next=%2Fdashboard";
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { role: "merchant", user_type: "seller", full_name: prospect.business_name, shop_name: prospect.business_name },
  });
  if (inviteError || !invited.user) {
    await admin.from("merchant_prospects").update({ owner_email: email, account_status: "failed" }).eq("id", prospectId);
    return json(409, { error: "Invitation could not be sent. The email may already have an account.", detail: inviteError?.message });
  }

  const userId = invited.user.id;
  const slugBase = prospect.business_name.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 42) || "merchant";
  let storeId = prospect.linked_store_id as string | null;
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

  const { error: profileError } = await admin.from("profiles").upsert({
    id: userId, email, full_name: prospect.business_name, display_name: prospect.business_name,
    shop_name: prospect.business_name, role: "merchant", user_type: "seller", store_id: storeId,
  }, { onConflict: "id" });
  if (profileError) return json(500, { error: "Account invited and store created but profile linking failed", detail: profileError.message, user_id: userId, store_id: storeId });

  const { error: prospectUpdateError } = await admin.from("merchant_prospects").update({
    owner_email: email, linked_store_id: storeId, invited_user_id: userId,
    invited_at: new Date().toISOString(), account_status: "invited", outreach_status: "sent",
  }).eq("id", prospectId);
  if (prospectUpdateError) return json(500, { error: "Account created but CRM status update failed", detail: prospectUpdateError.message, user_id: userId, store_id: storeId });

  return json(200, { success: true, invited: true, store_id: storeId, user_id: userId, email });
});
