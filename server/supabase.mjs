const env=process.env;
export const serviceDbReady=()=>!!(env.SUPABASE_URL&&env.SUPABASE_SERVICE_ROLE_KEY);
export const dbReady=()=>serviceDbReady()&&!!env.SUPABASE_ANON_KEY;
function url(path){return env.SUPABASE_URL.replace(/\/$/,"")+path;}
async function json(r){const txt=await r.text();let j;try{j=txt?JSON.parse(txt):null;}catch{j=null;}if(!r.ok){console.error("Upstream error",r.status);throw Object.assign(new Error("Database or authentication request failed."),{status:r.status===401?401:502});}return j;}
export async function authenticate(req){
 if(!dbReady())throw Object.assign(new Error("Cloud accounts are not configured."),{status:503});
 const token=String(req.headers.authorization||"").match(/^Bearer (.+)$/i)?.[1];if(!token||token.length>10000)throw Object.assign(new Error("Sign in first."),{status:401});
 const user=await json(await fetch(url("/auth/v1/user"),{headers:{apikey:env.SUPABASE_ANON_KEY,Authorization:"Bearer "+token},signal:AbortSignal.timeout(15000)}));
 if(!user?.id)throw Object.assign(new Error("Invalid session."),{status:401});return user;
}
export async function db(path,{method="GET",body,prefer="return=representation"}={}){
 if(!serviceDbReady())throw Object.assign(new Error("Supabase is not configured."),{status:503});
 return json(await fetch(url("/rest/v1/"+path),{method,headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:"Bearer "+env.SUPABASE_SERVICE_ROLE_KEY,"Content-Type":"application/json",Prefer:prefer},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)}));
}
export const query=(v)=>encodeURIComponent(v);
export const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
