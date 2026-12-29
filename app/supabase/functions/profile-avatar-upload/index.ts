import "jsr:@supabase/functions-js/edge-runtime.d.ts";

Deno.serve((req: Request) => {
  const origin = req.headers.get("Origin") || "https://www.mobilemorocco.com";
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json"
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers });
  }

  return new Response(JSON.stringify({
    error: "This upload endpoint is retired. Submit profile images through media-review for administrator approval."
  }), { status: 410, headers });
});
