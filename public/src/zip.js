// Minimal standards-compatible ZIP (stored files). PNGs are already compressed.
// No third-party CDN or dependency is needed.
const table=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=(n&1)?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
export function crc32(bytes){let n=0xffffffff;for(const b of bytes)n=table[(n^b)&255]^(n>>>8);return (n^0xffffffff)>>>0;}
function header(size){const bytes=new Uint8Array(size),view=new DataView(bytes.buffer);return {bytes,u16:(o,n)=>view.setUint16(o,n,true),u32:(o,n)=>view.setUint32(o,n,true)};}
export async function createZip(files){
 if(!Array.isArray(files)||!files.length||files.length>100)throw new Error("Invalid ZIP file list.");
 const local=[],central=[],names=new Set();let offset=0,csize=0;
 for(const {name,blob} of files){
  if(typeof name!=="string"||!name||name.includes("/")||name.includes("\\")||name==="."||name===".."||names.has(name))throw new Error("Invalid ZIP entry name.");
  names.add(name);const n=new TextEncoder().encode(name),data=new Uint8Array(await blob.arrayBuffer()),crc=crc32(data);
  if(n.length>65535||data.length>64*1024*1024||offset+data.length>256*1024*1024)throw new Error("ZIP exceeds output bounds.");
  const a=header(30);a.u32(0,0x04034b50);a.u16(4,20);a.u16(6,0x0800);a.u16(12,33);a.u32(14,crc);a.u32(18,data.length);a.u32(22,data.length);a.u16(26,n.length);
  local.push(a.bytes,n,data);
  const b=header(46);b.u32(0,0x02014b50);b.u16(4,20);b.u16(6,20);b.u16(8,0x0800);b.u16(14,33);b.u32(16,crc);b.u32(20,data.length);b.u32(24,data.length);b.u16(28,n.length);b.u32(42,offset);
  central.push(b.bytes,n);offset+=a.bytes.length+n.length+data.length;csize+=b.bytes.length+n.length;
 }
 const e=header(22);e.u32(0,0x06054b50);e.u16(8,files.length);e.u16(10,files.length);e.u32(12,csize);e.u32(16,offset);
 return new Blob([...local,...central,e.bytes],{type:"application/zip"});
}
