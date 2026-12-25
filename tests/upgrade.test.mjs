import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {defaultProject,normalizeProject,decodeShare,eventTimestamp,safeURL} from "../public/src/templates.js";
import {campaignStage,previewDimensions,createPreviewGovernor,stableMotif,createLayerCache,layerKey} from "../public/src/motion.js";
import {createBackup,readBackup,validateMedia} from "../public/src/backup.js";
import {createZip,crc32} from "../public/src/zip.js";
import {createAppServer} from "../scripts/serve.mjs";
test("new campaigns get three scenes; imported v1 layout keeps single-poster behavior",()=>{
 assert.equal(defaultProject().sequence,"story");
 assert.equal(normalizeProject({version:1,title:"Legacy"}).sequence,"single");
 assert.equal(normalizeProject({sequence:"story",offer:"Free RSVP"}).offer,"Free RSVP");
 assert.equal(normalizeProject(null).title,defaultProject().title);
 assert.equal(decodeShare("null"),null);
});
test("3-scene timing works in all supported video lengths",()=>{
 for(const d of [15,30,45]){
  assert.equal(campaignStage(0,d).id,"hook");
  assert.equal(campaignStage(d*.28,d).id,"details");
  assert.equal(campaignStage(d*.70,d).id,"action");
  assert.equal(campaignStage(d,d).id,"action");
  assert.equal(campaignStage(d+10,d).id,"action");
 }
 assert.equal(campaignStage(-1,15).id,"hook");
 assert.ok(campaignStage(.5,15).opacity>campaignStage(0,15).opacity);
});
test("adaptive preview is bounded and stable with sustained load",()=>{
 const [w,h]=previewDimensions(1080,1920,800,2,1,true);
 assert.ok(w*h<690000);assert.equal(w%2,0);assert.equal(h%2,0);
 const g=createPreviewGovernor();for(let i=0;i<12;i++)g.record(38);assert.ok(g.factor<1);
 for(let i=0;i<600;i++)g.record(7);assert.equal(g.factor,1);
});
test("stable render cache reuses identical background and invalidates on all relevant changes",()=>{
 const canvas={width:320,height:560},p=defaultProject("future-forward");let draws=0;
 const layers=createLayerCache((w,h)=>({width:w,height:h,getContext:()=>({})}));const render=()=>draws++;
 const k=layerKey(canvas,p,"grid"),photo={};
 const one=layers.get(canvas,k,photo,render);assert.equal(layers.get(canvas,k,photo,render),one);assert.equal(draws,1);
 layers.get(canvas,k,{},render);assert.equal(draws,2);
 layers.get(canvas,layerKey(canvas,{...p,photoOpacity:.2},"grid"),photo,render);assert.equal(draws,3);
 canvas.width=640;layers.get(canvas,layerKey(canvas,p,"grid"),photo,render);assert.equal(draws,4);
 assert.equal(stableMotif("grid","pulse"),true);assert.equal(stableMotif("confetti","pulse"),false);
 assert.equal(stableMotif("confetti","still"),true);
 assert.equal(layers.get({width:5000,height:5000},k,photo,render),null);
});
test("complete backup roundtrips media, never retains remote project/storage identifiers",async()=>{
 const p={...defaultProject(),id:"private-id",media:{photo:{key:"users/private/uploads/test.png",type:"image/png",name:"headshot.png"}}};
 const original=new Blob([Uint8Array.of(0,1,2,3,255)],{type:"image/png"});
 const backup=await createBackup(p,{photo:original});const text=await backup.text();
 assert.ok(!text.includes("private-id")&&!text.includes("users/private"));
 const restored=readBackup(JSON.parse(text));
 assert.equal(restored.project.sequence,"story");assert.equal(restored.media.photo.name,"headshot.png");
 assert.deepEqual(new Uint8Array(await restored.media.photo.blob.arrayBuffer()),new Uint8Array(await original.arrayBuffer()));
 assert.throws(()=>readBackup({format:"lumee-project-backup",version:1,project:p,media:{photo:{type:"image/svg+xml",data:"AA=="}}}));
 assert.throws(()=>readBackup({format:"lumee-project-backup",version:1,project:p,media:{photo:{type:"image/png",data:"!!!"}}}));
 assert.throws(()=>validateMedia("photo",new Blob([],{type:"image/png"})));
});
test("ZIP archive has CRC32 and valid local and central directory records",async()=>{
 assert.equal(crc32(new TextEncoder().encode("123456789")),0xcbf43926);
 const packed=await createZip([{name:"a.png",blob:new Blob(["abc"])},{name:"b.png",blob:new Blob(["xyz"])}]);
 const data=new Uint8Array(await packed.arrayBuffer()),v=new DataView(data.buffer);
 assert.equal(v.getUint32(0,true),0x04034b50);
 assert.equal(v.getUint32(data.length-22,true),0x06054b50);assert.equal(v.getUint16(data.length-12,true),2);
 assert.equal(v.getUint32(v.getUint32(data.length-6,true),true),0x02014b50);
 await assert.rejects(createZip([{name:"../bad",blob:new Blob(["x"])}]));
});
test("calendar normalization rejects impossible dates and invalid time",()=>{
 assert.equal(normalizeProject({date:"2027-02-30",time:"29:60"}).date,"");
 assert.equal(normalizeProject({date:"2027-02-30",time:"29:60"}).time,"");
 assert.equal(eventTimestamp({date:"2027-02-30",time:"12:00"}),null);
 assert.equal(safeURL("https://example.com/"+ "x".repeat(601)),"");
});
test("all UI control ID references exist; app shell caches every new module",async()=>{
 const html=await readFile("public/index.html","utf8");const js=await readFile("public/src/app.js","utf8");
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
 const refs=[...js.matchAll(/(?:\$\(|bind\(|dialog\()\s*"([^"]+)"\s*(?=,|\))/g)].map(m=>m[1]);
 assert.deepEqual([...new Set(refs.filter(x=>!ids.includes(x)))],[]);
 const sw=await readFile("public/sw.js","utf8");for(const path of ["motion.js","backup.js","zip.js"])assert.ok(sw.includes("/src/"+path));
});
test("cloud migration requires a lease per render and exclusive service budget RPC",async()=>{
 const sql=await readFile("supabase/migrations/002-recovery-and-limits.sql","utf8");
 assert.match(sql,/claim_token=gen_random_uuid\(\)/);
 assert.match(sql,/for update skip locked/i);
 assert.match(sql,/attempts<2/);
 assert.match(sql,/grant execute on function public.consume_api_budget\(text,integer,integer\) to service_role/i);
 const worker=await readFile("worker/render.mjs","utf8");assert.match(worker,/claim_token=eq\./);assert.match(worker,/heartbeat_at/);
});
