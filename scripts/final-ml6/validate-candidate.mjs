// Validate additions using the actual existing Light localization validator in the audited candidate.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const [dir,descriptor]=process.argv.slice(2);
const root=fs.realpathSync(dir),manifest=JSON.parse(descriptor);
const must=(x,m)=>{if(!x)throw Error(m)};
const {validateLocalization}=await import(pathToFileURL(path.join(root,'multilingual-read.mjs')).href);
const load=d=>{
 must(/^data\/[a-z0-9-]+-[a-f0-9]{64}\.json$/.test(d.path)&&d.path.endsWith(d.sha256.slice(7)+'.json'),'Invalid descriptor');
 const bytes=fs.readFileSync(path.join(root,d.path));
 must(bytes.length===d.bytes&&'sha256:'+createHash('sha256').update(bytes).digest('hex')===d.sha256,'Descriptor hash mismatch');
 return JSON.parse(bytes);
};
const cat=JSON.parse(fs.readFileSync(path.join(root,'data/catalog.json')));
const idx=load(manifest);
must(idx.format==='light.final-additive/1'&&idx.publication_authorized===false,'Invalid index');
let lexical=0,native=0,cells=0;
for(const [slug,m] of Object.entries(idx.members)){
 const row=cat.entries.find(r=>r.slug===slug);must(row,'Unknown scope');
 const pack=load(row);
 const bound=doc=>must(doc.slug===slug&&doc.revision===pack.revision&&doc.state_ref===pack.state_ref&&doc.surface_digest===pack.surface_digest&&doc.pack_sha256===row.sha256&&doc.publication_authorized===false,'Scope mismatch');
 if(m.native){
   const n=load(m.native);bound(n);
   must(pack.view_kind==='derived-hosting-navigation'&&n.format==='light.final-native/1'&&Array.isArray(n.items)&&Array.isArray(n.assertions),'Invalid native view');native++;
 }
 for(const [lang,d] of Object.entries(m.lexical||{})){
   const add=load(d),base=load(row.localizations[lang]);bound(add);
   must(add.locale===lang&&add.base_sidecar_sha256===row.localizations[lang].sha256&&add.format==='light.final-lexical/1','Locale mismatch');
   const merged={...base,entries:[...base.entries,...add.entries],relations:[...(base.relations||[]),...add.relations]};
   validateLocalization(merged,pack,{reviewed:false});
   lexical++;cells+=add.entries.length+add.relations.length;
 }
}
must(native===50,'Expected 50 native view resources');
console.log(JSON.stringify({native,lexical,cells,validation:'OWNER_VALIDATOR_PASS'}));
