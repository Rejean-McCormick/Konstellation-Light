// Private, loopback only, allow-list sealed by the finishing receipt.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {H,must,raw,verify} from './finish.mjs';
const root=fs.realpathSync(process.argv[2]),site=path.join(root,'private-site');
const port=Number(process.argv[3]??0);
must(Number.isSafeInteger(port)&&(port===0||(port>=1024&&port<=65535)),'Invalid port');
const ib=raw(path.join(root,'SITE-INVENTORY.json')),inv=JSON.parse(ib),receipt=JSON.parse(raw(path.join(root,'FINISH-RECEIPT.json')));
must(receipt.format==='light.finish-r9/1'&&receipt.status==='PRIVATE_CURRENT_CANDIDATE'&&receipt.publication_authorized===false&&receipt.semantic_authority===false&&receipt.gateway_candidate===false&&receipt.inventory_sha256===H(ib),'Private receipt invalid');
verify(site,inv);
const allowed=/^(?:index\.html|[a-zA-Z0-9-]+\.(?:js|mjs|css)|assets\/logo_k\.svg|data\/(?:catalog\.json|(?:pack|lang|c1-references|r6-proof)-[a-f0-9]{64}\.json))$/;
must(Object.keys(inv.files).every(x=>allowed.test(x)&&x!=='sw.js'&&x!=='r7-doc-policy.mjs'),'Forbidden resource in final inventory');
const cat=JSON.parse(raw(path.join(site,'data/catalog.json')));
must(cat.finish_r9===true&&cat.publication_authorized===false&&cat.federated_private===true&&cat.entries.length===receipt.kristals,'Final catalog invalid');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'};
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
let host;
const server=http.createServer((req,res)=>{
 if(!host||req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host)||req.headers['sec-fetch-site']==='cross-site')return res.writeHead(403,headers).end();
 if(!['GET','HEAD'].includes(req.method))return res.writeHead(405,headers).end();
 try{
  const u=new URL(req.url,'http://'+host),rel=u.pathname==='/'?'index.html':u.pathname.slice(1);
  must(u.origin==='http://'+host&&allowed.test(rel)&&Object.hasOwn(inv.files,rel),'Denied');
  const d=inv.files[rel],body=raw(path.join(site,rel));must(body.length===d.bytes&&H(body)===d.sha256,'Resource changed');
  return res.writeHead(200,{...headers,'Content-Type':mime[path.extname(rel)],'Content-Length':body.length}).end(req.method==='HEAD'?undefined:body);
 }catch{return res.writeHead(404,headers).end('Not found')}
});
server.on('error',e=>{console.error('STOP server:',e.code||e.message);process.exitCode=1});
server.listen(port,'127.0.0.1',()=>{host='127.0.0.1:'+server.address().port;console.log('FINISH_READY http://'+host+'/');console.log('Accounting: http://'+host+'/?ui=es&k=accounting&lens=discover');console.log('Governance: http://'+host+'/?ui=en&k=governance&lens=constellation&ids=1&focus=KQ313182390287326370676101')});
