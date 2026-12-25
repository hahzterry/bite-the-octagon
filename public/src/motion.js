// Shared timing and preview policy. Reuse stable layers instead of redrawing them on
// every frame; preview pixel budget is independent of the exact export resolution.
export const CAMPAIGN_STAGES=Object.freeze([
  Object.freeze({id:"hook",label:"Hook",start:0,end:.28}),
  Object.freeze({id:"details",label:"Event details",start:.28,end:.70}),
  Object.freeze({id:"action",label:"Call to action",start:.70,end:1})
]);
export function campaignStage(seconds,duration){
  const total=Number.isFinite(duration)&&duration>0?duration:15;
  const t=Math.min(total,Math.max(0,Number.isFinite(seconds)?seconds:0))/total;
  const stage=CAMPAIGN_STAGES.find(s=>t<s.end)||CAMPAIGN_STAGES.at(-1);
  const local=(t-stage.start)*total, length=(stage.end-stage.start)*total;
  // A readable, nonblank transition that settles quickly.
  const progress=Math.min(1,Math.max(0,local/.55));
  const ease=1-Math.pow(1-progress,3);
  return {...stage,seconds:local,length,offset:(1-ease)*26,opacity:.82+.18*ease};
}
export function previewDimensions(width,height,displayWidth,dpr=1,quality=1,mobile=false){
  const ratio=Number.isFinite(dpr)?Math.max(1,Math.min(2,dpr)):1;
  const fit=Math.max(.18,Math.min(.85,(Math.max(1,displayWidth)*ratio)/width));
  const budget=mobile?680_000:1_250_000;
  const scale=Math.min(fit,Math.sqrt(budget/(width*height)))*Math.max(.45,Math.min(1,quality));
  return [Math.max(2,Math.round(width*scale/2)*2),Math.max(2,Math.round(height*scale/2)*2)];
}
export function createPreviewGovernor(){
  let factor=1,slow=0,fast=0;
  return {
    get factor(){return factor;},
    record(ms){
      if(!Number.isFinite(ms))return false;
      if(ms>27){slow++;fast=0;}else if(ms<13){fast++;slow=Math.max(0,slow-1);}else{slow=Math.max(0,slow-1);fast=0;}
      const old=factor;
      if(slow>=12){factor=Math.max(.55,Math.round(factor*.8*100)/100);slow=0;}
      if(fast>=150){factor=Math.min(1,Math.round((factor+.1)*100)/100);fast=0;}
      return old!==factor;
    },
    reset(){factor=1;slow=0;fast=0;}
  };
}
export const stableMotif=(layout,animation)=>animation==="still"||["grid","arena","paper","film","ticket"].includes(layout);
export function layerKey(canvas,project,layout){
  return JSON.stringify([canvas.width,canvas.height,project.format,layout,project.animation==="still",project.primary,project.secondary,project.background,project.photoOpacity,project.imageX,project.imageY,project.imageZoom]);
}
// One bounded image per target. Changes in resolution, settings or image identity invalidate it.
export function createLayerCache(factory){
  const entries=new WeakMap();
  return {
    get(target,key,photo,draw){
      if(target.width*target.height>3_000_000)return null;
      const prior=entries.get(target);
      if(prior?.key===key&&prior.photo===photo)return prior.surface;
      let surface=prior?.surface||factory(target.width,target.height);
      if(!surface)return null;
      if(surface.width!==target.width)surface.width=target.width;
      if(surface.height!==target.height)surface.height=target.height;
      const context=surface.getContext("2d",{alpha:false});
      if(!context)return null;
      draw(context);
      entries.set(target,{key,photo,surface});
      return surface;
    },
    clear(target){entries.delete(target);}
  };
}
