import {TEMPLATES,CATEGORIES,FORMATS,defaultProject,normalizeProject,findTemplate,applyTemplate,eventDate,eventTimestamp,decodeShare,parseEventCsv} from "./templates.js";
import {drawFlyer,loadFonts} from "./render.js";
import {saveLocal,getLocal,listLocal,deleteLocal,storeAsset,getAsset} from "./storage.js";
import {initCloud,cloudConfig,currentSession,login,signup,logout,request,uploadBlob,signDownloads} from "./cloud.js";
import {exportPNG,exportVideo,download,bestMime,exportSocialPack} from "./export.js";
import {CAMPAIGN_STAGES,campaignStage,previewDimensions,createPreviewGovernor} from "./motion.js";
import {createBackup,readBackup,validateMedia,BACKUP_LIMIT} from "./backup.js";
const $=id=>document.getElementById(id), q=(s)=>document.querySelectorAll(s);
const params=new URLSearchParams(location.search);
const isLive=params.has("flyer")||params.has("event");
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const fmt=t=>String(Math.floor(t/60)).padStart(2,"0")+":"+String(Math.floor(t%60)).padStart(2,"0");
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,64)||"event-flyer";
let project=defaultProject(),assets={},blobs={},energy=[],energyDuration=0,assetUrls={},rights=false,playing=false,time=0,start=0,renderScheduled=false,saveTimer,toastTimer,exportAbort=null,cloudId=null,category="All",activeTab="details",stateVersion=0,previewAudio=null,publicSlug=null;
let mediaSeq=0,uploadEpoch={},lastPreview=0,safeGuide=false,packBusy=false;
const governor=createPreviewGovernor();
try{safeGuide=localStorage.getItem("lumee-safe-guide")==="true";}catch{}
const say=(v)=>{const toast=$("toast");toast.textContent=v;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,3800);};
function error(e){say(e?.message||String(e));}
function dialog(id){$(id).showModal();}
function setPlaying(v){playing=v;$("play").textContent=v?"Ⅱ":"▶";$("play").setAttribute("aria-label",v?"Pause animation":"Play animation");if(v){if(time>=project.duration)time=0;start=performance.now()-time*1000;if(previewAudio){previewAudio.currentTime=time%(previewAudio.duration||1);previewAudio.volume=project.volume;previewAudio.play().catch(()=>{});}schedule();}else previewAudio?.pause();}
function schedule(){if(renderScheduled)return;renderScheduled=true;requestAnimationFrame(loop);}
function energyAt(t){if(!energy.length||!energyDuration)return 0;const i=Math.min(energy.length-1,Math.floor(((t%energyDuration)/energyDuration)*energy.length));return energy[i]||0;}
function updateTimeline(){
  $("sceneTimeline").hidden=project.sequence!=="story";
  const stage=campaignStage(time,project.duration).id;
  for(const b of q("[data-scene]")){const active=b.dataset.scene===stage;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));}
  $("safeGuideOverlay").hidden=!safeGuide||project.format!=="9:16";
}
function loop(ts){
  renderScheduled=false;
  if(playing&&ts-lastPreview<31){schedule();return;}
  if(playing){time=(ts-start)/1000;if(time>=project.duration){time=0;start=ts;if(previewAudio)previewAudio.currentTime=0;}}
  const began=performance.now();
  drawFlyer($("preview"),project,time,assets,energyAt(time));
  lastPreview=ts;
  $("scrub").value=time;$("timeLabel").textContent=fmt(time);updateTimeline();
  if(playing&&governor.record(performance.now()-began))fitPreview();
  if(playing)schedule();
}
function fitPreview(){
  const [w,h]=FORMATS[project.format],box=document.querySelector(".canvas-area"),holder=$("canvasHolder");
  const cw=Math.min(Math.max(100,box.clientWidth-34),Math.max(100,box.clientHeight-34)*w/h,800);
  holder.style.setProperty("--canvas-w",cw+"px");
  const [pw,ph]=previewDimensions(w,h,cw,devicePixelRatio,governor.factor,matchMedia("(max-width:790px)").matches);
  const canvas=$("preview");if(canvas.width!==pw)canvas.width=pw;if(canvas.height!==ph)canvas.height=ph;
  $("resolution").textContent=w+" × "+h+(governor.factor<1?" · adaptive preview":"");updateTimeline();schedule();
}
const fieldIds=["name","title","eyebrow","description","offer","sequence","date","time","timezone","venue","cta","url","showQR","primary","secondary","background","ink","animation","bpm","photoOpacity","imageZoom","imageX","imageY","volume","duration"];
const numeric=["bpm","photoOpacity","imageZoom","imageX","imageY","volume","duration"];
function formSync(){
  for(const id of fieldIds){const e=$(id);if(e.type==="checkbox")e.checked=Boolean(project[id]);else e.value=project[id]??"";}
  for(const b of q("[data-format]"))b.classList.toggle("active",b.dataset.format===project.format);
  $("bpmValue").textContent=project.bpm+" BPM";$("selectedLabel").textContent=findTemplate(project.template).name;$("durationLabel").textContent=fmt(project.duration);$("scrub").max=project.duration;
  for(const k of ["photo","logo","audio"])$(k+"Name").textContent=project.media[k]?.name||("Choose "+(k==="audio"?"audio":"a "+k));$("rights").checked=rights;
  for(const b of q(".template-card"))b.classList.toggle("active",b.dataset.id===project.template);
  fitPreview();schedule();
}
function saveSoon(){
  $("saveState").textContent="Saving…";clearTimeout(saveTimer);
  const snapshot=normalizeProject(project);
  saveTimer=setTimeout(async()=>{try{await saveLocal(snapshot);localStorage.setItem("lumee-last",snapshot.id);$("saveState").textContent="Saved locally";}catch{ $("saveState").textContent="Not saved";say("Local storage unavailable or full. Export a project backup.");}},300);
}
async function saveNow(){clearTimeout(saveTimer);await saveLocal(normalizeProject(project));localStorage.setItem("lumee-last",project.id);}
function changed({fit=false}={}){project=normalizeProject(project);stateVersion++;if(fit)fitPreview();schedule();saveSoon();}
function showTab(tab){activeTab=tab;$("canvasHolder").classList.toggle("drag-media",tab==="media");for(const e of q("[data-tab]"))e.classList.toggle("active",e.dataset.tab===tab);for(const e of q("[data-panel]"))e.hidden=e.dataset.panel!==tab;for(const e of q("[data-mobile]"))e.classList.toggle("active",e.dataset.mobile===tab);$("templatePanel").classList.remove("mobile-active");$("inspector").classList.remove("mobile-hidden");}
function pickTemplate(id){const t=findTemplate(id),prior=findTemplate(project.template),fresh=project.title===prior.title&&project.eyebrow===prior.eyebrow&&project.description===prior.description;
  project=applyTemplate(project,id);if(fresh){project.title=t.title;project.eyebrow=t.eyebrow;project.description=t.description;}formSync();changed();if(matchMedia("(max-width:790px)").matches)showTab("details");}
function buildCategories(){const c=$("categories");c.replaceChildren();for(const n of CATEGORIES){const b=document.createElement("button");b.textContent=n;b.classList.toggle("active",category===n);b.onclick=()=>{category=n;buildCategories();buildTemplates();};c.append(b);}}
function buildTemplates(){const g=$("templateGrid"),s=$("search").value.toLowerCase();g.replaceChildren();const visible=TEMPLATES.filter(t=>(category==="All"||t.category===category)&&(t.name+" "+t.category).toLowerCase().includes(s));$("templateCount").textContent=visible.length;for(const t of visible){const b=document.createElement("button");b.className="template-card";b.dataset.id=t.id;b.classList.toggle("active",t.id===project.template);b.setAttribute("aria-label","Use "+t.name+" template");const canvas=document.createElement("canvas");canvas.width=150;canvas.height=267;const p={...defaultProject(t.id),sequence:"single"};drawFlyer(canvas,p,0);const title=document.createElement("span");title.textContent=t.name;b.append(canvas,title);b.onclick=()=>pickTemplate(t.id);g.append(b);}}
function releaseAsset(kind){const url=assetUrls[kind];if(url)URL.revokeObjectURL(url);delete assetUrls[kind];}
async function clearAssets(){previewAudio?.pause();previewAudio=null;for(const k of Object.keys(assetUrls))releaseAsset(k);assets={};blobs={};energy=[];energyDuration=0;}
function imageFrom(src){return new Promise((resolve,reject)=>{const im=new Image();im.crossOrigin="anonymous";im.onload=()=>resolve(im);im.onerror=()=>reject(new Error("Could not load image."));im.src=src;});}
async function getEnergy(blob){let context;try{context=new AudioContext();const b=await context.decodeAudioData(await blob.arrayBuffer());const arr=b.getChannelData(0),step=Math.max(1,Math.round(b.sampleRate/50)),samples=[];let max=0;for(let i=0;i<arr.length;i+=step){let v=0,n=0;for(let j=i;j<Math.min(i+step,arr.length);j+=4){v+=arr[j]*arr[j];n++;}v=Math.sqrt(v/Math.max(1,n));samples.push(v);max=Math.max(max,v);}return {samples:samples.map(v=>max?Math.min(1,v/max):0),duration:b.duration};}catch{return {samples:[],duration:0};}finally{if(context)await context.close();}}
async function installAsset(kind,blob,meta,seq=mediaSeq,epoch=uploadEpoch[kind]){
  const url=URL.createObjectURL(blob);let im,e,installed=false;
  const active=()=>seq===mediaSeq&&epoch===uploadEpoch[kind];
  try{
    if(kind==="audio")e=await getEnergy(blob);else im=await imageFrom(url);
    if(!active())return false;
    if(kind==="audio"){previewAudio?.pause();energy=e.samples;energyDuration=e.duration;previewAudio=new Audio(url);previewAudio.loop=true;previewAudio.volume=project.volume;}
    else assets[kind]=im;
    releaseAsset(kind);assetUrls[kind]=url;blobs[kind]=blob;project.media[kind]=meta;installed=true;return true;
  }finally{if(!installed)URL.revokeObjectURL(url);}
}
async function upload(kind,file){
  if(!file)return;validateMedia(kind,file);setPlaying(false);
  const seq=mediaSeq,epoch=uploadEpoch[kind]=(uploadEpoch[kind]||0)+1,key=uid(),meta={key,type:file.type,name:file.name};
  await storeAsset(key,file);
  if(!await installAsset(kind,file,meta,seq,epoch))return;
  rights=false;formSync();changed();
}
async function loadProject(p,{remote=false}={}){
  setPlaying(false);clearTimeout(saveTimer);const seq=++mediaSeq;uploadEpoch={};
  await clearAssets();if(seq!==mediaSeq)return;
  project=normalizeProject(p);if(project.id==="local")project.id=uid();cloudId=project.id;publicSlug=null;rights=false;time=0;governor.reset();let signed={},missing=0;
  const snapshot=Object.entries(project.media);
  if(remote&&snapshot.length){try{signed=await signDownloads(snapshot.map(([,m])=>m.key));}catch(e){if(seq===mediaSeq)error(e);}}
  if(seq!==mediaSeq)return;
  for(const [kind,meta] of snapshot){
    try{
      let b=await getAsset(meta.key);
      if(seq!==mediaSeq)return;
      if(!b&&signed[meta.key]){const r=await fetch(signed[meta.key]);if(!r.ok)throw new Error("Cloud media unavailable");b=await r.blob();await storeAsset(meta.key,b);}
      if(seq!==mediaSeq)return;
      if(b&&!uploadEpoch[kind]){validateMedia(kind,b);await installAsset(kind,b,meta,seq,undefined);}
      else{if(project.media[kind]?.key===meta.key&&!uploadEpoch[kind]){delete project.media[kind];missing++;}}
    }catch{if(seq!==mediaSeq)return;if(project.media[kind]?.key===meta.key&&!uploadEpoch[kind]){delete project.media[kind];missing++;}}
  }
  if(seq!==mediaSeq)return;formSync();buildTemplates();saveSoon();if(missing)say(missing+" attachment(s) could not be restored.");
}
async function startNew(){await saveNow().catch(()=>{});await loadProject({...defaultProject(),id:uid()});$("projectsDialog").close();say("New flyer created.");}
async function openProjects(){const list=$("projectList");list.replaceChildren();const entries=(await listLocal()).sort((a,b)=>b.updatedAt-a.updatedAt);for(const p of entries){const row=document.createElement("div");row.className="project-row";const b=document.createElement("button");b.textContent=p.name==="Untitled event"?p.title:p.name;b.onclick=async()=>{await saveNow().catch(()=>{});await loadProject(p);$("projectsDialog").close();};const del=document.createElement("button");del.className="iconbtn";del.textContent="×";del.setAttribute("aria-label","Delete "+p.name);del.onclick=async()=>{if(p.id===project.id){say("Open another flyer before deleting this one.");return;}await deleteLocal(p.id);await openProjects();};row.append(b,del);list.append(row);}if(!$("projectsDialog").open)dialog("projectsDialog");}
function ensureRights(){if(Object.keys(project.media).length&&!rights){showTab("media");throw new Error("Confirm permission to use your uploaded media in the Media tab.");}}
async function cloudSaveProject(){
  ensureRights();const body=normalizeProject(project),seq=mediaSeq,localBlobs={...blobs},owner=currentSession()?.user?.id;
  if(!owner)throw new Error("Sign in first.");
  for(const [k,meta] of Object.entries(body.media)){
    if(!localBlobs[k]){delete body.media[k];continue;}
    if(!meta.key.startsWith("users/"+owner+"/")){
      const oldKey=meta.key,newKey=await uploadBlob(localBlobs[k],k);body.media[k].key=newKey;await storeAsset(newKey,localBlobs[k]);
      if(seq===mediaSeq&&project.media[k]?.key===oldKey)project.media[k].key=newKey;
    }
  }
  await request("save-project",{project:body});
  if(seq===mediaSeq){cloudId=body.id;await saveNow();}return body;
}
async function localExport(kind){
  if(exportAbort||packBusy)return;ensureRights();setPlaying(false);const p=normalizeProject(project),a={...assets},quality=Number($("exportQuality").value);
  if(kind==="png"){const blob=await exportPNG(p,a,quality,time);download(blob,slug(p.title)+".png");say("PNG downloaded.");return;}
  if(!bestMime())throw new Error("This browser cannot record video. Try Chrome, Safari with supported MP4 recording, or cloud MP4.");
  exportAbort=new AbortController();$("exportProgress").hidden=false;$("progressBar").value=0;$("progressText").textContent="Recording… keep this tab visible.";for(const b of q(".export-option"))b.disabled=true;
  try{const blob=await exportVideo(p,a,quality,{signal:exportAbort.signal,audioBlob:blobs.audio,energyAt,onProgress:v=>{$("progressBar").value=v;$("progressText").textContent="Rendering "+Math.round(v)+"% — keep this tab visible.";}});download(blob,slug(p.title)+(blob.type.includes("mp4")?".mp4":".webm"));say("Video downloaded.");}finally{exportAbort=null;$("exportProgress").hidden=true;for(const b of q(".export-option"))b.disabled=false;}
}
async function cloudExport(){if(exportAbort||packBusy)return;const body=await cloudSaveProject();const quality=Number($("exportQuality").value);const result=await request("queue-render",{projectId:body.id,quality});say("Render queued. Keep this tab open for the download.");const id=result.id;$("exportProgress").hidden=false;$("progressText").textContent="Queued";$("progressBar").value=0;exportAbort=new AbortController();for(const b of q(".export-option"))b.disabled=true;
  try{while(!exportAbort.signal.aborted){await new Promise(r=>setTimeout(r,2500));if(exportAbort.signal.aborted)break;const j=await request("render-status",{id});$("progressBar").value=j.progress||0;$("progressText").textContent=j.status+" · "+(j.progress||0)+"%";if(j.status==="complete"){const r=await fetch(j.url);if(!r.ok)throw new Error("Download unavailable");download(await r.blob(),slug(project.title)+".mp4");say("Cloud MP4 downloaded.");return;}if(j.status==="failed")throw new Error(j.error||"Render failed.");}say("Stopped watching. The queued job may continue.");}finally{exportAbort=null;$("exportProgress").hidden=true;for(const b of q(".export-option"))b.disabled=false;}}
function shareURL(){const p=normalizeProject(project);delete p.media;delete p.id;const u=new URL(location.origin+"/");u.searchParams.set("flyer",JSON.stringify(p));return u.href;}
async function copy(v){if(!v)throw new Error("Create a link first.");await navigator.clipboard.writeText(v);say("Link copied.");}
async function nativeShare(u){if(!u)throw new Error("Create a link first.");if(navigator.share)await navigator.share({title:project.title,url:u});else await copy(u);}
function accountView(){const c=cloudConfig(),s=currentSession();$("accountOffline").hidden=!!c.supabaseUrl;$("authForm").hidden=!c.supabaseUrl||!!s;$("accountOnline").hidden=!s;$("accountEmail").textContent=s?.user?.email||"";$("upgrade").disabled=!c.stripe;$("billingPortal").disabled=!c.stripe;}
async function showCloudProjects(){const {projects}=await request("projects");$("accountDialog").close();const list=$("projectList");list.replaceChildren();for(const item of projects){const row=document.createElement("div");row.className="project-row";const b=document.createElement("button");b.textContent=(item.project?.name==="Untitled event"?item.project.title:item.project?.name)||"Cloud flyer";b.onclick=async()=>{await loadProject(item.project,{remote:true});$("projectsDialog").close();};row.append(b);list.append(row);}if(!projects.length)list.textContent="No cloud flyers yet.";dialog("projectsDialog");}
async function renderHistory(){
  const {jobs}=await request("renders");const list=$("renderHistoryList");list.replaceChildren();
  if(!jobs.length)list.textContent="No cloud renders yet.";
  for(const job of jobs){
    const row=document.createElement("div");row.className="render-history-row";
    const info=document.createElement("div"),title=document.createElement("strong"),detail=document.createElement("small");
    title.textContent=job.status==="complete"?"Completed MP4":job.status[0].toUpperCase()+job.status.slice(1)+" · "+job.progress+"%";
    detail.textContent=new Date(job.created_at).toLocaleString("en-US")+(job.error?" · "+job.error:"");
    info.append(title,detail);row.append(info);
    if(job.url){const a=document.createElement("a");a.className="btn secondary";a.href=job.url;a.target="_blank";a.rel="noopener";a.textContent="Open MP4";row.append(a);}
    list.append(row);
  }
  if($("accountDialog").open)$("accountDialog").close();
  if(!$("renderHistoryDialog").open)dialog("renderHistoryDialog");
}
function bind(id,kind,handler){$(id).addEventListener(kind,e=>{try{Promise.resolve(handler(e)).catch(error);}catch(err){error(err);}});}
function wire(){
  for(const id of fieldIds){bind(id,$(id).type==="checkbox"||id==="duration"?"change":"input",e=>{
    if(id==="url"){project.url=e.target.value;stateVersion++;schedule();saveSoon();return;}
    project[id]=e.target.type==="checkbox"?e.target.checked:numeric.includes(id)?+e.target.value:e.target.value;if(id==="bpm")$("bpmValue").textContent=project.bpm+" BPM";if(id==="volume"&&previewAudio)previewAudio.volume=project.volume;if(id==="duration"){$("scrub").max=project.duration;$("durationLabel").textContent=fmt(project.duration);if(time>project.duration)time=0;}changed();
  });}
  for(const b of q("[data-format]"))b.onclick=()=>{project.format=b.dataset.format;governor.reset();for(const el of q("[data-format]"))el.classList.toggle("active",el===b);changed({fit:true});};
  for(const b of q("[data-tab]"))b.onclick=()=>showTab(b.dataset.tab);
  for(const b of q("[data-mobile]"))b.onclick=()=>{if(b.dataset.mobile==="templates"){$("templatePanel").classList.add("mobile-active");$("inspector").classList.add("mobile-hidden");for(const x of q("[data-mobile]"))x.classList.toggle("active",x===b);}else showTab(b.dataset.mobile);};
  bind("search","input",buildTemplates);bind("play","click",()=>setPlaying(!playing));bind("scrub","input",e=>{time=+e.target.value;start=performance.now()-time*1000;if(previewAudio)previewAudio.currentTime=time%(previewAudio.duration||1);schedule();});bind("fullscreen","click",()=>{$("canvasHolder").requestFullscreen?.();});
  $("safeGuide").checked=safeGuide;
  bind("safeGuide","change",e=>{safeGuide=e.target.checked;try{localStorage.setItem("lumee-safe-guide",String(safeGuide));}catch{}updateTimeline();});
  for(const b of q("[data-scene]"))b.onclick=()=>{const stage=CAMPAIGN_STAGES.find(s=>s.id===b.dataset.scene);if(!stage)return;time=stage.start*project.duration;start=performance.now()-time*1000;if(previewAudio)previewAudio.currentTime=time%(previewAudio.duration||1);schedule();};
  bind("saveBrand","click",()=>{localStorage.setItem("lumee-brand-palette",JSON.stringify(Object.fromEntries(["primary","secondary","background","ink"].map(k=>[k,project[k]]))));say("Brand palette saved on this device.");});
  bind("applyBrand","click",()=>{const palette=JSON.parse(localStorage.getItem("lumee-brand-palette")||"null");if(!palette)throw new Error("Save a brand palette first.");project=normalizeProject({...project,...Object.fromEntries(["primary","secondary","background","ink"].map(k=>[k,palette[k]]))});formSync();changed();say("Brand palette applied.");});
  bind("rights","change",e=>rights=e.target.checked);for(const k of ["photo","logo","audio"]){bind(k+"Input","change",e=>upload(k,e.target.files[0]));bind("clear"+k[0].toUpperCase()+k.slice(1),"click",()=>{setPlaying(false);uploadEpoch[k]=(uploadEpoch[k]||0)+1;releaseAsset(k);delete project.media[k];delete assets[k];delete blobs[k];if(k==="audio"){previewAudio?.pause();previewAudio=null;energy=[];energyDuration=0;}$(k+"Input").value="";formSync();changed();});}
  bind("resetColors","click",()=>{project=applyTemplate(project,project.template);formSync();changed();});bind("copyAssist","click",async()=>{const note=$("assistNote");note.hidden=false;note.textContent="Generating copy…";if(cloudConfig().ai&&currentSession()){const r=await request("assist",{title:project.title,description:project.description,venue:project.venue,category:findTemplate(project.template).category});project.eyebrow=r.eyebrow;project.description=r.description;project.cta=r.cta;note.textContent="AI suggestion applied. Review it before publishing.";}else{const title=project.title.trim();project.eyebrow="YOU'RE INVITED";project.description=project.description||"Join us for "+title+" — a memorable experience.";project.cta="Reserve your spot";note.textContent="Local copy suggestion applied. Connect an AI provider for generated copy.";}formSync();changed();});
  bind("newProject","click",startNew);bind("newProjectDialog","click",startNew);bind("projectsButton","click",openProjects);bind("importProject","change",async e=>{
    const file=e.target.files[0];if(!file)return;
    if(file.size>BACKUP_LIMIT)throw new Error("Project backup exceeds 64 MB.");
    const raw=JSON.parse(await file.text()),restored=readBackup(raw),p={...restored.project,id:uid(),media:{}};
    await saveNow().catch(()=>{});
    for(const [kind,m] of Object.entries(restored.media)){const key=uid();await storeAsset(key,m.blob);p.media[kind]={key,type:m.blob.type,name:m.name};}
    await loadProject(p);e.target.value="";$("projectsDialog").close();say("Project imported. Review media permissions before export.");
  });
  bind("csvExample","click",()=>download(new Blob(["title,date,time,venue,description,url\nEvent Launch,2027-02-12,19:00,Atlanta,Join us for the event,https://example.com/tickets\n"],{type:"text/csv"}),"event-example.csv"));
  bind("importCSV","change",async e=>{const file=e.target.files[0];if(!file)return;if(file.size>100000)throw new Error("CSV exceeds 100 KB.");const list=parseEventCsv(await file.text());if(!list.length)throw new Error("No event rows found.");await saveNow();for(const row of list){const p=normalizeProject({...project,id:uid(),name:row.title,title:row.title,eyebrow:row.eyebrow||project.eyebrow,description:row.description||"",venue:row.venue||"",date:row.date||"",time:row.time||"",timezone:row.timezone||project.timezone,url:row.url||"",cta:row.cta||project.cta,media:{}});await saveLocal(p);}e.target.value="";await openProjects();say(list.length+" event drafts created using the current design.");});
  bind("shareButton","click",()=>dialog("shareDialog"));bind("mobileShare","click",()=>dialog("shareDialog"));bind("createLink","click",()=>{$("shareLink").value=shareURL();$("shareWarning").textContent="This portable link includes event text and design, but not uploaded media."});bind("publishFlyer","click",async()=>{const p=await cloudSaveProject(),res=await request("publish",{projectId:p.id});publicSlug=res.slug;const u=new URL(location.origin+"/");u.searchParams.set("event",publicSlug);$("shareLink").value=u.href;$("shareWarning").textContent="Published. Share this URL. Public visitors can view the event and uploaded photos.";say("Cloud flyer published.");});bind("showAnalytics","click",async()=>{const a=await request("analytics",{projectId:cloudId||project.id});$("analyticsSummary").hidden=false;$("analyticsSummary").textContent=a.views+" flyer views · "+a.clicks+" ticket clicks"+(a.views?" · "+(a.clicks/a.views*100).toFixed(1)+"% click-through":"");});
  bind("unpublishFlyer","click",async()=>{await request("unpublish",{projectId:cloudId||project.id});$("shareLink").value="";$("analyticsSummary").hidden=true;say("Cloud flyer unpublished.");});bind("copyLink","click",()=>copy($("shareLink").value));bind("nativeShare","click",()=>nativeShare($("shareLink").value));
  bind("exportButton","click",()=>dialog("exportDialog"));bind("exportPNG","click",()=>localExport("png"));bind("exportVideo","click",()=>localExport("video"));bind("exportCloud","click",cloudExport);
  bind("exportPack","click",async()=>{
    if(packBusy||exportAbort)return;ensureRights();setPlaying(false);packBusy=true;
    const p=normalizeProject(project),a={...assets},quality=Number($("exportQuality").value);
    $("exportProgress").hidden=false;$("cancelExport").hidden=true;$("progressBar").value=0;$("progressText").textContent="Preparing social pack…";
    for(const b of q(".export-option"))b.disabled=true;
    try{const zip=await exportSocialPack(p,a,quality,progress=>{$("progressBar").value=progress;$("progressText").textContent="Exporting four formats · "+Math.round(progress)+"%";});download(zip,slug(p.title)+"-social-pack.zip");say("Four promotional PNG files downloaded.");}
    finally{packBusy=false;$("exportProgress").hidden=true;$("cancelExport").hidden=false;for(const b of q(".export-option"))b.disabled=false;}
  });
  bind("exportBackup","click",async()=>{if(packBusy||exportAbort)return;packBusy=true;const p=normalizeProject(project);try{const backup=await createBackup(p,{...blobs});download(backup,slug(p.title)+".lumee.json");say("Full project backup downloaded.");}finally{packBusy=false;}});
  bind("exportJSON","click",()=>{const p=normalizeProject(project);delete p.media;download(new Blob([JSON.stringify(p,null,2)],{type:"application/json"}),slug(p.title)+".json");say("Project layout downloaded (no media).");});bind("cancelExport","click",()=>exportAbort?.abort());$("exportDialog").addEventListener("cancel",()=>exportAbort?.abort());$("exportDialog").addEventListener("close",()=>exportAbort?.abort());
  bind("accountButton","click",()=>{accountView();dialog("accountDialog");});bind("authForm","submit",async e=>{e.preventDefault();await login($("email").value,$("password").value);$("password").value="";accountView();say("Signed in.");});bind("signup","click",async()=>{if(!$("authForm").reportValidity())return;const r=await signup($("email").value,$("password").value);$("password").value="";accountView();say(r.access_token?"Account created.":"Check your email for confirmation.");});bind("signout","click",()=>{logout();accountView();say("Signed out.");});bind("cloudSave","click",async()=>{await cloudSaveProject();say("Cloud project saved.");});bind("cloudProjects","click",showCloudProjects);bind("renderHistory","click",renderHistory);bind("refreshRenders","click",renderHistory);bind("upgrade","click",async()=>{const r=await request("checkout",{});location.assign(r.url);});bind("billingPortal","click",async()=>{const r=await request("billing-portal",{});location.assign(r.url);});
  const touches=new Map(),canvas=$("preview");let last=null;
  canvas.addEventListener("pointerdown",e=>{if(activeTab!=="media"||!assets.photo)return;setPlaying(false);canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});last=null;});
  canvas.addEventListener("pointermove",e=>{if(!touches.has(e.pointerId))return;const prev=touches.get(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===1){project.imageX=Math.max(0,Math.min(1,project.imageX-(e.clientX-prev.x)/canvas.clientWidth));project.imageY=Math.max(0,Math.min(1,project.imageY-(e.clientY-prev.y)/canvas.clientHeight));}
  else{const [a,b]=[...touches.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(last&&last>0)project.imageZoom=Math.max(1,Math.min(2.5,project.imageZoom*d/last));last=d;}for(const k of ["imageX","imageY","imageZoom"])$(k).value=project[k];changed();});
  for(const type of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(type,e=>{touches.delete(e.pointerId);last=null;});
  window.addEventListener("pagehide",()=>{if(project.id!=="local")saveLocal(normalizeProject(project)).catch(()=>{});});
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&exportAbort&&$("progressText").textContent.includes("keep this tab visible")){exportAbort.abort();say("Local recording stopped because the tab was hidden.");}});
  new ResizeObserver(()=>fitPreview()).observe(document.querySelector(".canvas-area"));
}
async function showLive(){
  $("topbar").hidden=$("workspace").hidden=$("mobileNav").hidden=true;$("livePage").hidden=false;
  let p=null,media={},event=params.get("event");
  if(params.has("flyer"))p=decodeShare(params.get("flyer"));
  else if(event){try{const r=await request("public-flyer",{slug:event},false);p=normalizeProject(r.project);for(const k of ["photo","logo"])if(r.urls?.[k])media[k]=await imageFrom(r.urls[k]);request("track",{slug:event,type:"view"},false).catch(()=>{});}catch(e){error(e);}}
  if(!p){$("liveTitle").textContent="Flyer unavailable";return;}project=p;const canvas=$("liveCanvas"),[w,h]=FORMATS[p.format];canvas.width=Math.round(w*.6);canvas.height=Math.round(h*.6);$("liveTitle").textContent=p.title;$("liveDetails").textContent=[eventDate(p),p.venue,p.description].filter(Boolean).join(" · ");
  if(p.url){const a=$("liveCTA");a.hidden=false;a.href=p.url;a.textContent=p.cta;a.addEventListener("click",()=>{if(event)request("track",{slug:event,type:"click"},false).catch(()=>{});});}
  const update=()=>{if(!p.date)return;const date=eventTimestamp(p);if(date===null)return;const delta=date-Date.now();if(!Number.isFinite(delta)||delta<=0){$("countdown").hidden=true;return;}const d=Math.floor(delta/86400000),h=Math.floor(delta/3600000)%24,m=Math.floor(delta/60000)%60;const el=$("countdown");el.hidden=false;el.textContent=d+"d "+h+"h "+m+"m until event";};update();setInterval(update,20000);
  const start=performance.now();let last=0;
  if(matchMedia("(prefers-reduced-motion:reduce)").matches)drawFlyer(canvas,{...p,sequence:"single",animation:"still"},0,media);
  else{const animate=ts=>{if(ts-last>=31){drawFlyer(canvas,p,((ts-start)/1000)%p.duration,media);last=ts;}requestAnimationFrame(animate);};requestAnimationFrame(animate);}
  bind("liveCopy","click",()=>nativeShare(location.href));
}
await loadFonts();
if(isLive)await showLive();else{
  // Local editing remains available even if cloud services are not configured.
  wire();buildCategories();let prior;try{const id=localStorage.getItem("lumee-last");if(id)prior=await getLocal(id);}catch{}
  await loadProject(prior||{...defaultProject(),id:uid()});
  initCloud().then(accountView);if("serviceWorker" in navigator&&!location.hostname.includes("localhost")&&location.hostname!=="127.0.0.1")navigator.serviceWorker.register("/sw.js").catch(()=>{});
}
