import {randomUUID,createHmac,timingSafeEqual} from "node:crypto";
import {normalizeProject} from "../public/src/templates.js";
import {MEDIA_TYPES,MEDIA_LIMITS} from "../public/src/backup.js";
import {db,dbReady,authenticate,query,uuid} from "../server/supabase.mjs";
import {signR2,r2Ready} from "../server/r2.mjs";
const env=process.env;
const fail=(msg,status=400)=>{throw Object.assign(new Error(msg),{status});};
function send(res,status,body){res.statusCode=status;res.setHeader("Content-Type","application/json; charset=utf-8");res.setHeader("Cache-Control","no-store");res.end(JSON.stringify(body));}
async function rawBody(req){
  let raw;
  if(typeof req.body==="string")raw=req.body;else if(Buffer.isBuffer(req.body))raw=req.body.toString("utf8");else if(req.body&&typeof req.body==="object")raw=JSON.stringify(req.body);
  else{let size=0,parts=[];for await(const chunk of req){size+=chunk.length;if(size>250000)fail("Request too large.",413);parts.push(Buffer.from(chunk));}raw=Buffer.concat(parts).toString("utf8");}
  if(Buffer.byteLength(raw)>250000)fail("Request too large.",413);return raw;
}
async function payload(req){const raw=await rawBody(req);let p;try{p=raw?JSON.parse(raw):{};}catch{fail("Invalid JSON.");}if(!p||typeof p!=="object"||Array.isArray(p))fail("Expected a JSON object.");return p;}
function requirePost(req){if(req.method!=="POST")fail("POST required.",405);}
const supported=MEDIA_TYPES,limits=MEDIA_LIMITS;
const budgets={"assist":[10,60],"sign-upload":[30,600],"checkout":[5,60],"billing-portal":[10,60],"queue-render":[10,600]};
async function budget(key,limit,seconds){
  const accepted=await db("rpc/consume_api_budget",{method:"POST",body:{p_key:key,p_limit:limit,p_window_seconds:seconds}});
  if(accepted!==true)fail("Too many requests. Please try again shortly.",429);
}
const uidKey=(key,user)=>typeof key==="string"&&key.startsWith("users/"+user+"/")&&/^users\/[a-f0-9-]{36}\/(uploads|renders)\/[a-z0-9_.-]+$/i.test(key);
const stripeReady=()=>!!(env.STRIPE_SECRET_KEY&&env.STRIPE_PRICE_ID&&env.APP_URL);
const renderReady=()=>dbReady()&&r2Ready()&&env.ENABLE_CLOUD_RENDER==="true";
const safeProject=(p,user)=>{
 const normalized=normalizeProject(p);if(!uuid(normalized.id))fail("Invalid project ID.");
 for(const [kind,meta] of Object.entries(normalized.media))if(!uidKey(meta.key,user)||!supported[kind]?.includes(meta.type))fail("Invalid uploaded media.");
 return normalized;
};
async function verifyAssets(project){
 for(const [kind,meta] of Object.entries(project.media)){
   if(!r2Ready())fail("R2 is not configured.",503);
   const r=await fetch(signR2("HEAD",meta.key,{expires:60}),{signal:AbortSignal.timeout(15000)});
   const size=Number(r.headers.get("content-length")),type=(r.headers.get("content-type")||"").split(";")[0];
   if(!r.ok||!Number.isFinite(size)||size<=0||size>limits[kind]||type!==meta.type)fail("Uploaded file is unavailable or exceeds its allowed size.");
 }
}
async function owned(id,owner){if(!uuid(id))fail("Invalid project ID.");const rows=await db("projects?id=eq."+query(id)+"&owner_id=eq."+query(owner)+"&select=*");if(!rows?.length)fail("Project not found.",404);return rows[0];}
function publicURLs(p){const out={};for(const k of ["photo","logo"])if(p.media?.[k]?.key&&r2Ready())out[k]=signR2("GET",p.media[k].key,{expires:900});return out;}
async function stripeWebhook(req,res){
 requirePost(req);if(!env.STRIPE_WEBHOOK_SECRET)fail("Stripe webhook is not configured.",503);
 // Stripe requires original bytes. Do not touch the lazy req.body parser before reading the stream.
 let rawSize=0,rawParts=[];for await(const chunk of req){const b=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);rawSize+=b.length;if(rawSize>250000)fail("Request too large.",413);rawParts.push(b);}
 let body=Buffer.concat(rawParts).toString("utf8");if(!body){if(typeof req.body==="string"||Buffer.isBuffer(req.body))body=String(req.body);else fail("Raw request body is required.",400);}
 const sig=String(req.headers["stripe-signature"]||"").split(","),t=sig.find(x=>x.startsWith("t="))?.slice(2),vs=sig.filter(x=>x.startsWith("v1=")).map(x=>x.slice(3));
 if(!t||!/^\d+$/.test(t)||Math.abs(Date.now()/1000-Number(t))>300)fail("Invalid webhook signature.");
 const expected=createHmac("sha256",env.STRIPE_WEBHOOK_SECRET).update(t+"."+body).digest("hex");
 if(!vs.some(v=>/^[a-f0-9]{64}$/.test(v)&&timingSafeEqual(Buffer.from(v,"hex"),Buffer.from(expected,"hex"))))fail("Invalid webhook signature.");
 let event;try{event=JSON.parse(body);}catch{fail("Invalid webhook JSON.");}const obj=event.data?.object;
 if(event.type==="checkout.session.completed"&&obj?.mode==="subscription"&&uuid(obj.client_reference_id)&&typeof obj.subscription==="string"){
   // Verify subscription price and status directly from Stripe; duplicate webhooks are harmless.
   const r=await fetch("https://api.stripe.com/v1/subscriptions/"+encodeURIComponent(obj.subscription),{headers:{Authorization:"Bearer "+env.STRIPE_SECRET_KEY}});if(!r.ok)fail("Subscription verification failed.",502);const sub=await r.json();
   if(sub.items?.data?.some(it=>it.price?.id===env.STRIPE_PRICE_ID)){
     await db("billing?on_conflict=owner_id",{method:"POST",prefer:"resolution=merge-duplicates,return=minimal",body:{owner_id:obj.client_reference_id,stripe_customer:String(obj.customer),stripe_subscription:sub.id,status:sub.status}});
   }
 }else if(["customer.subscription.updated","customer.subscription.deleted"].includes(event.type)&&obj?.id){
   let status="canceled";
   if(!event.type.endsWith("deleted")){
     const r=await fetch("https://api.stripe.com/v1/subscriptions/"+encodeURIComponent(obj.id),{headers:{Authorization:"Bearer "+env.STRIPE_SECRET_KEY},signal:AbortSignal.timeout(15000)});
     if(!r.ok)fail("Subscription verification failed.",502);
     const sub=await r.json();status=sub.items?.data?.some(it=>it.price?.id===env.STRIPE_PRICE_ID)?sub.status:"inactive";
   }
   await db("billing?stripe_subscription=eq."+query(obj.id),{method:"PATCH",body:{status}});
 }
 send(res,200,{received:true});
}
export default async function handler(req,res){
 try{
  const action=new URL(req.url,"http://localhost").searchParams.get("action")||"config";
  if(action==="config"){send(res,200,{supabaseUrl:dbReady()?env.SUPABASE_URL.replace(/\/$/,""):"",supabaseAnonKey:dbReady()?env.SUPABASE_ANON_KEY:"",r2:r2Ready(),stripe:stripeReady(),render:renderReady(),ai:!!(env.AI_API_KEY&&env.AI_MODEL&&env.AI_BASE_URL)});return;}
  if(action==="webhook"){await stripeWebhook(req,res);return;}
  if(action==="public-flyer"||action==="track"){
    requirePost(req);const p=await payload(req);if(!uuid(p.slug))fail("Invalid event ID.");
    if(action==="track"&&!["view","click"].includes(p.type))fail("Invalid event type.");
    const rows=await db("published_flyers?slug=eq."+query(p.slug)+"&select=project,slug");if(!rows?.length)fail("Event not found.",404);
    await budget("public:"+p.slug+":"+action,600,60);
    if(action==="public-flyer"){const project=normalizeProject(rows[0].project);const urls=publicURLs(project);delete project.media;delete project.id;delete project.name;send(res,200,{project,urls});return;}
    if(!["view","click"].includes(p.type))fail("Invalid event type.");
    await db("rpc/record_flyer_event",{method:"POST",body:{p_slug:p.slug,p_type:p.type}});send(res,200,{ok:true});return;
  }
  const user=await authenticate(req);
  await budget("user:"+user.id,240,60);
  if(Object.hasOwn(budgets,action))await budget("user:"+user.id+":"+action,...budgets[action]);
  if(action==="renders"){
    const jobs=await db("render_jobs?owner_id=eq."+query(user.id)+"&select=id,project_id,status,progress,created_at,finished_at,error,output_key&order=created_at.desc&limit=30");
    send(res,200,{jobs:(jobs||[]).map(({output_key,...j})=>({...j,url:j.status==="complete"&&r2Ready()&&uidKey(output_key,user.id)?signR2("GET",output_key):undefined}))});return;
  }
  if(action==="projects"){
    const projects=await db("projects?owner_id=eq."+query(user.id)+"&select=id,project,updated_at&order=updated_at.desc&limit=100");send(res,200,{projects});return;
  }
  requirePost(req);const p=await payload(req);
  if(action==="save-project"){
    const project=safeProject(p.project,user.id);await verifyAssets(project);
    const found=await db("projects?id=eq."+query(project.id)+"&select=owner_id");
    if(found?.length&&found[0].owner_id!==user.id)fail("Project not found.",404);
    // Keep the owner invariant even if a concurrent insert races with the lookup.
    if(found?.length)await db("projects?id=eq."+query(project.id)+"&owner_id=eq."+query(user.id),{method:"PATCH",body:{project,updated_at:new Date().toISOString()}});
    else await db("projects",{method:"POST",body:{id:project.id,owner_id:user.id,project}});
    send(res,200,{id:project.id});return;
  }
  if(action==="sign-upload"){
    if(!r2Ready())fail("R2 storage is not configured.",503);
    if(!Object.hasOwn(supported,p.kind)||!supported[p.kind].includes(p.type)||!Number.isInteger(p.size)||p.size<=0||p.size>limits[p.kind])fail("Invalid file type or size.");
    const ext={"image/png":"png","image/jpeg":"jpg","image/webp":"webp","audio/mpeg":"mp3","audio/mp3":"mp3","audio/wav":"wav","audio/x-wav":"wav","audio/mp4":"m4a","audio/x-m4a":"m4a","audio/aac":"aac","audio/ogg":"ogg","audio/webm":"webm","audio/flac":"flac"}[p.type];
    const key="users/"+user.id+"/uploads/"+randomUUID()+"."+ext;
    send(res,200,{key,url:signR2("PUT",key,{expires:600,contentType:p.type})});return;
  }
  if(action==="sign-download"){
    if(!Array.isArray(p.keys)||p.keys.length>5||!p.keys.every(k=>uidKey(k,user.id)))fail("Invalid media keys.");
    send(res,200,{urls:Object.fromEntries(p.keys.map(k=>[k,signR2("GET",k)]))});return;
  }
  if(action==="publish"){
    const row=await owned(p.projectId,user.id),project=safeProject(row.project,user.id);
    // Public flyers are intentionally silent, including when a project contains a licensed audio file.
    delete project.media.audio;
    const existing=await db("published_flyers?project_id=eq."+query(row.id)+"&owner_id=eq."+query(user.id)+"&select=slug");
    const slug=existing?.[0]?.slug||randomUUID();
    await db("published_flyers?on_conflict=project_id",{method:"POST",prefer:"resolution=merge-duplicates,return=minimal",body:{slug,project_id:row.id,owner_id:user.id,project,updated_at:new Date().toISOString()}});
    send(res,200,{slug});return;
  }
  if(action==="analytics"||action==="unpublish"){
    await owned(p.projectId,user.id);
    const filter="project_id=eq."+query(p.projectId)+"&owner_id=eq."+query(user.id);
    if(action==="unpublish"){await db("published_flyers?"+filter,{method:"DELETE",prefer:"return=minimal"});send(res,200,{ok:true});return;}
    const rows=await db("published_flyers?"+filter+"&select=views,clicks");
    if(!rows?.length)fail("Publish the flyer first.",404);send(res,200,rows[0]);return;
  }
  if(action==="queue-render"){
    if(!renderReady())fail("Cloud rendering is not enabled.",503);
    const row=await owned(p.projectId,user.id),project=safeProject(row.project,user.id);
    const quality=[1,.666667,.5].includes(p.quality)?p.quality:1;
    // Transactional credit reservation and per-user active-job cap.
    const result=await db("rpc/enqueue_render",{method:"POST",body:{p_owner:user.id,p_project:row.id,p_snapshot:project,p_quality:quality,p_paid_required:env.REQUIRE_PAID_RENDER!=="false"}});
    if(!result?.id)fail("No render credits available or a job is already active.",429);
    send(res,202,{id:result.id});return;
  }
  if(action==="render-status"){
    if(!uuid(p.id))fail("Invalid job ID.");
    const jobs=await db("render_jobs?id=eq."+query(p.id)+"&owner_id=eq."+query(user.id)+"&select=id,status,progress,error,output_key");
    if(!jobs?.length)fail("Render not found.",404);const j=jobs[0];const url=j.status==="complete"&&r2Ready()&&uidKey(j.output_key,user.id)?signR2("GET",j.output_key):undefined;send(res,200,{id:j.id,status:j.status,progress:j.progress,error:j.error,url});return;
  }
  if(action==="checkout"){
    if(!stripeReady())fail("Stripe is not configured.",503);
    const billing=await db("billing?owner_id=eq."+query(user.id)+"&select=stripe_customer,status");if(["active","trialing"].includes(billing?.[0]?.status))fail("You already have an active subscription.",409);
    const base=env.APP_URL.replace(/\/$/,""),form=new URLSearchParams({mode:"subscription","line_items[0][price]":env.STRIPE_PRICE_ID,"line_items[0][quantity]":"1",client_reference_id:user.id,success_url:base+"/?checkout=success",cancel_url:base+"/?checkout=cancel"});
    if(billing?.[0]?.stripe_customer)form.set("customer",billing[0].stripe_customer);else form.set("customer_email",user.email||"");
    const r=await fetch("https://api.stripe.com/v1/checkout/sessions",{method:"POST",headers:{Authorization:"Bearer "+env.STRIPE_SECRET_KEY,"Content-Type":"application/x-www-form-urlencoded"},body:form});const j=await r.json();if(!r.ok||!j.url)fail("Checkout could not start.",502);send(res,200,{url:j.url});return;
  }
  if(action==="billing-portal"){
    if(!stripeReady())fail("Stripe is not configured.",503);
    const rows=await db("billing?owner_id=eq."+query(user.id)+"&select=stripe_customer");if(!rows?.[0]?.stripe_customer)fail("No subscription customer found.",404);
    const form=new URLSearchParams({customer:rows[0].stripe_customer,return_url:env.APP_URL});
    const r=await fetch("https://api.stripe.com/v1/billing_portal/sessions",{method:"POST",headers:{Authorization:"Bearer "+env.STRIPE_SECRET_KEY,"Content-Type":"application/x-www-form-urlencoded"},body:form});
    const j=await r.json();if(!r.ok||!j.url)fail("Enable the Stripe customer portal in your dashboard.",502);send(res,200,{url:j.url});return;
  }
  if(action==="assist"){
    if(!env.AI_API_KEY||!env.AI_MODEL||!env.AI_BASE_URL)fail("AI provider not configured.",503);
    const r=await fetch(env.AI_BASE_URL.replace(/\/$/,"")+"/chat/completions",{method:"POST",headers:{Authorization:"Bearer "+env.AI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({model:env.AI_MODEL,messages:[{role:"system",content:"Return only JSON with eyebrow (max 70 characters), description (max 160), cta (max 35). Write event promotional copy without inventing facts or claims."},{role:"user",content:JSON.stringify({title:String(p.title||"").slice(0,80),description:String(p.description||"").slice(0,160),venue:String(p.venue||"").slice(0,100),category:String(p.category||"").slice(0,40)})}],max_tokens:250})});
    if(!r.ok)fail("AI provider request failed.",502);const j=await r.json();let result;try{result=JSON.parse(j.choices[0].message.content.replace(/^\s*```(?:json)?|\s*```\s*$/g,""));}catch{fail("AI response was not valid JSON.",502);}
    const clean=normalizeProject(result);send(res,200,{eyebrow:clean.eyebrow,description:clean.description,cta:clean.cta});return;
  }
  fail("Unknown action.",404);
 }catch(e){if(!res.headersSent)send(res,e.status||500,{error:e.status?e.message:"Unexpected server error."});if(!e.status)console.error(e);}
}
