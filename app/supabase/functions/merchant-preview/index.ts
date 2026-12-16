import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store, max-age=0",
  "Pragma": "no-cache",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });

const allowedRights = new Set(["licensed", "permission_granted", "public_domain"]);
const allowedCandidateStatuses = new Set(["ready_for_preview", "approved"]);
const publicFields = [
  "title", "name", "brand", "model", "category", "description", "description_ar",
  "description_fr", "price", "currency", "condition", "city", "storage", "ram",
  "battery", "screen", "processor", "graphics", "specifications", "working_hours",
  "working_days", "services", "warranty", "availability",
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
    if (!allowContact && ["phone", "whatsapp", "website", "address"].includes(key)) continue;
    const value = source[key];
    if (value === null || value === undefined) continue;
    if (typeof value === "string") output[key] = value.slice(0, 2000);
    else if (typeof value === "number" || typeof value === "boolean") output[key] = value;
    else if (Array.isArray(value)) output[key] = value.slice(0, 30);
    else if (typeof value === "object" && key === "specifications") output[key] = value;
  }
  return output;
}

function safeMedia(input: unknown): Array<{ url: string; alt: string }> {
  if (!Array.isArray(input)) return [];
  return input.slice(0, 8).flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const media = entry as Record<string, unknown>;
    if (typeof media.url !== "string" || !allowedRights.has(String(media.rights_status))) return [];
    if (typeof media.rights_evidence !== "string" || media.rights_evidence.trim().length < 8) return [];
    try {
      const parsed = new URL(media.url);
      if (parsed.protocol !== "https:") return [];
      return [{ url: parsed.toString(), alt: typeof media.alt === "string" ? media.alt.slice(0, 160) : "صورة المنتج" }];
    } catch {
      return [];
    }
  });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  try {
    const payload = await request.json();
    const token = typeof payload?.token === "string" ? payload.token.trim() : "";
    const action = typeof payload?.action === "string" ? payload.action : "view";
    if (typeof token !== "string" || token.length > 100 || !["view", "approve", "decline"].includes(action)) {
      return json({ error: "invalid_request" }, 400);
    }
    if (!/^[A-Za-z0-9_-]{40,100}$/.test(token)) return json({ error: "invalid_or_expired_link" }, 404);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) return json({ error: "preview_service_unavailable" }, 503);

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const tokenHash = await sha256Hex(token);
    const { data: prospect, error: prospectError } = await admin
      .from("merchant_prospects")
      .select("id,business_name,business_type,city,consent_status,preview_status,preview_expires_at")
      .eq("preview_token_hash", tokenHash)
      .maybeSingle();

    if (prospectError || !prospect) return json({ error: "invalid_or_expired_link" }, 404);
    if (!prospect.preview_expires_at || new Date(prospect.preview_expires_at).getTime() <= Date.now()) {
      return json({ error: "invalid_or_expired_link" }, 404);
    }
    if (!["shared", "ready"].includes(prospect.preview_status) ||
        ["declined", "withdrawn"].includes(prospect.consent_status)) {
      return json({ error: "preview_unavailable" }, 410);
    }

    if (action === "approve" || action === "decline") {
      if (prospect.consent_status === "granted" || prospect.consent_status === "declined") {
        return json({ error: "consent_already_recorded" }, 409);
      }
      const approved = action === "approve";
      const consentText = approved
        ? "أوافق على استخدام المعلومات والصور المعروضة في هذه المعاينة لإنشاء صفحة/إعلانات لنشاطي على Mobile Morocco، بعد مراجعة الإدارة النهائية. أفهم أن هذه الموافقة لا تنشر المحتوى تلقائياً، ويمكنني طلب سحبها."
        : "رفض صاحب النشاط استخدام المعلومات والصور المعروضة في المعاينة.";
      const { error: consentError } = await admin.from("merchant_prospects").update({
        consent_status: approved ? "granted" : "declined",
        consent_recorded_at: new Date().toISOString(),
        consent_text_version: "2026-12-16-v1",
        consent_text: consentText,
        preview_status: approved ? "shared" : "declined",
        ...(approved ? {} : { preview_token_hash: null, preview_expires_at: null }),
      }).eq("id", prospect.id).eq("consent_status", prospect.consent_status);
      if (consentError) return json({ error: "consent_record_failed" }, 503);
      const { error: candidateConsentError } = await admin.from("catalog_import_candidates")
        .update({ consent_status: approved ? "granted" : "declined" })
        .eq("prospect_id", prospect.id)
        .in("consent_status", ["unknown", "requested"]);
      if (candidateConsentError) return json({ error: "consent_record_failed" }, 503);
      return json({ success: true, consent: approved ? "granted" : "declined", notice: consentText });
    }
    if (action !== "view") return json({ error: "invalid_action" }, 400);

    const { data: candidates, error: candidatesError } = await admin
      .from("catalog_import_candidates")
      .select("id,candidate_type,candidate_data,media_manifest,source_rights_status,source_rights_notes,consent_status,review_status")
      .eq("prospect_id", prospect.id)
      .in("review_status", Array.from(allowedCandidateStatuses))
      .in("source_rights_status", Array.from(allowedRights))
      .not("consent_status", "in", '("declined","withdrawn")')
      .order("created_at", { ascending: false })
      .limit(100);

    if (candidatesError) return json({ error: "preview_unavailable" }, 503);

    return json({
      merchant: {
        name: prospect.business_name,
        type: prospect.business_type,
        city: prospect.city,
      },
      items: (candidates || []).filter((candidate) => typeof candidate.source_rights_notes === "string" && candidate.source_rights_notes.trim().length >= 8).map((candidate) => ({
        id: candidate.id,
        type: candidate.candidate_type,
        data: safeData(candidate.candidate_data, prospect.consent_status === "granted" && candidate.consent_status === "granted"),
        media: safeMedia(candidate.media_manifest),
      })),
      notice: "معاينة خاصة للتاجر فقط. لا تعني الموافقة على النشر العام.",
    });
  } catch {
    return json({ error: "invalid_request" }, 400);
  }
});
