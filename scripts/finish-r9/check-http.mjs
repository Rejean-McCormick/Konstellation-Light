import fs from 'node:fs';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {H,must,raw} from './finish.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(process.argv[2]),site=path.join(root,'private-site');
const inv=JSON.parse(raw(path.join(root,'SITE-INVENTORY.json')));
for(const f of Object.keys(inv.files).filter(x=>/\.(js|mjs)$/.test(x))){
 const r=spawnSync(process.execPath,['--check',path.join(site,f)],{encoding:'utf8',windowsHide:true});must(r.status===0,'Syntax invalid: '+f+' '+r.stderr);
}
const p=spawn(process.execPath,[path.join(here,'serve.mjs'),root,'0'],{stdio:['ignore','pipe','pipe'],windowsHide:true});
try{
 const address=await new Promise((resolve,reject)=>{
  let text='',err='';const timer=setTimeout(()=>reject(Error('Server startup timeout')),120000);
  p.stdout.on('data',b=>{text+=b;const m=/FINISH_READY (http:\/\/127\.0\.0\.1:\d+\/)/.exec(text);if(m){clearTimeout(timer);resolve(m[1])}});
  p.stderr.on('data',b=>err+=b);p.on('error',e=>{clearTimeout(timer);reject(e)});p.on('exit',c=>{clearTimeout(timer);reject(Error('Server stopped '+c+' '+err))});
 });
 const entries=Object.entries(inv.files);
 // Fetch all resources and recompute the exact seals; no private strings logged.
 for(let i=0;i<entries.length;i+=8)await Promise.all(entries.slice(i,i+8).map(async([f,d])=>{
  const r=await fetch(address+f);must(r.ok&&Number(r.headers.get('content-length'))===d.bytes,'HTTP resource missing: '+f);const b=Buffer.from(await r.arrayBuffer());must(b.length===d.bytes&&H(b)===d.sha256,'HTTP seal differs: '+f)
 }));
 for(const f of ['FINISH-RECEIPT.json','SITE-INVENTORY.json','COVERAGE-762.json','sw.js','data/c1-documents-'+'a'.repeat(64)+'.json','data/r7-doc-'+'a'.repeat(64)+'.json'])must((await fetch(address+f)).status===404,'Forbidden path exposed');
 must((await fetch(address,{method:'POST'})).status===405,'Write accepted');
 must((await fetch(address,{headers:{Origin:'https://example.invalid'}})).status===403,'Cross-origin request accepted');
 console.log('PASS HTTP: '+entries.length+' resources sealed, source reports and translations inaccessible, no writes or cross-origin access.');
}finally{p.kill();if(p.exitCode===null&&p.signalCode===null)await once(p,'exit');}
