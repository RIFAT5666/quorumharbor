import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.wasm':'application/wasm','.svg':'image/svg+xml','.png':'image/png','.txt':'text/plain; charset=utf-8','.pdf':'application/pdf'};
export async function serve(port=0, path='dist') {
 const root=resolve(path);
 const server=createServer(async(req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const file=resolve(root,`.${pathname==='/'?'/index.html':pathname}`); if(!file.startsWith(root+sep))return res.writeHead(403).end();const body=await readFile(file);res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"}).end(body);}catch{res.writeHead(404).end();}});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);}); return {server,origin:`http://127.0.0.1:${server.address().port}`};
}
if(process.argv[1] && resolve(process.argv[1])===new URL(import.meta.url).pathname){const {origin}=await serve(Number(process.env.PORT||4173));console.log(origin);}
