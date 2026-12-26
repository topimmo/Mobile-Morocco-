import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { enforceEdgeRateLimit } from "../_shared/rate-limit.ts";

const allowedOrigins = new Set(["https://www.mobilemorocco.com","https://mobilemorocco.com","http://localhost:5173"]);
function corsHeaders(origin: string | null) {
  const allowed = !!origin && (allowedOrigins.has(origin) || /^https:\/\/mobile-mohamed(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(origin));
  return { allowed, headers: {
    "Access-Control-Allow-Origin": allowed ? origin! : "https://www.mobilemorocco.com",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Expose-Headers": "Retry-After", "Vary": "Origin"
  }};
}
Deno.serve(async (req: Request) => {
  const cors = corsHeaders(req.headers.get("Origin"));
  const json = (status:number, body:Record<string,unknown>, extraHeaders:Record<string,string>={}) => new Response(JSON.stringify(body), {status,headers:{...cors.headers,"Content-Type":"application/json",...extraHeaders}});
  if (req.method === "OPTIONS") return new Response("ok",{status:cors.allowed?200:403,headers:cors.headers});
  if (!cors.allowed) return json(403,{error:"Origin not allowed"});
  if (req.method !== "POST") return json(405,{error:"Method not allowed"});
  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json(401,{error:"Authentication required"});
  const url=Deno.env.get("SUPABASE_URL"), key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!url||!key) return json(500,{error:"Server configuration missing"});
  const admin=createClient(url,key,{
    auth:{persistSession:false,autoRefreshToken:false},
    global:{headers:{"x-mm-client-ip": req.headers.get("cf-connecting-ip") ?? ""}}
  });
  try {
    const rateLimit=await enforceEdgeRateLimit(admin,req,{
      scope:"media_review",
      targetId:"00000000-0000-4000-8000-000000000014",
      maxRequests:20,
      windowSeconds:600,
    });
    if(!rateLimit.allowed) return json(429,{error:"rate_limit_exceeded"},{"Retry-After":String(rateLimit.retryAfterSeconds)});
  } catch {
    return json(503,{error:"rate_limit_unavailable"});
  }
  const {data:{user},error:authError}=await admin.auth.getUser(auth.slice(7));
  if(authError||!user) return json(401,{error:"Invalid session"});
  const {data:profile}=await admin.from("profiles").select("role,is_admin").eq("id",user.id).maybeSingle();
  const isAdmin=profile?.role==="admin"||profile?.is_admin===true;
  let body:Record<string,unknown>={};
  let form:FormData|null=null;
  const contentType=req.headers.get("content-type")||"";
  if(contentType.includes("multipart/form-data")) { try{form=await req.formData();}catch{return json(400,{error:"Invalid form"});} }
  else { try{body=await req.json();}catch{return json(400,{error:"Invalid JSON"});} }
  const action=String(form?.get("action")||body.action||"");
  if(action==="submit"){
    const mediaType=String(form?.get("mediaType")||"") as "avatar"|"store"|"repair_shop";
    const entityId=String(form?.get("entityId")||"")||null;
    const file=form?.get("file");
    if(!["avatar","store","repair_shop"].includes(mediaType)||!(file instanceof File)) return json(400,{error:"Invalid media submission"});
    const mime=file.type, ext:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
    if(!ext[mime]||file.size<=0||file.size>5*1024*1024) return json(415,{error:"Use JPG, PNG or WebP up to 5 MB"});
    if(mediaType==="store"){
      if(!entityId) return json(400,{error:"Store ID required"});
      const {data}=await admin.from("stores").select("id").eq("id",entityId).eq("user_id",user.id).maybeSingle();
      if(!data) return json(403,{error:"Store ownership check failed"});
    }
    if(mediaType==="repair_shop"){
      if(!entityId) return json(400,{error:"Repair shop ID required"});
      const {data}=await admin.from("repair_shops").select("id").eq("id",entityId).eq("user_id",user.id).maybeSingle();
      if(!data) return json(403,{error:"Repair shop ownership check failed"});
    }
    const path=`${user.id}/${mediaType}/${entityId||"profile"}/${crypto.randomUUID()}.${ext[mime]}`;
    const {error:uploadError}=await admin.storage.from("pending-profile-media").upload(path,new Uint8Array(await file.arrayBuffer()),{contentType:mime,upsert:false});
    if(uploadError) return json(502,{error:"Private upload failed",detail:uploadError.message});
    const {data:submission,error:insertError}=await admin.from("media_review_submissions").insert({user_id:user.id,media_type:mediaType,entity_id:entityId,storage_path:path,mime_type:mime,status:"pending"}).select("id,status,created_at").single();
    if(insertError){await admin.storage.from("pending-profile-media").remove([path]);return json(500,{error:"Could not register review",detail:insertError.message});}
    return json(200,{success:true,submission});
  }
  if(action==="preview"||action==="review"){
    if(!isAdmin) return json(403,{error:"Administrator access required"});
    const id=String(body.id||"");
    if(!id) return json(400,{error:"Submission ID required"});
    const {data:submission,error:lookupError}=await admin.from("media_review_submissions").select("*").eq("id",id).maybeSingle();
    if(lookupError||!submission) return json(404,{error:"Submission not found"});
    if(action==="preview"){
      const {data,error}=await admin.storage.from("pending-profile-media").createSignedUrl(submission.storage_path,300);
      if(error||!data?.signedUrl) return json(502,{error:"Could not create preview URL"});
      return json(200,{success:true,url:data.signedUrl});
    }
    const status=String(body.status||"");
    if(!["approved","rejected"].includes(status)) return json(400,{error:"Invalid review decision"});
    if(submission.status!=="pending") return json(409,{error:"Submission already reviewed"});
    if(status==="rejected"){
      const {error}=await admin.from("media_review_submissions").update({status:"rejected",rejection_reason:String(body.reason||""),reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",id).eq("status","pending");
      if(error) return json(500,{error:"Could not reject submission"});
      return json(200,{success:true,status:"rejected"});
    }
    const targetBucket=submission.media_type==="store"?"store-images":"item-images";
    const extension=submission.mime_type==="image/png"?"png":submission.mime_type==="image/webp"?"webp":"jpg";
    const targetPath=`${submission.user_id}/approved-${submission.media_type}/${submission.entity_id||"profile"}/${crypto.randomUUID()}.${extension}`;
    const {data:fileData,error:downloadError}=await admin.storage.from("pending-profile-media").download(submission.storage_path);
    if(downloadError||!fileData) return json(502,{error:"Could not read pending image"});
    const {error:publishError}=await admin.storage.from(targetBucket).upload(targetPath,new Uint8Array(await fileData.arrayBuffer()),{contentType:submission.mime_type,cacheControl:"31536000",upsert:false});
    if(publishError) return json(502,{error:"Could not publish approved image",detail:publishError.message});
    const {data:publicData}=admin.storage.from(targetBucket).getPublicUrl(targetPath);
    const publicUrl=publicData.publicUrl;
    let dbError:unknown=null;
    if(submission.media_type==="avatar"){
      const {error}=await admin.from("profiles").update({avatar_url:publicUrl,updated_at:new Date().toISOString()}).eq("id",submission.user_id);
      dbError=error;
      if(!error){
        const {data:stores}=await admin.from("stores").select("id").eq("user_id",submission.user_id).order("created_at",{ascending:false}).limit(1);
        const storeId=stores?.[0]?.id;
        if(storeId){
          const {data:existing}=await admin.from("store_images").select("id").eq("store_id",storeId).eq("alt_text_ar","صورة الملف الشخصي").maybeSingle();
          if(existing?.id){const {error:e}=await admin.from("store_images").update({image_url:publicUrl,alt_text_fr:"Photo de profil du vendeur",sort_order:-1,is_cover:false}).eq("id",existing.id);dbError=e;}
          else {const {error:e}=await admin.from("store_images").insert({store_id:storeId,image_url:publicUrl,alt_text_ar:"صورة الملف الشخصي",alt_text_fr:"Photo de profil du vendeur",sort_order:-1,is_cover:false});dbError=e;}
        }
      }
    } else if(submission.media_type==="store"){
      const {error}=await admin.from("store_images").insert({store_id:submission.entity_id,image_url:publicUrl,alt_text_ar:"صورة متجر قيد المراجعة",alt_text_fr:"Photo de boutique approuvée",is_cover:false,sort_order:0});
      dbError=error;
    } else {
      const {error}=await admin.from("shop_images").insert({shop_id:submission.entity_id,image_url:publicUrl,alt_text_ar:"صورة محل إصلاح معتمدة",alt_text_fr:"Photo d'atelier approuvée",is_cover:false,sort_order:0});
      dbError=error;
    }
    if(dbError){await admin.storage.from(targetBucket).remove([targetPath]);return json(500,{error:"Image publication record failed"});}
    const {error:reviewError}=await admin.from("media_review_submissions").update({status:"approved",published_url:publicUrl,reviewed_by:user.id,reviewed_at:new Date().toISOString()}).eq("id",id).eq("status","pending");
    if(reviewError){return json(500,{error:"Image was published but review status update failed"});}
    await admin.storage.from("pending-profile-media").remove([submission.storage_path]);
    return json(200,{success:true,status:"approved",url:publicUrl});
  }
  return json(400,{error:"Unknown action"});
});