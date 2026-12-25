import {createHash,createHmac} from "node:crypto";
const env=process.env,hash=s=>createHash("sha256").update(s).digest("hex"),hmac=(key,v)=>createHmac("sha256",key).update(v).digest(),enc=s=>encodeURIComponent(s).replace(/[!'()*]/g,c=>"%"+c.charCodeAt(0).toString(16).toUpperCase());
export function r2Ready(){return !!(env.R2_ACCOUNT_ID&&env.R2_ACCESS_KEY_ID&&env.R2_SECRET_ACCESS_KEY&&env.R2_BUCKET);}
export function signR2(method,key,{expires=900,contentType,now=new Date()}={}){
 if(!r2Ready())throw new Error("R2 storage is not configured.");
 if(!key||key.startsWith("/")||key.split("/").some(x=>!x||x===".."||x==="."))throw new Error("Invalid object key.");
 const host=env.R2_ACCOUNT_ID+".r2.cloudflarestorage.com",path="/"+enc(env.R2_BUCKET)+"/"+key.split("/").map(enc).join("/");
 const stamp=now.toISOString().replace(/[:-]|\.\d{3}/g,""),date=stamp.slice(0,8),scope=date+"/auto/s3/aws4_request";
 const headers=contentType?{"content-type":contentType,host}:{host};const keys=Object.keys(headers).sort(),signed=keys.join(";");
 const query={"X-Amz-Algorithm":"AWS4-HMAC-SHA256","X-Amz-Credential":env.R2_ACCESS_KEY_ID+"/"+scope,"X-Amz-Date":stamp,"X-Amz-Expires":String(expires),"X-Amz-SignedHeaders":signed};
 const qs=Object.keys(query).sort().map(k=>enc(k)+"="+enc(query[k])).join("&"),canonicalHeaders=keys.map(k=>k+":"+headers[k].trim()+"\n").join("");
 const canonical=[method,path,qs,canonicalHeaders,signed,"UNSIGNED-PAYLOAD"].join("\n"),string=["AWS4-HMAC-SHA256",stamp,scope,hash(canonical)].join("\n");
 const signing=hmac(hmac(hmac(hmac("AWS4"+env.R2_SECRET_ACCESS_KEY,date),"auto"),"s3"),"aws4_request");
 return "https://"+host+path+"?"+qs+"&X-Amz-Signature="+hmac(signing,string).toString("hex");
}
