import {ease,clamp,rnd,TAU} from "../vendor/pve/util.js";
import {circle,polyline,poly,fillLabel} from "../vendor/pve/draw2d.js";
import QRCode,{Level} from "../vendor/qr/index.js";
import {findTemplate,FORMATS,eventDate,safeURL} from "./templates.js";
import {campaignStage,stableMotif,layerKey,createLayerCache} from "./motion.js";
const layers=createLayerCache((w,h)=>{
  if(typeof OffscreenCanvas!=="undefined")return new OffscreenCanvas(w,h);
  if(typeof document!=="undefined"){const c=document.createElement("canvas");c.width=w;c.height=h;return c;}
  return null;
});
const qrCache=new Map();
const rgba=(hex,a)=>{const n=parseInt(hex.slice(1),16);return `rgba(${n>>16},${n>>8&255},${n&255},${a})`;};
const darkColor=h=>{const n=parseInt(h.slice(1),16);return ((n>>16)*.299+(n>>8&255)*.587+(n&255)*.114)<135;};
function rect(c,x,y,w,h,r,fill){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();}
function text(c,s,x,y,size,ink,align="center",family="Archivo",weight=900){fillLabel(c,s,x,y,{size,color:ink,align,family:`"${family}", sans-serif`,weight,baseline:"middle"});}
function wrapped(c,str,size,maxW,maxLines,family,weight){
  let fs=size;
  function linesAt(){
    c.font=`${weight} ${fs}px "${family}", sans-serif`;
    const words=str.split(/\s+/), lines=[];let line="";
    for(const word of words){
      if(c.measureText(word).width>maxW){if(line){lines.push(line);line="";}let part="";for(const ch of word){if(c.measureText(part+ch).width>maxW&&part){lines.push(part);part=ch;}else part+=ch;}line=part;}
      else if(c.measureText((line?line+" ":"")+word).width>maxW&&line){lines.push(line);line=word;}else line+=(line?" ":"")+word;
    }if(line)lines.push(line);return lines;
  }
  // Preserve whole words whenever possible, shrinking an oversized headline word before breaking it.
  c.font=`${weight} ${fs}px "${family}", sans-serif`;
  while(fs>size*.63&&str.split(/\s+/).some(w=>c.measureText(w).width>maxW)){fs-=2;c.font=`${weight} ${fs}px "${family}", sans-serif`;}
  let lines=linesAt();while(lines.length>maxLines&&fs>18){fs-=2;lines=linesAt();}
  if(lines.length>maxLines){lines=lines.slice(0,maxLines);let end=lines[maxLines-1];while(end&&c.measureText(end+"…").width>maxW)end=end.slice(0,-1);lines[maxLines-1]=end+"…";}
  return {lines,fs};
}
function multiline(c,str,x,y,size,maxW,ink,{align="center",family="Archivo",weight=900,maxLines=3,leading=1.05}={}){
  const {lines,fs}=wrapped(c,str,size,maxW,maxLines,family,weight);
  lines.forEach((line,i)=>text(c,line,x,y+(i-(lines.length-1)/2)*fs*leading,fs,ink,align,family,weight));
  return fs*leading*lines.length;
}
function glow(c,x,y,r,color,a){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,rgba(color,a));g.addColorStop(1,rgba(color,0));c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}
function cover(c,img,x,y,w,h,p){const iw=img.naturalWidth||img.videoWidth||img.width,ih=img.naturalHeight||img.videoHeight||img.height;if(!iw||!ih)return;const scale=Math.max(w/iw,h/ih)*p.imageZoom,sw=iw*scale,sh=ih*scale;c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.globalAlpha=p.photoOpacity;c.drawImage(img,x-(sw-w)*p.imageX,y-(sh-h)*p.imageY,sw,sh);c.restore();}
function logo(c,img,x,y,w,h){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;if(!iw||!ih)return;const d=Math.min(w/iw,h/ih);c.drawImage(img,x-iw*d/2,y-ih*d/2,iw*d,ih*d);}
function qr(c,url,x,y,s){
  if(!safeURL(url)||url.length>600)return false;
  let code=qrCache.get(url);if(!code){try{code=new QRCode(-1,Level.M);code.addData(safeURL(url));code.make();if(qrCache.size>32)qrCache.clear();qrCache.set(url,code);}catch{return false;}}
  const n=code.getModuleCount(),cell=Math.floor(s/(n+8)),dim=cell*(n+8);
  if(cell<1)return false;c.fillStyle="#fff";c.fillRect(x,y,dim,dim);c.fillStyle="#111";
  for(let r=0;r<n;r++)for(let col=0;col<n;col++)if(code.isDark(r,col))c.fillRect(x+(col+4)*cell,y+(r+4)*cell,cell,cell);return true;
}
function motif(c,p,layout,W,H,t,pulse){
  const light=!darkColor(p.background),r=rnd(127),cx=W*.5,cy=H*.45;
  c.save();
  if(layout==="pulse"){
    glow(c,cx,cy,W*.75,p.primary,.40+pulse*.15);glow(c,W*.88,H*.1,W*.5,p.secondary,.42);
    c.lineWidth=2;for(let i=0;i<11;i++){c.strokeStyle=rgba(i%2?p.primary:p.secondary,.16+.035*(10-i));circle(c,cx,cy,(.18+i*.062)*W+(pulse*12));c.stroke();}
  }else if(layout==="spotlight"){
    glow(c,W*.6,H*.38,W*.68,p.primary,.42+pulse*.1);glow(c,W*.15,H*.8,W*.4,p.secondary,.25);
    c.translate(cx,cy);c.rotate(-.34+t*.028);for(let i=-2;i<3;i++){const g=c.createLinearGradient(-60,0,60,0);g.addColorStop(0,rgba(p.primary,0));g.addColorStop(.5,rgba(p.primary,.18));g.addColorStop(1,rgba(p.primary,0));c.fillStyle=g;c.fillRect(i*170-60,-H,120,H*2);}c.translate(-cx,-cy);
  }else if(layout==="editorial"||layout==="floral"){
    const col=rgba(p.primary,light?.32:.54);c.strokeStyle=col;c.lineWidth=2.5;c.strokeRect(32,32,W-64,H-64);c.strokeRect(43,43,W-86,H-86);
    for(const [x,y,sx,sy] of [[0,0,1,1],[W,0,-1,1],[0,H,1,-1],[W,H,-1,-1]]){c.save();c.translate(x,y);c.scale(sx,sy);for(let i=0;i<10;i++){c.save();c.translate(65+i*16,75+i*12);c.rotate(.55+i*.22+t*.015);c.beginPath();c.ellipse(0,0,12+i*1.5,48-i*2,0,0,TAU);c.fillStyle=rgba(i%2?p.primary:p.secondary,.17+.02*i);c.fill();c.restore();}c.restore();}
    glow(c,cx,cy,W*.55,p.secondary,.13+pulse*.08);
  }else if(layout==="grid"){
    const s=68;c.strokeStyle=rgba(p.primary,.15);c.lineWidth=1.4;
    for(let x=0;x<W;x+=s){c.beginPath();c.moveTo(x,0);c.lineTo(x,H);c.stroke();}for(let y=0;y<H;y+=s){c.beginPath();c.moveTo(0,y);c.lineTo(W,y);c.stroke();}
    glow(c,W*.65,H*.35,W*.7,p.secondary,.31);c.strokeStyle=rgba(p.primary,.55);c.lineWidth=4;for(let i=0;i<6;i++){c.beginPath();polyline(c,[[W*.06+i*13,H*.62],[W*.35+i*13,H*.35],[W*.67+i*13,H*.35],[W*.95+i*13,H*.1]]);c.stroke();}
  }else if(layout==="ribbon"){
    for(let i=0;i<5;i++){c.beginPath();c.moveTo(-50,H*(.28+i*.13));c.bezierCurveTo(W*.26,H*(.02+i*.13),W*.75,H*(.65+i*.13),W+50,H*(.17+i*.13));c.strokeStyle=rgba(i%2?p.primary:p.secondary,.16+.045*i);c.lineWidth=75+i*11+pulse*10;c.stroke();}
  }else if(layout==="confetti"){
    glow(c,cx,cy,W*.73,p.primary,.32);for(let i=0;i<54;i++){const x=r()*W,y=((r()*H+t*(12+r()*30))%H);c.save();c.translate(x,y);c.rotate(i+t*.4);c.fillStyle=rgba(i%2?p.primary:p.secondary,.45);c.fillRect(0,0,6+r()*10,15+r()*14);c.restore();}
  }else if(layout==="arena"){
    for(let i=0;i<8;i++){const x=W*(i/7);const g=c.createLinearGradient(x,0,cx,cy);g.addColorStop(0,rgba(p.secondary,.33));g.addColorStop(1,rgba(p.secondary,0));poly(c,[[x-22,0],[x+22,0],[cx+85,cy+H*.17],[cx-85,cy+H*.17]],null,0,"");c.fillStyle=g;c.fill();}glow(c,cx,cy,W*.6,p.primary,.35);
    c.strokeStyle=rgba(p.primary,.45);c.lineWidth=7;c.beginPath();polyline(c,[[55,H*.70],[W*.28,H*.32],[W*.72,H*.32],[W-55,H*.70]]);c.stroke();
  }else if(layout==="film"){
    glow(c,W*.52,H*.42,W*.68,p.primary,.35);
    c.strokeStyle=rgba(p.secondary,.32);c.lineWidth=3;c.strokeRect(W*.075,H*.035,W*.85,H*.93);
    for(let y=36;y<H-30;y+=82){rect(c,12,y,22,40,5,rgba(p.secondary,.34));rect(c,W-34,y,22,40,5,rgba(p.secondary,.34));}
    for(let i=0;i<9;i++){const x=r()*W,y=r()*H;glow(c,x,y,60+r()*180,i%2?p.primary:p.secondary,.13);}
  }else if(layout==="ticket"){
    c.strokeStyle=rgba(p.primary,.55);c.lineWidth=3;c.setLineDash([13,11]);c.strokeRect(52,52,W-104,H-104);c.setLineDash([]);
    for(let i=0;i<18;i++){const y=H*(i+1)/19;c.beginPath();c.arc(0,y,13,0,TAU);c.arc(W,y,13,0,TAU);c.fillStyle=rgba(p.primary,.35);c.fill();}
    glow(c,W*.5,H*.55,W*.7,p.secondary,.28);
  }else if(layout==="chrome"){
    const gradient=c.createLinearGradient(0,H*.15,W,H*.85);
    gradient.addColorStop(0,rgba(p.secondary,.35));gradient.addColorStop(.34,rgba(p.primary,.13));gradient.addColorStop(.48,rgba(p.primary,.62));gradient.addColorStop(.53,rgba(p.secondary,.12));gradient.addColorStop(1,rgba(p.secondary,.42));
    c.save();c.translate(W*.5,H*.43);c.rotate(-.45+Math.sin(t*.5)*.05);
    c.strokeStyle=gradient;c.lineWidth=30+18*pulse;
    for(let i=0;i<4;i++){c.beginPath();c.ellipse(0,0,W*(.33+i*.12),H*(.18+i*.055),0,0,TAU);c.stroke();}c.restore();
    glow(c,W*.48,H*.27,W*.65,p.primary,.23);
  }else if(layout==="glitter"){
    glow(c,cx,cy,W*.8,p.primary,.27);for(let i=0;i<55;i++){const x=r()*W,y=r()*H,rad=4+r()*9,phase=r()*TAU;const a=.16+.47*Math.pow(Math.max(0,Math.cos(t*1.7+phase)),2);c.strokeStyle=rgba(i%2?p.primary:p.secondary,a);c.lineWidth=2;c.beginPath();c.moveTo(x-rad,y);c.lineTo(x+rad,y);c.moveTo(x,y-rad);c.lineTo(x,y+rad);c.stroke();}
  }else{
    c.fillStyle=rgba(p.secondary,.4);c.beginPath();c.arc(W*.9,H*.14,W*.38,0,TAU);c.fill();c.fillStyle=rgba(p.primary,.11);c.beginPath();c.arc(W*.1,H*.92,W*.44,0,TAU);c.fill();
    c.strokeStyle=rgba(p.primary,.35);c.lineWidth=2;c.strokeRect(34,34,W-68,H-68);
  }
  c.restore();
}
export async function loadFonts(){if(typeof document!=="undefined"&&document.fonts){await Promise.all([document.fonts.load('900 100px Archivo'),document.fonts.load('500 40px Archivo'),document.fonts.load('600 100px Cormorant')]);}}
function drawBackground(c,p,layout,W,H,phase,beat,assets){
  const wide=W>H;
  c.fillStyle=p.background;c.fillRect(0,0,W,H);motif(c,p,layout,W,H,phase,beat);
  if(assets.photo){
    if(wide){cover(c,assets.photo,W*.51,0,W*.49,H,p);const g=c.createLinearGradient(W*.48,0,W*.9,0);g.addColorStop(0,p.background);g.addColorStop(1,rgba(p.background,.05));c.fillStyle=g;c.fillRect(W*.48,0,W*.52,H);}
    else{cover(c,assets.photo,0,H*.12,W,H*.55,p);const g=c.createLinearGradient(0,H*.12,0,H*.68);g.addColorStop(0,rgba(p.background,.6));g.addColorStop(.35,rgba(p.background,.05));g.addColorStop(1,p.background);c.fillStyle=g;c.fillRect(0,H*.12,W,H*.57);}
  }
}
function campaignOverlay(c,p,stage,W,H,x,maxW,assets,serif,wide,short){
  const titleFont=serif?"Cormorant":"Archivo",weight=serif?600:900;
  const titleSize=wide?(assets.photo?110:142):short?111:145;
  const labelSize=wide?29:short?27:34;
  c.save();
  if(p.animation!=="still"){c.translate(0,stage.offset);c.globalAlpha=stage.opacity;}
  if(assets.logo)logo(c,assets.logo,x,H*.09,220,H*.07);
  if(stage.id==="hook"){
    if(p.eyebrow)multiline(c,p.eyebrow.toUpperCase(),x,H*.20,labelSize,maxW,p.primary,{weight:500,maxLines:2});
    multiline(c,p.title.toUpperCase(),x,H*.43,titleSize,maxW,p.ink,{family:titleFont,weight,maxLines:3,leading:.98});
    c.fillStyle=p.primary;c.fillRect(x-44,H*.66,88,5);
    if(p.description)multiline(c,p.description,x,H*.73,wide?35:short?30:40,maxW,p.ink,{weight:500,maxLines:2});
    const d=eventDate(p);if(d)multiline(c,d,x,H*.85,labelSize,maxW,p.ink,{maxLines:2});
  }else{
    multiline(c,p.title.toUpperCase(),x,H*.26,wide?75:short?76:95,maxW,p.ink,{family:titleFont,weight,maxLines:2});
    multiline(c,(p.cta||"Get tickets").toUpperCase(),x,H*.43,wide?58:short?60:82,maxW,p.primary,{maxLines:2});
    if(p.offer)multiline(c,p.offer,x,H*.55,labelSize,maxW,p.ink,{weight:500,maxLines:2});
    if(p.showQR&&p.url){
      const size=Math.min(wide?150:short?165:230,maxW*.65);
      qr(c,p.url,x-size/2,H*.61,size);
      multiline(c,"SCAN FOR DETAILS",x,H*.61+size+labelSize*.77,labelSize*.73,maxW,p.ink,{maxLines:1,weight:500});
      const date=eventDate(p);if(date)multiline(c,date,x,H*.89,labelSize*.86,maxW,p.ink,{maxLines:1});
    }else{
      const date=eventDate(p);if(date)multiline(c,date,x,H*.69,labelSize,maxW,p.ink,{maxLines:2});
      if(p.venue)multiline(c,p.venue,x,H*.78,labelSize,maxW,p.ink,{maxLines:2,weight:500});
      if(p.url){let host="";try{host=new URL(p.url).hostname.replace(/^www\./,"");}catch{}if(host)multiline(c,host,x,H*.88,labelSize*.9,maxW,p.ink,{maxLines:1,weight:500});}
    }
  }
  c.restore();
}
export function drawFlyer(canvas,p,t=0,assets={},energy=0){
  const c=canvas.getContext("2d",{alpha:false});if(!c)return;
  const [W,H]=FORMATS[p.format]||FORMATS["9:16"],wide=W>H,short=H<=1350;
  const transform=ctx=>ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  transform(c);
  const layout=findTemplate(p.template).layout,serif=["editorial","floral"].includes(layout),light=!darkColor(p.background);
  const phase=p.animation==="still"?0:t,beat=p.animation==="still"?0:p.animation==="pulse"?Math.max(energy,Math.pow(Math.max(0,Math.cos(phase*p.bpm/60*TAU)),5)*.55):.25;
  const layer=stableMotif(layout,p.animation)?layers.get(canvas,layerKey(canvas,p,layout),assets.photo,ctx=>{
    transform(ctx);drawBackground(ctx,p,layout,W,H,phase,beat,assets);ctx.setTransform(1,0,0,1,0,0);
  }):null;
  if(layer)c.drawImage(layer,0,0,W,H);else drawBackground(c,p,layout,W,H,phase,beat,assets);
  const x=wide&&assets.photo?W*.28:W*.5,maxW=wide&&assets.photo?W*.47:W*.86;
  const stage=p.sequence==="story"?campaignStage(t,p.duration):null;
  if(stage&&stage.id!=="details"){campaignOverlay(c,p,stage,W,H,x,maxW,assets,serif,wide,short);c.setTransform(1,0,0,1,0,0);return;}
  const moving=p.animation==="still"?0:Math.sin(phase*1.5)*3.8;
  const textColor=p.ink;
  if(assets.logo){logo(c,assets.logo,x,H*.068,wide?230:235,H*.065);}
  const eyebrowY=assets.logo?H*.145:H*.125;
  if(p.eyebrow)multiline(c,p.eyebrow.toUpperCase(),x,eyebrowY,wide?30:short?28:34,maxW,p.primary,{weight:500,maxLines:2});
  const titleY=wide?H*.37:short?H*.35:H*.37;
  const titleFont=serif?"Cormorant":"Archivo",size=wide?(assets.photo?112:148):(short?105:150);
  c.save();c.translate(0,moving);
  if(!light){c.shadowColor=rgba(p.background,.85);c.shadowBlur=18;}
  multiline(c,p.title.toUpperCase(),x,titleY,size,maxW,textColor,{family:titleFont,weight:serif?600:900,maxLines:3,leading:.98});
  c.restore();
  const lineY=wide?H*.59:short?H*.56:H*.57;
  c.fillStyle=p.primary;c.fillRect(x-46,lineY,92+beat*35,5);
  if(p.description)multiline(c,p.description,x,lineY+H*.06,wide?36:short?32:44,maxW*.95,textColor,{weight:500,maxLines:p.offer?2:3,leading:1.15});
  if(p.offer)multiline(c,p.offer,x,H*.705,wide?30:short?27:36,maxW,p.primary,{maxLines:1});
  const date=eventDate(p);
  if(date)multiline(c,date,x,H*.765,wide?32:short?29:40,maxW,textColor,{maxLines:2,weight:900});
  if(p.venue)multiline(c,p.venue,x,H*.82,wide?29:short?27:36,maxW,textColor,{maxLines:2,weight:500});
  const btnW=Math.min(maxW*.7,450),btnH=wide?70:short?62:84,btnY=H*.9-btnH*.5;
  rect(c,x-btnW/2,btnY,btnW,btnH,btnH/2,p.primary);
  multiline(c,(p.cta||"Get tickets").toUpperCase(),x,btnY+btnH/2,wide?29:short?26:32,btnW-40,darkColor(p.primary)?"#ffffff":"#161319",{maxLines:1});
  if(p.showQR&&p.url){const qsize=wide?155:short?120:164,qx=W-qsize-30,qy=H-qsize-30;qr(c,p.url,qx,qy,qsize);}
  c.setTransform(1,0,0,1,0,0);
}
