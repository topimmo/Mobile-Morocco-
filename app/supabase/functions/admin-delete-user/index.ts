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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const json = (status: number, body: Record<string, unknown>, extraHeaders: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json", ...extraHeaders } });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json(401, { error: "Authentication required" });

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json(500, { error: "Server configuration missing" });

  const adminClient = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "cf-connecting-ip": req.headers.get("cf-connecting-ip") ?? "" } },
  });
  try {
    const rateLimit = await enforceEdgeRateLimit(adminClient, req, {
      scope: "admin_delete_user",
      targetId: "00000000-0000-4000-8000-000000000015",
      maxRequests: 5,
      windowSeconds: 3600,
    });
    if (!rateLimit.allowed) {
      return json(429, { error: "rate_limit_exceeded" }, { "Retry-After": String(rateLimit.retryAfterSeconds) });
    }
  } catch {
    return json(503, { error: "rate_limit_unavailable" });
  }
  const token = authHeader.slice("Bearer ".length);
  const { data: authData, error: authError } = await adminClient.auth.getUser(token);
  if (authError || !authData.user) return json(401, { error: "Invalid session" });

  const { data: actor, error: actorError } = await adminClient
    .from("profiles").select("role,is_admin").eq("id", authData.user.id).maybeSingle();
  if (actorError || !(actor?.role === "admin" || actor?.is_admin === true)) {
    return json(403, { error: "Administrator access required" });
  }

  let body: { userId?: string };
  try { body = await req.json(); } catch { return json(400, { error: "Invalid JSON body" }); }
  const userId = body.userId;
  if (!userId || typeof userId !== "string" || userId === authData.user.id) {
    return json(400, { error: "A different target account is required" });
  }

  const { data: targetData, error: targetError } = await adminClient.auth.admin.getUserById(userId);
  if (targetError || !targetData.user) return json(404, { error: "Account not found" });
  if ((targetData.user.email ?? "").toLowerCase() === "boukharsmohamed.3d@gmail.com") {
    return json(403, { error: "The protected owner account cannot be deleted" });
  }

  // Query storage metadata through a narrowly scoped private-to-service-role RPC.
  const { data: objects, error: objectsError } = await adminClient.rpc("admin_list_user_storage_objects", { p_user_id: userId });
  if (objectsError) return json(500, { error: "Could not enumerate account files", detail: objectsError.message });

  const grouped = new Map<string, string[]>();
  for (const object of objects ?? []) {
    const names = grouped.get(object.bucket_id) ?? [];
    names.push(object.name);
    grouped.set(object.bucket_id, names);
  }
  for (const [bucket, names] of grouped) {
    const { error } = await adminClient.storage.from(bucket).remove(names);
    if (error) return json(500, { error: "Could not remove account files", detail: error.message, bucket });
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId, false);
  if (deleteError) return json(500, { error: "Account deletion failed", detail: deleteError.message });
  return json(200, { success: true, deletedUserId: userId, removedStorageObjects: objects?.length ?? 0 });
});