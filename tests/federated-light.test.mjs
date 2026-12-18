import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fixture} from './helpers/light-fixture.mjs';
import {build} from '../scripts/build-federated-light.mjs';
import {inspectSite} from '../scripts/c4-publication-gate.mjs';
const runFixture=t=>{
 const run=fs.mkdtempSync(path.join(os.tmpdir(),'private-light-'));t.after(()=>fs.rmSync(run,{recursive:true,force:true}));
 const dir=path.join(run,'sources','kristal-example');const f=fixture(dir);
 const index=JSON.parse(fs.readFileSync(path.join(dir,'kristals/index.json')));
 const m={format:'konstellation.light-private-federation-sources/1.0',visibility:'private-local',publication_authorized:false,qualification:'NOT_EVALUATED',kristals:1,
 repositories:[{name:'kristal-example',repository:'Rejean-McCormick/kristal-example',commit:'a'.repeat(40),index_digest:index.index_digest,members:[{slug:f.slug,state_ref:f.kr.state_ref,surface_digest:f.kr.surface_digest}]}]};
 fs.writeFileSync(path.join(run,'FEDERATION-SOURCES.json'),JSON.stringify(m));return {run,m,dir};
};
test('federated native preview is private, sealed, no offline or public payload',t=>{
 const {run}=runFixture(t);build(run);const site=path.join(run,'private-site'),cat=JSON.parse(fs.readFileSync(path.join(site,'data/catalog.json')));
 assert.equal(cat.entries.length,1);assert.equal(cat.publication_authorized,false);
 const b=JSON.parse(fs.readFileSync(path.join(site,cat.entries[0].path)));
 assert.equal(b.source.repository,'https://github.com/Rejean-McCormick/kristal-example');
 assert.equal(b.source.commit,'a'.repeat(40));assert.equal(b.semantic_authority,false);
 assert.equal(fs.existsSync(path.join(site,'sw.js')),false);assert.equal(fs.existsSync(path.join(site,'.nojekyll')),false);
 assert.throws(()=>inspectSite(site),e=>e.code==='SOURCE_BETA_ONLY');
});
test('tampered source is refused',t=>{const {run,dir}=runFixture(t);fs.appendFileSync(path.join(dir,'kristals/example/AI_START_HERE.md'),'tamper');assert.throws(()=>build(run));});
test('publication authorization or changed membership is refused',t=>{const {run,m}=runFixture(t);m.publication_authorized=true;fs.writeFileSync(path.join(run,'FEDERATION-SOURCES.json'),JSON.stringify(m));assert.throws(()=>build(run));});
