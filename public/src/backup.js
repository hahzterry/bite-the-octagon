import {normalizeProject} from "./templates.js";
export const BACKUP_LIMIT=64*1024*1024;
export const MEDIA_LIMITS=Object.freeze({photo:15*1024*1024,logo:5*1024*1024,audio:25*1024*1024});
export const MEDIA_TYPES=Object.freeze({
 photo:Object.freeze(["image/png","image/jpeg","image/webp"]),
 logo:Object.freeze(["image/png","image/jpeg","image/webp"]),
 audio:Object.freeze(["audio/mpeg","audio/mp3","audio/wav","audio/x-wav","audio/mp4","audio/aac","audio/ogg","audio/webm","audio/x-m4a","audio/flac"])
});
export function validateMedia(kind,blob){
 if(!Object.hasOwn(MEDIA_TYPES,kind)||!MEDIA_TYPES[kind].includes(blob?.type)||!Number.isFinite(blob?.size)||blob.size<=0||blob.size>MEDIA_LIMITS[kind])throw new Error("Invalid "+kind+" file type or size.");
}
function toBase64(array){
 let s="";for(let i=0;i<array.length;i+=16384)s+=String.fromCharCode(...array.subarray(i,i+16384));return btoa(s);
}
function fromBase64(encoded,max){
 if(typeof encoded!=="string"||encoded.length>Math.ceil(max/3)*4||encoded.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded))throw new Error("Invalid backup attachment.");
 const s=atob(encoded);if(!s.length||s.length>max)throw new Error("Backup attachment is empty or exceeds its size limit.");
 const out=new Uint8Array(s.length);for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out;
}
export async function createBackup(project,blobs={}){
 const layout=normalizeProject(project);delete layout.id;delete layout.media;
 const media={};
 for(const [kind,blob] of Object.entries(blobs)){
  validateMedia(kind,blob);
  media[kind]={type:blob.type,name:project.media?.[kind]?.name||kind,data:toBase64(new Uint8Array(await blob.arrayBuffer()))};
 }
 const text=JSON.stringify({format:"lumee-project-backup",version:1,project:layout,media});
 const result=new Blob([text],{type:"application/json"});
 if(result.size>BACKUP_LIMIT)throw new Error("Backup exceeds 64 MB.");
 return result;
}
export function readBackup(raw){
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new Error("Invalid project backup.");
 if(raw.format!=="lumee-project-backup")return {project:normalizeProject({...raw,media:{}}),media:{}};
 if(raw.version!==1||!raw.project||typeof raw.project!=="object"||Array.isArray(raw.project)||!raw.media||typeof raw.media!=="object"||Array.isArray(raw.media))throw new Error("Unsupported project backup.");
 const media={};
 for(const [kind,m] of Object.entries(raw.media)){
  if(!Object.hasOwn(MEDIA_TYPES,kind)||!m||!MEDIA_TYPES[kind].includes(m.type))throw new Error("Unsupported attachment type.");
  const blob=new Blob([fromBase64(m.data,MEDIA_LIMITS[kind])],{type:m.type});
  validateMedia(kind,blob);
  media[kind]={blob,name:typeof m.name==="string"?m.name.slice(0,160):kind};
 }
 return {project:normalizeProject({...raw.project,media:{}}),media};
}
