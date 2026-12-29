import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {fixture} from './helpers/light-fixture.mjs';
import {build} from '../scripts/build-federated-light.mjs';
import {inspectGithubKristal} from '../shared/kristal-v10.mjs';
import {inspectSite} from '../scripts/c4-publication-gate.mjs';
const hash=b=>'sha256:'+createHash('sha256').update(b).digest('hex');
const jcs=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(jcs).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+jcs(x[k])).join(',')+'}';
const full='kristal.github-read-surface/1.0',privateLimited='kristal.github-private-read-surface/1.0';
function setup(t,{publicCandidate=false,visibility='private',limited=false}={}){
 const run=fs.mkdtempSync(path.join(os.tmpdir(),'light-v2-'));t.after(()=>fs.rmSync(run,{recursive:true,force:true}));
 const dir=path.join(run,'sources','kristal-example'),f=fixture(dir,'V2 Example');
 const mp=path.join(dir,f.dir,'.kristal/sync-manifest.json');const ip=path.join(dir,'kristals/index.json');
 const m=JSON.parse(fs.readFileSync(mp)),i=JSON.parse(fs.readFileSync(ip));m.read_surface_format=limited?privateLimited:full;
 if(limited){
  for(const r of m.files)if(r.path!=='state/state-snapshot.json')fs.rmSync(path.join(dir,f.dir,r.path));
  const prose='# Limited Example\n\nA private source document with a long enough paragraph to be rendered safely.';
  fs.writeFileSync(path.join(dir,f.dir,'README.md'),prose);
  m.files=[{path:'README.md',role:'documentation',size:Buffer.byteLength(prose),sha256:hash(prose)},
   {...m.files.find(x=>x.path==='state/state-snapshot.json'),role:'state_snapshot'}];
  m.entrypoint='README.md';m.file_count=m.files.length;m.total_bytes=m.files.reduce((n,r)=>n+r.size,0);
  m.surface_digest=hash(jcs({format:privateLimited,slug:m.slug,state_ref:m.state_ref,state_logical_commitment:m.state_logical_commitment,entrypoint:m.entrypoint,files:m.files,materialization_objects:[]}));
  Object.assign(i.kristals[0],{entrypoint:f.dir+'/README.md',file_count:m.file_count,total_bytes:m.total_bytes,surface_digest:m.surface_digest});
  i.index_digest=hash(jcs({format:i.format,kristals:i.kristals}));
 }
 fs.writeFileSync(mp,JSON.stringify(m));fs.writeFileSync(ip,JSON.stringify(i));
 const source={format:'konstellation.light-private-federation-sources/1.0',visibility:'private-local',publication_authorized:false,qualification:'NOT_EVALUATED',topology:'singleton-v2',audience:publicCandidate?'public-candidate':'local-private',remote_verified:publicCandidate,kristals:1,
 repositories:[{name:'kristal-example',repository:'Rejean-McCormick/kristal-example',commit:'a'.repeat(40),index_digest:i.index_digest,visibility,profile:m.read_surface_format,categories:['demo-category'],members:[{slug:f.slug,state_ref:m.state_ref,surface_digest:m.surface_digest,tree:'b'.repeat(40)}]}]};
 fs.writeFileSync(path.join(run,'FEDERATION-SOURCES.json'),JSON.stringify(source));return {run,dir,f,source};
}
function result(run){const site=path.join(run,'private-site'),catalog=JSON.parse(fs.readFileSync(path.join(site,'data/catalog.json'))),bundle=JSON.parse(fs.readFileSync(path.join(site,catalog.entries[0].path)));return {site,catalog,bundle};}
test('V2 private native graph/read UI preserves route categories and is C4 refused',t=>{
 const {run}=setup(t);build(run);const {catalog,bundle,site}=result(run);
 assert.equal(catalog.audience,'local-private');assert.deepEqual(catalog.entries[0].categories,['demo-category']);
 assert.equal(bundle.source.commit,'a'.repeat(40));assert.equal(bundle.reading.status,'source-private-documents-unqualified');
 assert.equal(bundle.publication_authorized,false);assert.equal(fs.existsSync(path.join(site,'sw.js')),false);
 assert.throws(()=>inspectSite(site),e=>e.code==='SOURCE_BETA_ONLY');
});
test('Public candidate includes only a verified public full-profile route but remains local/C4 refused',t=>{
 const {run}=setup(t,{publicCandidate:true,visibility:'public'});build(run);const {catalog,bundle,site}=result(run);
 assert.equal(catalog.audience,'public-candidate');assert.equal(catalog.entries[0].visibility,'public');
 assert.equal(bundle.reading.status,'source-public-documents-unqualified');assert.throws(()=>inspectSite(site),e=>e.code==='SOURCE_BETA_ONLY');
});
test('Public candidate cannot accidentally build private route or private-limited surface',t=>{
 const a=setup(t,{publicCandidate:true});assert.throws(()=>build(a.run),/singleton or audience/);
 const b=setup(t,{publicCandidate:true,visibility:'public',limited:true});assert.throws(()=>build(b.run),/singleton or audience/);
});
test('Private limited profile remains refused by default public reader, local V2 graph and document excerpt work',t=>{
 const {run,dir}=setup(t,{limited:true});assert.throws(()=>inspectGithubKristal({directory:dir,kristal:'example'},run));
 build(run);const {catalog,bundle}=result(run);assert.equal(catalog.entries[0].private_limited,true);assert.equal(bundle.private_limited,true);
 assert.equal(bundle.view_kind,'derived-hosting-navigation');assert.equal(bundle.reading.overview_path,'README.md');
 assert.equal(bundle.reading.status,'source-private-documents-unqualified');assert.equal(bundle.semantic_authority,false);
});
test('Private limited profile rejects altered files',t=>{
 const {run,dir}=setup(t,{limited:true});fs.appendFileSync(path.join(dir,'kristals/example/README.md'),'tamper');assert.throws(()=>build(run));
});
test('V2 refuses preview directories inside an actual Git ancestor',t=>{
 const {run}=setup(t);fs.mkdirSync(path.join(run,'.git'));assert.throws(()=>build(run),/outside Git/);
});
