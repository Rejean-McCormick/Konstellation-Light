import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {createHash} from 'node:crypto';
import {fixture} from './helpers/light-fixture.mjs';
import {build} from '../scripts/build-federated-light.mjs';
import {bindMl6,sameScope,adaptRefs} from '../scripts/bind-federated-ml6.mjs';
import {inspectSite} from '../scripts/c4-publication-gate.mjs';
const hash=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
function setup(t){
 const r=fs.mkdtempSync(path.join(os.tmpdir(),'light-ml6-bind-'));t.after(()=>fs.rmSync(r,{recursive:true,force:true}));
 const native=path.join(r,'native'),dir=path.join(native,'sources','kristal-example');const f=fixture(dir);
 const ix=JSON.parse(fs.readFileSync(path.join(dir,'kristals/index.json')));
 fs.writeFileSync(path.join(native,'FEDERATION-SOURCES.json'),JSON.stringify({format:'konstellation.light-private-federation-sources/1.0',visibility:'private-local',publication_authorized:false,qualification:'NOT_EVALUATED',remote_verified:true,kristals:1,repositories:[{name:'kristal-example',repository:'Rejean-McCormick/kristal-example',commit:'a'.repeat(40),index_digest:ix.index_digest,members:[{slug:f.slug,state_ref:f.kr.state_ref,surface_digest:f.kr.surface_digest}]}]}));
 build(native);
 const nsite=path.join(native,'private-site'),cat=JSON.parse(fs.readFileSync(path.join(nsite,'data/catalog.json'))),row=cat.entries[0],pack=JSON.parse(fs.readFileSync(path.join(nsite,row.path)));
 const old=path.join(r,'old'),out=path.join(r,'new');fs.mkdirSync(path.join(old,'data'),{recursive:true});fs.writeFileSync(path.join(old,'PRIVATE-DO-NOT-PUBLISH.txt'),'private');
 pack.revision='old';pack.source=null;
 const put=(obj,prefix)=>{const b=Buffer.from(JSON.stringify(obj)),h=hash(b),rel='data/'+prefix+'-'+h.slice(7)+'.json';fs.writeFileSync(path.join(old,rel),b);return {path:rel,sha256:h,bytes:b.length};};
 const locale={format:'konstellation.multilingual-read/1.0',authority:'derived_non_authoritative',slug:row.slug,state_ref:row.state_ref,surface_digest:row.surface_digest,locale:'fr',entries:[{node_id:pack.nodes[0].id,label:'Exemple',provenance:{provider:'dik',review_status:'candidate',source_refs:['fixture']}}]};
 Object.assign(row,put(pack,'pack'),{revision:'old',localizations:{fr:put(locale,'lang')}});
 cat.lexical_source='dik-private-local-candidates-v1';const catalog=path.join(old,'data/catalog.json');
 const write=()=>{let b=Buffer.from(JSON.stringify(cat));fs.writeFileSync(catalog,b);return hash(b);};
 const pin=write();return {native,old,out,catalog,pin,cat,write,pack};
}
test('exact scope binds ML6 sidecars and keeps federated provenance, private C4 refusal',t=>{
 const s=setup(t);const before=fs.readFileSync(s.catalog);const res=bindMl6(s.native,s.catalog,s.pin,s.out,{expected:1,hosts:1});
 assert.equal(res.labels,1);const site=path.join(s.out,'private-site'),cat=JSON.parse(fs.readFileSync(path.join(site,'data/catalog.json')));
 assert.equal(cat.federated_private,true);assert.equal(cat.entries[0].revision,'a'.repeat(40));assert.ok(cat.entries[0].localizations.fr);
 assert.deepEqual(fs.readFileSync(s.catalog),before);assert.throws(()=>inspectSite(site),e=>e.code==='SOURCE_BETA_ONLY');
});
test('surface drift fails closed',t=>{const s=setup(t);s.cat.entries[0].surface_digest='sha256:'+'b'.repeat(64);const h=s.write();assert.throws(()=>bindMl6(s.native,s.catalog,h,s.out,{expected:1,hosts:1}),/Surfaces changed/);assert.equal(fs.existsSync(s.out),false);});
test('wrong pin and modified sidecar are refused',t=>{const s=setup(t);assert.throws(()=>bindMl6(s.native,s.catalog,'sha256:'+'0'.repeat(64),s.out,{expected:1,hosts:1}));fs.appendFileSync(path.join(s.old,s.cat.entries[0].localizations.fr.path),'tamper');assert.throws(()=>bindMl6(s.native,s.catalog,s.pin,s.out,{expected:1,hosts:1}),/digest mismatch/);});
test('references are rebound only to exact old pack identity',()=>{
 const old=new Map(),now=new Map(),packs=new Map();const g={format:'light.private-shared-references/1',publication_authorized:false,semantic_authority:false,index_digest:'sha256:'+'1'.repeat(64),groups:[{reference:'Q1',targets:[]}]};
 for(const slug of ['a','b']){const sha='sha256:'+'2'.repeat(64);old.set(slug,{revision:'old',sha256:sha});now.set(slug,{revision:'new',sha256:'sha256:'+'3'.repeat(64)});packs.set(slug,{nodes:[{id:'KQ1',kind:'notion'}]});g.groups[0].targets.push({slug,id:'KQ1',revision:'old',pack_sha256:sha,graph_sha256:sha,crosswalk_sha256:sha,namespace:'fixture'});}
 assert.equal(adaptRefs(g,old,now,packs).groups[0].targets[0].revision,'new');g.groups[0].targets[0].revision='wrong';assert.throws(()=>adaptRefs(g,old,now,packs));
});
