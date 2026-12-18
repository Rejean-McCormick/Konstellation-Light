// Serve only sealed private preview files, loopback and exact host, no API.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
const run=fs.realpathSync(process.argv[2]||'.'),site=path.join(run,'private-site');
const port=Number(process.argv[3]||4181);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid port');
const inv=JSON.parse(fs.readFileSync(path.join(run,'SITE-INVENTORY.json')));
if(inv.format!=='konstellation.light-private-site-inventory/1.0'||inv.publication_authorized!==false)throw Error('Private inventory required');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'};
const allowed=/^(?:index\.html|[a-zA-Z0-9-]+\.(?:js|mjs|css)|assets\/logo_k\.svg|data\/(?:catalog\.json|(?:pack|lang|c1-references)-[a-f0-9]{64}\.json))$/;
function read(rel){
 if(!allowed.test(rel)||!Object.hasOwn(inv.files,rel))throw Error('Denied');
 const f=path.join(site,rel),real=fs.realpathSync(f);
 if(!fs.lstatSync(f).isFile()||fs.lstatSync(f).isSymbolicLink()||path.relative(site,real).split(path.sep).join('/')!==rel)throw Error('Denied');
 const data=fs.readFileSync(f),entry=inv.files[rel];
 if(data.length!==entry.bytes||'sha256:'+createHash('sha256').update(data).digest('hex')!==entry.sha256)throw Error('Changed file');
 return data;
}
for(const rel of Object.keys(inv.files))read(rel);
const cat=JSON.parse(read('data/catalog.json'));
if(cat.publication_authorized!==false||!(cat.lexical_source==='federated-native-private-v1'||(cat.lexical_source==='dik-private-local-candidates-v1'&&cat.federated_private===true)))throw Error('Wrong preview');
if(cat.federated_private===true){
 const report=JSON.parse(fs.readFileSync(path.join(run,'ML6-BINDING-REPORT.json')));
 if(report.status!=='FEDERATED_ML6_EXACT_REUSE'||report.publication_authorized!==false)throw Error('Private ML6 binding report required');
}
const host='127.0.0.1:'+port;
const server=http.createServer((req,res)=>{
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'none'"};
 try{
  if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host)||req.headers['sec-fetch-site']==='cross-site'){res.writeHead(403,headers).end();return;}
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,headers).end();return;}
  const url=new URL(req.url,'http://'+host);if(url.origin!=='http://'+host)throw Error('Denied');
  const rel=url.pathname==='/'?'index.html':url.pathname.slice(1),body=read(rel);
  res.writeHead(200,{...headers,'Content-Type':mime[path.extname(rel)]||'application/octet-stream','Content-Length':body.length}).end(req.method==='HEAD'?undefined:body);
 }catch{res.writeHead(404,headers).end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log('Private federated Light: http://'+host+'/'));
