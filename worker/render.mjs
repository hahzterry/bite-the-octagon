import {createReadStream,statSync} from "node:fs";
import {mkdtemp,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {db,query,uuid} from "../server/supabase.mjs";
import {signR2,r2Ready} from "../server/r2.mjs";
import {createAppServer} from "../scripts/serve.mjs";
import {normalizeProject} from "../public/src/templates.js";
import {chromium} from "playwright";
const env=process.env,sleep=ms=>new Promise(r=>setTimeout(r,ms)),fps=30;
let stopping=false;process.on("SIGTERM",()=>stopping=true);process.on("SIGINT",()=>stopping=true);
class LostLease extends Error{}
async function patch(job,body){
 if(!uuid(job.claim_token))throw new LostLease("No render claim token. Apply the v1.1 database migration.");
 const rows=await db("render_jobs?id=eq."+query(job.id)+"&claim_token=eq."+query(job.claim_token)+"&status=eq.rendering&select=id",{method:"PATCH",body,prefer:"return=representation"});
 if(!Array.isArray(rows)||rows.length!==1)throw new LostLease("Render lease was reclaimed.");
}
async function readMedia(meta,user,maxBytes){
 if(!meta?.key?.startsWith("users/"+user+"/uploads/"))throw new Error("Invalid media ownership.");
 const r=await fetch(signR2("GET",meta.key),{signal:AbortSignal.timeout(120000)});if(!r.ok)throw new Error("Unable to retrieve media.");
 const len=Number(r.headers.get("content-length"));if(len>maxBytes)throw new Error("Media exceeds limit.");
 const chunks=[];let total=0;for await(const b of r.body){total+=b.length;if(total>maxBytes)throw new Error("Media exceeds limit.");chunks.push(b);}return Buffer.concat(chunks);
}
async function render(job){
 const dir=await mkdtemp(join(tmpdir(),"lumee-render-"));let browser,ff,leaseLost=false,heartbeatBusy=false;
 const heartbeat=async()=>{
  if(heartbeatBusy||leaseLost)return;heartbeatBusy=true;
  try{await patch(job,{heartbeat_at:new Date().toISOString()});}catch(e){if(e instanceof LostLease)leaseLost=true;else console.error("Render heartbeat failed",job.id,e);}
  finally{heartbeatBusy=false;}
 };
 const timer=setInterval(heartbeat,15000);
 const assertLease=()=>{if(leaseLost)throw new LostLease("Render lease was reclaimed.");};
 try{
  if(!uuid(job.claim_token))throw new LostLease("Invalid worker lease; apply migration 002.");
  const p=normalizeProject(job.snapshot),media={};for(const [k,m] of Object.entries(p.media)){if(k==="audio")continue;const b=await readMedia(m,job.owner_id,(k==="logo"?5:15)*1024*1024);media[k]="data:"+m.type+";base64,"+b.toString("base64");}
  let audio=null;if(p.media.audio){const b=await readMedia(p.media.audio,job.owner_id,25*1024*1024);audio=join(dir,"audio");await writeFile(audio,b);}
  browser=await chromium.launch({headless:true,executablePath:env.CHROMIUM_PATH||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
  assertLease();const page=await browser.newPage({viewport:{width:1920,height:1920}});await page.goto("http://127.0.0.1:4174/render.html",{waitUntil:"load"});await page.waitForFunction(()=>typeof window.prepareRender==="function");
  const info=await page.evaluate(({p,quality,media})=>window.prepareRender(p,quality,media),{p,quality:job.quality,media});
  const output=join(dir,"flyer.mp4"),args=["-y","-hide_banner","-loglevel","error","-f","image2pipe","-vcodec","png","-framerate",String(fps),"-i","pipe:0"];
  if(audio)args.push("-stream_loop","-1","-i",audio,"-map","0:v:0","-map","1:a:0","-af","volume="+p.volume,"-c:a","aac","-b:a","160k");else args.push("-an");
  args.push("-t",String(p.duration),"-c:v","libx264","-preset","veryfast","-crf","20","-pix_fmt","yuv420p","-threads","2","-movflags","+faststart",output);
  ff=spawn("ffmpeg",args,{stdio:["pipe","ignore","pipe"]});let stderr="";ff.stderr.on("data",b=>stderr=(stderr+b.toString()).slice(-2000));ff.stdin.on("error",()=>{});const exit=once(ff,"close");exit.catch(()=>{});
  const count=info.duration*fps;
  for(let i=0;i<count;i++){
    assertLease();if(ff.exitCode!==null)throw new Error("Encoder exited before all frames.");
    const png=await page.evaluate(t=>window.renderFrame(t),i/fps);
    if(!ff.stdin.write(Buffer.from(png,"base64")))await Promise.race([once(ff.stdin,"drain"),exit.then(()=>{throw new Error("Encoder closed while writing frames.");})]);
    if(i%60===0)await patch(job,{progress:Math.min(96,Math.round(1+95*i/count)),heartbeat_at:new Date().toISOString()});
  }
  ff.stdin.end();const [code]=await exit;if(code!==0)throw new Error("FFmpeg failed: "+stderr);
  assertLease();const key="users/"+job.owner_id+"/renders/"+job.id+"-"+job.claim_token+".mp4",size=statSync(output).size;
  const r=await fetch(signR2("PUT",key,{expires:1200,contentType:"video/mp4"}),{method:"PUT",headers:{"Content-Type":"video/mp4","Content-Length":String(size)},body:createReadStream(output),duplex:"half",signal:AbortSignal.timeout(240000)});
  if(!r.ok)throw new Error("Unable to upload final video.");
  assertLease();await patch(job,{status:"complete",progress:100,output_key:key,finished_at:new Date().toISOString()});
 }catch(e){console.error("Render job failed",job.id,e);if(!(e instanceof LostLease))await patch(job,{status:"failed",error:"Render failed. Check media and worker configuration.",finished_at:new Date().toISOString()}).catch(console.error);}
 finally{clearInterval(timer);if(ff&&ff.exitCode===null)ff.kill("SIGKILL");await browser?.close().catch(console.error);await rm(dir,{recursive:true,force:true});}
}
if(!r2Ready()||!env.SUPABASE_SERVICE_ROLE_KEY||!env.SUPABASE_URL)throw new Error("Configure R2 and Supabase on the worker.");
const server=createAppServer({directory:"public",apiEnabled:false}).listen(4174,"127.0.0.1");
console.log("Cut Lumee render worker active");
while(!stopping){try{const jobs=await db("rpc/claim_render_job",{method:"POST",body:{}});if(jobs?.length)await render(jobs[0]);else await sleep(3000);}catch(e){console.error("Queue poll failed",e);await sleep(5000);}}
server.close();
