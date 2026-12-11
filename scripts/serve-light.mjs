#!/usr/bin/env node
// Static local preview only. No API or filesystem browsing.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {readerRoute,isKnowledgeRoute} from '../server/integrations/ku5_private_route.mjs';
import {serveKU6UI,isKU6UI} from '../server/integrations/ku6e_private_ui.mjs';
const root = fs.realpathSync(process.argv[2] ? path.resolve(process.argv[2]) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../light/site'));
const types={'.svg':'image/svg+xml','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8'};
const ku5fRoute=readerRoute('light'); // KU5-F explicit opt-in
const server=http.createServer(async (req,res)=>{
 try {
   const u=new URL(req.url,'http://127.0.0.1');
   if(isKU6UI(u.pathname)) return serveKU6UI(req,res,u.pathname,'light',{root});
   if(isKnowledgeRoute(u.pathname)) {
     const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
     try {const result=await ku5fRoute.handle(req,u.pathname,{root});res.writeHead(200,headers).end(JSON.stringify(result));}
     catch(e){res.writeHead(e.status||503,headers).end(JSON.stringify({error:{code:e.code||'KNOWLEDGE_UNAVAILABLE'}}));}
     return;
   }
   if (req.method!=='GET' && req.method!=='HEAD') { res.writeHead(405).end();return; }
   const pieces=u.pathname.split('/').filter(Boolean);
   if (pieces.some(p=>p==='..' || p==='.' || p.startsWith('.'))) {res.writeHead(400).end();return;}
   const file=path.join(root, ...pieces, ...(pieces.length ? [] : ['index.html']));
   const stat=fs.lstatSync(file);
   if (!stat.isFile() || stat.isSymbolicLink() || !fs.realpathSync(file).startsWith(root+path.sep)) throw Error('not found');
   res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
   if(req.method==='HEAD')res.end();else fs.createReadStream(file).pipe(res);
 }catch{res.writeHead(404).end('Not found');}
});
const port=Number(process.env.PORT || 4177);
server.on('close',()=>ku5fRoute.close()); // KU5-F lifecycle
if(process.env.KOA_KU5F_ENABLE==='1'){
  const stop=()=>server.close(()=>process.exit(0));process.once('SIGINT',stop);process.once('SIGTERM',stop);
}
server.listen(port,'127.0.0.1',()=>console.log(`Light preview http://127.0.0.1:${server.address().port}/`));
export {server as ku5fPreviewServer};
