let config={supabaseUrl:"",supabaseAnonKey:"",stripe:false,r2:false,render:false,ai:false};
let session=null;try{session=JSON.parse(localStorage.getItem("lumee-session")||"null");}catch{}
export async function initCloud(){try{const r=await fetch("/api/index?action=config");if(r.ok)config={...config,...await r.json()};}catch{}return config;}
export const cloudConfig=()=>config;
export const currentSession=()=>session;
function saveSession(s){session=s;try{if(s)localStorage.setItem("lumee-session",JSON.stringify(s));else localStorage.removeItem("lumee-session");}catch{}}
async function auth(path,data){if(!config.supabaseUrl)throw new Error("Supabase is not configured.");const r=await fetch(config.supabaseUrl+"/auth/v1/"+path,{method:"POST",headers:{apikey:config.supabaseAnonKey,"Content-Type":"application/json"},body:JSON.stringify(data)});const j=await r.json();if(!r.ok)throw new Error(j.msg||j.error_description||"Authentication failed");if(j.access_token)saveSession(j);return j;}
export const login=(email,password)=>auth("token?grant_type=password",{email,password});
export const signup=(email,password)=>auth("signup",{email,password});
export function logout(){saveSession(null);}
async function token(){if(!session?.access_token)throw new Error("Sign in first.");if(session.expires_at&&session.expires_at<Date.now()/1000+45){try{await auth("token?grant_type=refresh_token",{refresh_token:session.refresh_token});}catch{logout();throw new Error("Session expired. Sign in again.");}}return session.access_token;}
export async function request(action,body,authRequired=true){const headers={"Content-Type":"application/json"};if(authRequired)headers.Authorization="Bearer "+await token();const r=await fetch("/api/index?action="+encodeURIComponent(action),{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body)});let j;try{j=await r.json();}catch{throw new Error("Cloud API unavailable.");}if(!r.ok)throw new Error(j.error||"Cloud request failed.");return j;}
export async function uploadBlob(blob,kind){const data=await request("sign-upload",{kind,type:blob.type,size:blob.size});const r=await fetch(data.url,{method:"PUT",headers:{"Content-Type":blob.type},body:blob});if(!r.ok)throw new Error("Storage upload failed. Verify R2 bucket CORS.");return data.key;}
export async function signDownloads(keys){return (await request("sign-download",{keys})).urls;}
