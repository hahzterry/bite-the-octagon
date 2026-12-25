import {createServer} from "node:http";import {stat,readFile} from "node:fs/promises";import {resolve,extname,sep} from "node:path";import api from "../api/index.js";
const MIME={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json",".webmanifest":"application/manifest+json",".svg":"image/svg+xml",".ttf":"font/ttf",".png":"image/png",".webp":"image/webp",".txt":"text/plain; charset=utf-8",".md":"text/plain; charset=utf-8"};
export function createAppServer({directory=process.argv.includes("--dev")?"public":"dist",apiEnabled=true}={}){
 const root=resolve(directory);return createServer(async(req,res)=>{
 try{const url=new URL(req.url,"http://localhost");if(url.pathname==="/api/index"&&apiEnabled){await api(req,res);return;}
 const path=resolve(root,"."+decodeURIComponent(url.pathname==="/"?"/index.html":url.pathname==="/flyer-maker"||url.pathname==="/flyer-maker/"?"/flyer-maker.html":url.pathname));
 if(!path.startsWith(root+sep)){res.writeHead(403);res.end("Forbidden");return;}
 const s=await stat(path);if(!s.isFile()){res.writeHead(404);res.end("Not found");return;}const body=await readFile(path);res.writeHead(200,{"Content-Type":MIME[extname(path)]||"application/octet-stream","X-Content-Type-Options":"nosniff","Cache-Control":"no-cache"});res.end(body);}
 catch{res.writeHead(404);res.end("Not found");}
 });
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(import.meta.filename)){const port=Number(process.env.PORT||4173);createAppServer().listen(port,"0.0.0.0",()=>console.log("Cut Lumee at http://localhost:"+port));}
