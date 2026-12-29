// Local private native preview only. Deliberately separate from the public build.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {listGithubKristals,inspectGithubKristal,toNavigationPack} from '../shared/kristal-v10.mjs';
import {projectPublicKnowledge} from '../shared/public-knowledge.mjs';
import {projectPublicReading} from '../shared/public-reading.mjs';
import {inspectSite} from './c4-publication-gate.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const sha=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
const bytes=x=>Buffer.from(JSON.stringify(x,null,2)+'\n');
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
export const MODE='federated-native-private-v1';
export function build(run){
 run=fs.realpathSync(run);
 const source=JSON.parse(fs.readFileSync(path.join(run,'FEDERATION-SOURCES.json')));
 check(source.format==='konstellation.light-private-federation-sources/1.0'&&source.visibility==='private-local'&&source.publication_authorized===false&&source.qualification==='NOT_EVALUATED','Private source manifest required');
 const v2=source.topology==='singleton-v2',publicCandidate=v2&&source.audience==='public-candidate';
 if(v2)check(['local-private','public-candidate'].includes(source.audience)&&(!publicCandidate||source.remote_verified===true),'V2 audience/visibility evidence missing');
 const out=path.join(run,'private-site');check(!fs.existsSync(out),'New private site required');
 // No site under a repository. Neither the public source tree nor KU9 is modified.
 for(let p=run;;p=path.dirname(p)){check(!fs.existsSync(path.join(p,'.git')),'Private output must be outside Git');if(path.dirname(p)===p)break;}
 fs.mkdirSync(out);const inventory={},entries=[],seen=new Set();let semantic=0;
 const put=(rel,data)=>{const b=Buffer.isBuffer(data)?data:Buffer.from(data),target=path.join(out,rel);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,b,{flag:'wx'});inventory[rel]={sha256:sha(b),bytes:b.length};};
 for(const h of source.repositories){
  check(/^[\w.-]+$/.test(h.name)&&h.name!=='..'&&h.name!=='.'&&/^Rejean-McCormick\/[\w.-]+$/.test(h.repository)&&h.repository.endsWith('/'+h.name)&&/^[a-f0-9]{40}$/.test(h.commit),'Invalid protected source identity');
  const collection=path.join(run,'sources',h.name),index=JSON.parse(fs.readFileSync(path.join(collection,'kristals/index.json')));
  check(index.index_digest===h.index_digest,'Collection index differs from captured Git');
  if(v2)check(h.members.length===1&&h.name==='kristal-'+h.members[0].slug&&['private','public'].includes(h.visibility)&&
   Array.isArray(h.categories)&&h.categories.every(x=>typeof x==='string'&&/^[a-z0-9][a-z0-9-]*$/.test(x))&&
   ['kristal.github-read-surface/1.0','kristal.github-private-read-surface/1.0'].includes(h.profile)&&
   (!publicCandidate||(h.visibility==='public'&&h.profile==='kristal.github-read-surface/1.0')),'V2 singleton or audience invalid');
  const allowPrivateLimited=v2&&!publicCandidate&&h.profile==='kristal.github-private-read-surface/1.0';
  const members=new Map(h.members.map(x=>[x.slug,x]));const listed=listGithubKristals({directory:collection,allowPrivateLimited},run);
  check(members.size===h.members.length&&listed.length===members.size,'Source member set mismatch');
  for(const item of listed){
   const rec=members.get(item.id);check(rec&&!seen.has(item.id),'Duplicate or missing slug');
   seen.add(item.id);
   const c=inspectGithubKristal({directory:collection,kristal:item.id,maxBytes:128*1024*1024,maxFiles:4096,allowPrivateLimited},run);
   check(c.sync.state_ref===rec.state_ref&&c.sync.surface_digest===rec.surface_digest,'Manifest and source identity mismatch');
   if(v2)check(c.sync.read_surface_format===h.profile,'V2 read profile changed');
   const native=c.privateLimited?null:projectPublicKnowledge(c,collection),pack=toNavigationPack(c,6000),reading=projectPublicReading(c,collection);
   if(v2&&!publicCandidate)reading.status='source-private-documents-unqualified';
   const revision=h.commit; if(native)semantic++;
   const bundle={format:'konstellation.light-navigation/1.0',view_kind:native?'derived-public-knowledge':'derived-hosting-navigation',semantic_authority:false,
    title:item.label,slug:item.id,revision,state_ref:c.sync.state_ref,declared_commitment:c.sync.state_logical_commitment,surface_digest:c.sync.surface_digest,verification:c.checks,
    source:{repository:'https://github.com/'+h.repository,commit:h.commit},
    metrics:{members:c.state.members.length,files:c.files.length,bytes:c.sync.total_bytes},
    nodes:native?native.nodes:pack.entities.map(e=>({id:e.id,kind:e.type,label:e.label,description:e.description})),
    edges:native?native.edges:pack.assertions.map(a=>({from:a.subject,to:a.value,relation:a.relation})),reading,
    ...(native?{knowledge:native.knowledge,relation_labels:native.relation_labels}:{}),
    ...(v2?{hosting_visibility:h.visibility,hosting_categories:h.categories,private_limited:!!c.privateLimited}:{}),publication_authorized:false};
   const data=bytes(bundle),digest=sha(data),rel='data/pack-'+digest.slice(7)+'.json';put(rel,data);
   entries.push({slug:item.id,title:item.label,revision,state_ref:bundle.state_ref,surface_digest:bundle.surface_digest,path:rel,sha256:digest,bytes:data.length,members:bundle.metrics.members,files:bundle.metrics.files,...(v2?{visibility:h.visibility,categories:h.categories,private_limited:!!c.privateLimited}:{})});
  }
 }
 check(entries.length===source.kristals,'Incomplete private catalog');
 entries.sort((a,b)=>Buffer.compare(Buffer.from(a.slug),Buffer.from(b.slug)));
 put('data/catalog.json',bytes({format:'konstellation.light-catalog/1.0',lexical_source:MODE,publication_authorized:false,semantic_authority:false,
   notice:publicCandidate?'LOCAL PUBLIC CANDIDATE — verified public source subset, no publication authorization.':'PRIVATE LOCAL — native read surfaces; no independent qualification, ML6 enrichment or publication authorization.',...(v2?{federation_topology:'singleton-v2',audience:source.audience}:{}),entries}));
 const ui=path.join(root,'light/src');for(const name of ['app.js','graph-core.mjs','profile.mjs','semantic-display.mjs','multilingual-read.mjs','ui-languages.mjs','style.css','visual-v17.css','visual-v19.css','visual-v20.css','visual-v21.css','exploration-v19.mjs'])put(name,fs.readFileSync(path.join(ui,name)));
 let html=fs.readFileSync(path.join(ui,'index.html'),'utf8');
 html=html.replace('</head>','<link rel="stylesheet" href="./federation-private.css" /></head>').replace('<body>','<body><aside class="private-federation-notice" role="status">'+(publicCandidate?'Fédération Kristal V2 — aperçu local des sources publiques vérifiées':v2?'Fédération Kristal V2 — lecture privée locale':'Fédération Kristal — lecture privée locale')+' · Non qualifiée · Publication interdite</aside>');
 const logo=path.join(ui,'assets/logo_k.svg');
 if(fs.existsSync(logo))put('assets/logo_k.svg',fs.readFileSync(logo));
 else html=html.replace(/<link rel="icon"[^>]*assets\/logo_k\.svg[^>]*\/>/g,'').replace(/<img[^>]*src="\.\/assets\/logo_k\.svg"[^>]*\/>/g,'');
 put('index.html',html);put('federation-private.css','.private-federation-notice{background:#193b3c;color:#fff;padding:8px 12px;font:600 13px system-ui;text-align:center}#share,#offline{display:none!important}\n');
 // No sw.js or .nojekyll; no public deployment payload. Existing C4 gate must reject.
 let refused=false;try{inspectSite(out);}catch(e){refused=e.code==='SOURCE_BETA_ONLY';}check(refused,'Private site was not refused by C4');
 fs.writeFileSync(path.join(run,'SITE-INVENTORY.json'),bytes({format:'konstellation.light-private-site-inventory/1.0',publication_authorized:false,files:inventory}),{flag:'wx'});
 fs.writeFileSync(path.join(run,'READING-REPORT.json'),bytes({status:publicCandidate?'PUBLIC_CANDIDATE_LOCAL_PREVIEW_ONLY':'PRIVATE_NATIVE_PREVIEW_ONLY',kristals:entries.length,semantic,documentary:entries.length-semantic,c4:'REFUSED',ml6:'NOT_REBUILT',qualification:'NOT_EVALUATED'}),{flag:'wx'});
 console.log('Private Light: '+entries.length+' Kristals ('+semantic+' semantic, '+(entries.length-semantic)+' documentary); C4 refused.');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){if(process.argv.length!==3)throw Error('Provide exact private generation directory');build(process.argv[2]);}
