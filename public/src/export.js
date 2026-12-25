import {drawFlyer,loadFonts} from "./render.js";import {FORMATS} from "./templates.js";import {createZip} from "./zip.js";
export const mimeOptions=["video/mp4;codecs=avc1.42001E,mp4a.40.2","video/mp4","video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm"];
export const bestMime=()=>typeof MediaRecorder==="undefined"?"":mimeOptions.find(t=>MediaRecorder.isTypeSupported(t))||"";
export function download(blob,filename){const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);}
export function createCanvas(p,quality){const c=document.createElement("canvas"),[w,h]=FORMATS[p.format];c.width=Math.round(w*quality/2)*2;c.height=Math.round(h*quality/2)*2;return c;}
export function asBlob(canvas,type="image/png"){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Image export failed.")),type));}
export async function exportPNG(project,assets,quality,time){await loadFonts();const c=createCanvas(project,quality);drawFlyer(c,{...project,sequence:"single"},time,assets);return asBlob(c);}
export async function exportVideo(project,assets,quality,{signal,onProgress,audioBlob,energyAt=()=>0}={}){
  if(!bestMime()||!HTMLCanvasElement.prototype.captureStream)throw new Error("Video recording is not supported in this browser. Use PNG or the cloud MP4 worker.");
  await loadFonts();const c=createCanvas(project,quality),fps=30;
  drawFlyer(c,project,0,assets);const stream=c.captureStream(fps);let context,source,rec,frame;
  try{
    if(audioBlob){
      context=new AudioContext();await context.resume();const buffer=await context.decodeAudioData(await audioBlob.arrayBuffer());source=context.createBufferSource();source.buffer=buffer;source.loop=true;
      const dest=context.createMediaStreamDestination(),gain=context.createGain();gain.gain.value=project.volume;source.connect(gain).connect(dest);for(const t of dest.stream.getAudioTracks())stream.addTrack(t);
    }
    const mimeType=bestMime(),chunks=[];rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:quality<.8?4_000_000:8_000_000});
    const result=new Promise((resolve,reject)=>{rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onerror=e=>reject(e.error||new Error("Recorder failed"));rec.onstop=()=>resolve(new Blob(chunks,{type:rec.mimeType||mimeType}));});
    // Prevent unhandled rejection while the independent animation clock is running.
    result.catch(()=>{});
    rec.start(250);if(source)source.start();const start=performance.now();
    let abortListener;
    const animation=new Promise((resolve,reject)=>{
      abortListener=()=>reject(new DOMException("Export canceled","AbortError"));
      if(signal?.aborted){abortListener();return;}
      signal?.addEventListener("abort",abortListener,{once:true});
      function tick(now){try{if(signal?.aborted){abortListener();return;}const t=(now-start)/1000;drawFlyer(c,project,Math.min(project.duration,t),assets,energyAt(t));onProgress?.(Math.min(100,(t/project.duration)*100));if(t>=project.duration)resolve();else frame=requestAnimationFrame(tick);}catch(e){reject(e);}}
      frame=requestAnimationFrame(tick);
    });
    try{await Promise.race([animation,result.then(()=>{throw new Error("Recorder stopped early.");})]);}
    finally{signal?.removeEventListener("abort",abortListener);}
    rec.stop();return await result;
  }finally{if(frame)cancelAnimationFrame(frame);if(rec&&rec.state!=="inactive")rec.stop();if(source)try{source.stop();}catch{}for(const track of stream.getTracks())track.stop();if(context)await context.close();}
}

export async function exportSocialPack(project,assets,quality,onProgress){
  const files=[];let i=0;
  for(const format of Object.keys(FORMATS)){
    const blob=await exportPNG({...project,format},assets,quality,0);
    files.push({name:"flyer-"+format.replace(":","x")+".png",blob});
    onProgress?.(++i/Object.keys(FORMATS).length*100);
  }
  return createZip(files);
}
