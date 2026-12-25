export const FORMATS = Object.freeze({
  "9:16": [1080,1920], "1:1":[1080,1080], "16:9":[1920,1080], "4:5":[1080,1350]
});
export const TEMPLATES = Object.freeze([
  {id:"after-hours",name:"After Hours",category:"Nightlife",layout:"pulse",title:"AFTER HOURS",eyebrow:"THE NIGHT IS YOURS",description:"Live DJs • Premium sounds • Good energy",primary:"#fd3e9f",secondary:"#7838ef",background:"#10091d",ink:"#ffffff"},
  {id:"velvet-room",name:"Velvet Room",category:"Nightlife",layout:"spotlight",title:"THE VELVET ROOM",eyebrow:"ONE NIGHT ONLY",description:"An unforgettable late-night experience",primary:"#a54aef",secondary:"#ff4444",background:"#140918",ink:"#ffffff"},
  {id:"sunset-social",name:"Sunset Social",category:"Nightlife",layout:"ribbon",title:"SUNSET SOCIAL",eyebrow:"ROOFTOP SERIES",description:"Music, cocktails and city views",primary:"#ff9c47",secondary:"#f7437d",background:"#251122",ink:"#fff3e4"},
  {id:"neon-friday",name:"Neon Friday",category:"Nightlife",layout:"grid",title:"NEON FRIDAY",eyebrow:"THIS FRIDAY",description:"A night of lights and live music",primary:"#41f8ed",secondary:"#5374ff",background:"#08111e",ink:"#e9fffd"},
  {id:"grand-gala",name:"Grand Gala",category:"Corporate",layout:"editorial",title:"THE GRAND GALA",eyebrow:"AN EVENING OF EXCELLENCE",description:"Celebrating people, purpose and possibility",primary:"#e4bd74",secondary:"#765d31",background:"#141515",ink:"#fff9e7"},
  {id:"future-forward",name:"Future Forward",category:"Corporate",layout:"grid",title:"FUTURE FORWARD",eyebrow:"INNOVATION SUMMIT",description:"Ideas. Connections. What's next.",primary:"#63d3ff",secondary:"#4746fe",background:"#061322",ink:"#f7fbff"},
  {id:"network-night",name:"Network Night",category:"Corporate",layout:"ribbon",title:"NETWORK NIGHT",eyebrow:"CONNECT WITH PURPOSE",description:"Meet leaders and make new connections",primary:"#ff8560",secondary:"#b4a1ff",background:"#201d2e",ink:"#ffffff"},
  {id:"forever",name:"Forever",category:"Wedding",layout:"floral",title:"TOGETHER FOREVER",eyebrow:"YOU'RE INVITED",description:"Join us for a celebration of love",primary:"#a8785b",secondary:"#ddbaa5",background:"#f8efe5",ink:"#46332c"},
  {id:"modern-vows",name:"Modern Vows",category:"Wedding",layout:"paper",title:"THE WEDDING",eyebrow:"SAVE THE DATE",description:"A beautiful new beginning",primary:"#6c7957",secondary:"#e5d6b2",background:"#f7f4e8",ink:"#354230"},
  {id:"golden-hour",name:"Golden Hour",category:"Wedding",layout:"editorial",title:"GOLDEN HOUR",eyebrow:"LOVE IN BLOOM",description:"Dinner, dancing and memories",primary:"#dba55b",secondary:"#b66f86",background:"#322330",ink:"#fff1df"},
  {id:"pink-party",name:"Pink Party",category:"Celebration",layout:"confetti",title:"THE BIRTHDAY BASH",eyebrow:"LET'S CELEBRATE",description:"Good vibes and even better memories",primary:"#ff51a3",secondary:"#fecb6c",background:"#35172a",ink:"#ffffff"},
  {id:"milestone",name:"Milestone",category:"Celebration",layout:"spotlight",title:"MAKE IT A NIGHT",eyebrow:"A BIG CELEBRATION",description:"Celebrate a moment worth remembering",primary:"#ffc767",secondary:"#d96a41",background:"#23160e",ink:"#fff5e6"},
  {id:"day-party",name:"Day Party",category:"Celebration",layout:"ribbon",title:"THE DAY PARTY",eyebrow:"GOOD ENERGY ONLY",description:"Bring your people and celebrate together",primary:"#ff735f",secondary:"#b169f9",background:"#382c61",ink:"#fff5df"},
  {id:"main-stage",name:"Main Stage",category:"Music",layout:"arena",title:"MAIN STAGE LIVE",eyebrow:"LIVE IN CONCERT",description:"A night of unforgettable performances",primary:"#ff4f50",secondary:"#ffad38",background:"#1b1014",ink:"#ffffff"},
  {id:"frequency",name:"Frequency",category:"Music",layout:"pulse",title:"FREQUENCY FEST",eyebrow:"FEEL THE SOUND",description:"Live performances and immersive energy",primary:"#b8ff52",secondary:"#3bcfc1",background:"#101c19",ink:"#f5ffdf"},
  {id:"acoustic",name:"Acoustic",category:"Music",layout:"paper",title:"ACOUSTIC SESSIONS",eyebrow:"INTIMATE LIVE MUSIC",description:"An evening of stripped-back performances",primary:"#925633",secondary:"#e5ab65",background:"#f7ead9",ink:"#422c22"},
  {id:"game-day",name:"Game Day",category:"Sports",layout:"arena",title:"GAME DAY",eyebrow:"THE SHOWDOWN",description:"Competition, community and champions",primary:"#f9df42",secondary:"#0092e4",background:"#0c2035",ink:"#f8fdff"},
  {id:"champion",name:"Champion",category:"Sports",layout:"grid",title:"CHAMPIONSHIP",eyebrow:"LEVEL UP",description:"Bring your game and take the spotlight",primary:"#9a62ff",secondary:"#2beab9",background:"#10132c",ink:"#ffffff"},
  {id:"career-day",name:"Career Day",category:"Community",layout:"paper",title:"YOUR NEXT MOVE",eyebrow:"HIRING EVENT",description:"Meet employers. Explore real opportunities.",primary:"#1457b4",secondary:"#b6d9fb",background:"#eff7ff",ink:"#132c4d"},
  {id:"launch",name:"Launch",category:"Brand",layout:"spotlight",title:"THE NEXT BIG THING",eyebrow:"EXCLUSIVE PRODUCT LAUNCH",description:"Be the first to experience what's next",primary:"#c0ff46",secondary:"#4bb2fa",background:"#161d24",ink:"#ffffff"},
  {id:"red-carpet",name:"Red Carpet",category:"Photo Booth",layout:"film",title:"RED CARPET READY",eyebrow:"CAPTURE THE MOMENT",description:"Strike a pose and make a memory",primary:"#eb5ea0",secondary:"#f9b7d5",background:"#180f20",ink:"#fff5f9"},
  {id:"collector",name:"Collector Edition",category:"Photo Booth",layout:"chrome",title:"YOU'RE THE COLLECTIBLE",eyebrow:"ONE OF A KIND",description:"Create your personalized collectible",primary:"#f47db6",secondary:"#83c6ff",background:"#161529",ink:"#ffffff"},
  {id:"watch-party",name:"Watch Party",category:"Entertainment",layout:"film",title:"WATCH PARTY",eyebrow:"THE MAIN EVENT",description:"Watch together. Make it a night.",primary:"#f65f7a",secondary:"#7a67f2",background:"#120d20",ink:"#ffffff"},
  {id:"vip-access",name:"VIP Access",category:"Nightlife",layout:"ticket",title:"VIP ACCESS",eyebrow:"EXCLUSIVE ENTRY",description:"Reserve your place at the experience",primary:"#e9c466",secondary:"#9364d1",background:"#16131a",ink:"#fff8df"},
  {id:"holiday-glow",name:"Holiday Glow",category:"Celebration",layout:"glitter",title:"HOLIDAY CELEBRATION",eyebrow:"MAKE THE SEASON SHINE",description:"Celebrate with your favorite people",primary:"#ff97c1",secondary:"#f8cf7a",background:"#281025",ink:"#fff6ee"},
  {id:"grad-night",name:"Grad Night",category:"Celebration",layout:"ticket",title:"CLASS CELEBRATION",eyebrow:"THE NEXT CHAPTER",description:"Celebrate your achievement",primary:"#7dd3fc",secondary:"#ce94ff",background:"#152437",ink:"#f6faff"},
  {id:"vendor-market",name:"Vendor Market",category:"Community",layout:"ticket",title:"SHOP THE MARKET",eyebrow:"SUPPORT LOCAL",description:"Discover makers, vendors and new favorites",primary:"#ffab75",secondary:"#b3cda3",background:"#263124",ink:"#fff6e9"},
  {id:"launch-chrome",name:"Brand Reveal",category:"Brand",layout:"chrome",title:"MEET WHAT'S NEXT",eyebrow:"THE REVEAL",description:"Discover our newest experience",primary:"#79f8df",secondary:"#8874ff",background:"#101829",ink:"#f4fffc"}
]);
export const CATEGORIES = ["All",...new Set(TEMPLATES.map(x=>x.category))];
export function validDate(value){
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
export const validTime=value=>typeof value==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const validHex = /^#[0-9a-f]{6}$/i;
export function safeURL(value){
  if(typeof value!=="string"||value.length>600)return "";
  try {const url=new URL(value.trim());return ["https:","http:"].includes(url.protocol)&&!url.username&&!url.password&&url.href.length<=600?url.href:"";}catch{return "";}
}
const txt=(v,max=160)=>typeof v==="string"?v.trim().slice(0,max):"";
const number=(v,min,max,fallback)=>Number.isFinite(Number(v))?Math.min(max,Math.max(min,Number(v))):fallback;
export const findTemplate=id=>TEMPLATES.find(x=>x.id===id)||TEMPLATES[0];
export function defaultProject(id="after-hours"){
  const t=findTemplate(id);
  return {version:2,sequence:"story",offer:"",template:t.id,title:t.title,eyebrow:t.eyebrow,description:t.description,venue:"Atlanta, GA",date:"",time:"",timezone:"America/New_York",cta:"Get tickets",url:"",showQR:false,format:"9:16",duration:15,primary:t.primary,secondary:t.secondary,background:t.background,ink:t.ink,animation:"pulse",bpm:120,imageX:.5,imageY:.5,imageZoom:1,photoOpacity:.85,volume:.85,media:{},id:"local",name:"Untitled event"};
}
export function normalizeProject(raw={}){
  if(!raw||typeof raw!=="object"||Array.isArray(raw))raw={};
  const b=defaultProject(raw.template),m=raw.media&&typeof raw.media==="object"?raw.media:{};
  const media={};
  for(const key of ["photo","logo","audio"]){const v=m[key];if(v&&typeof v==="object"&&typeof v.key==="string"&&v.key.length<400)media[key]={key:v.key,type:txt(v.type,80),name:txt(v.name,160)};}
  return {...b,sequence:raw.sequence==="story"?"story":"single",offer:txt(raw.offer,70),id:txt(raw.id,80)||"local",name:txt(raw.name,100)||"Untitled event",
    title:txt(raw.title,80)||b.title,eyebrow:txt(raw.eyebrow,70),description:txt(raw.description,160),venue:txt(raw.venue,100),
    date:validDate(raw.date)?raw.date:"",time:validTime(raw.time)?raw.time:"",
    timezone:["America/New_York","America/Chicago","America/Denver","America/Los_Angeles","America/Phoenix","America/Anchorage","Pacific/Honolulu","UTC"].includes(raw.timezone)?raw.timezone:"America/New_York",
    cta:txt(raw.cta,35)||b.cta,url:safeURL(raw.url),showQR:Boolean(raw.showQR),
    format:Object.hasOwn(FORMATS,raw.format)?raw.format:b.format,duration:[15,30,45].includes(+raw.duration)?+raw.duration:15,
    primary:validHex.test(raw.primary||"")?raw.primary:b.primary,secondary:validHex.test(raw.secondary||"")?raw.secondary:b.secondary,
    background:validHex.test(raw.background||"")?raw.background:b.background,ink:validHex.test(raw.ink||"")?raw.ink:b.ink,
    animation:["pulse","float","still"].includes(raw.animation)?raw.animation:"pulse",bpm:number(raw.bpm,60,200,120),
    imageX:number(raw.imageX,0,1,.5),imageY:number(raw.imageY,0,1,.5),imageZoom:number(raw.imageZoom,1,2.5,1),
    photoOpacity:number(raw.photoOpacity,0,1,.85),volume:number(raw.volume,0,1,.85),media};
}
export function applyTemplate(project,id){
  const t=findTemplate(id);
  return normalizeProject({...project,template:id,primary:t.primary,secondary:t.secondary,background:t.background,ink:t.ink});
}
export function encodeShare(project){
  const clean=normalizeProject(project);delete clean.media;delete clean.id;
  return encodeURIComponent(JSON.stringify(clean));
}
export function decodeShare(raw){try{if(typeof raw!=="string"||raw.length>20000)return null;const p=JSON.parse(raw);return p&&typeof p==="object"&&!Array.isArray(p)?normalizeProject(p):null;}catch{return null;}}
export function eventDate(p){
  let d="";
  if(p.date){const dt=new Date(p.date+"T12:00:00");if(!isNaN(dt))d=dt.toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}).toUpperCase();}
  if(p.time){const [h,m]=p.time.split(":").map(Number);if(h<24&&m<60)d+=(d?"  •  ":"")+(h%12||12)+":"+String(m).padStart(2,"0")+" "+(h<12?"AM":"PM")+" "+({"America/New_York":"ET","America/Chicago":"CT","America/Denver":"MT","America/Los_Angeles":"PT","America/Phoenix":"MST","America/Anchorage":"AKT","Pacific/Honolulu":"HST","UTC":"UTC"}[p.timezone]||"ET");}
  return d;
}

export function eventTimestamp(p){
 if(!validDate(p.date)||p.time&&!validTime(p.time))return null;
 const parts=(p.date+"T"+(p.time||"00:00")).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
 if(!parts)return null;
 const [,y,mo,d,h,mi]=parts.map(Number);if(mo<1||mo>12||d<1||d>31||h>23||mi>59)return null;
 const target=Date.UTC(y,mo-1,d,h,mi);let guess=target;
 try{const fmt=new Intl.DateTimeFormat("en-CA",{timeZone:p.timezone||"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
 for(let i=0;i<3;i++){const f=Object.fromEntries(fmt.formatToParts(guess).filter(x=>x.type!=="literal").map(x=>[x.type,Number(x.value)]));const actual=Date.UTC(f.year,f.month-1,f.day,f.hour,f.minute);const adjust=target-actual;if(!adjust)return guess;guess+=adjust;}
 return null;}catch{return null;}
}
// RFC-style CSV import for bulk event drafts. Quoted commas, line breaks and doubled quotes are accepted.
export function parseEventCsv(input){
  if(typeof input!=="string"||input.length>100000)throw new Error("CSV exceeds 100 KB.");
  const rows=[];let row=[],cell="",quote=false;
  for(let i=0;i<input.length;i++){const ch=input[i];if(ch==='"'){if(quote&&input[i+1]==='"'){cell+='"';i++;}else quote=!quote;}
    else if(!quote&&ch===','){row.push(cell);cell="";}
    else if(!quote&&(ch==='\n'||ch==='\r')){if(ch==='\r'&&input[i+1]==='\n')i++;row.push(cell);if(row.some(Boolean))rows.push(row);row=[];cell="";}
    else cell+=ch;
  }
  if(quote)throw new Error("CSV contains an unclosed quote.");
  row.push(cell);if(row.some(Boolean))rows.push(row);
  const headers=(rows.shift()||[]).map(x=>x.replace(/^\uFEFF/,"").trim().toLowerCase());
  if(!headers.includes("title"))throw new Error("CSV must include a title column.");
  if(rows.length>100)throw new Error("Import at most 100 events at once.");
  return rows.map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]||""]))).filter(r=>r.title.trim());
}
