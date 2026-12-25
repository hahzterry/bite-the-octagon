const DB="lumee-motion-flyers-v1";
let connection;
function db(){if(connection)return connection;connection=new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore("projects",{keyPath:"id"});d.createObjectStore("assets");};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return connection;}
async function op(store,mode,fn){const d=await db();return new Promise((resolve,reject)=>{const tx=d.transaction(store,mode);const r=fn(tx.objectStore(store));let value;r.onsuccess=()=>value=r.result;r.onerror=()=>reject(r.error);tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
export const saveLocal=p=>op("projects","readwrite",s=>s.put({...p,updatedAt:Date.now()}));
export const getLocal=id=>op("projects","readonly",s=>s.get(id));
export const listLocal=()=>op("projects","readonly",s=>s.getAll());
export const deleteLocal=id=>op("projects","readwrite",s=>s.delete(id));
export const storeAsset=(key,blob)=>op("assets","readwrite",s=>s.put(blob,key));
export const getAsset=key=>op("assets","readonly",s=>s.get(key));
