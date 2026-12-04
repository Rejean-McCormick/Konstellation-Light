#!/usr/bin/env node
// Local preview only. No network, Git changes, or publication.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { inspectSite } from './c4-publication-gate.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args=process.argv.slice(2), opts={};
for(let i=0;i<args.length;i+=2){const k=args[i],v=args[i+1];if(!['--out','--collection','--expected-count','--localizations'].includes(k)||!v||v.startsWith('--')||Object.hasOwn(opts,k))throw Error('Usage: node scripts/rebuild-local.mjs --out NEW_DIR [--collection DIR --expected-count 127 [--localizations DIR]]');opts[k]=v;}
if(!opts['--out'])throw Error('--out is required (new directory).');
const out=path.resolve(opts['--out']);
const within=(a,b)=>a===b||b.startsWith(a+path.sep);
if(within(root,out)||within(out,root)||fs.existsSync(out))throw Error('Output must be a new directory outside the Light checkout.');
for(let p=path.dirname(out);;p=path.dirname(p)){if(fs.existsSync(p)&&fs.lstatSync(p).isSymbolicLink())throw Error('Linked output ancestor refused.');if(path.dirname(p)===p)break;}
const input=path.join(root,'light/site'), src=path.join(root,'light/src');
const logo=path.join(src,'assets/logo_k.svg');
const shell=['index.html','app.js','graph-core.mjs','profile.mjs','semantic-display.mjs','multilingual-read.mjs','ui-languages.mjs','style.css','visual-v17.css','visual-v19.css','visual-v20.css','visual-v21.css','exploration-v19.mjs','sw.js'];
function report(site){const c=JSON.parse(fs.readFileSync(path.join(site,'data/catalog.json'),'utf8'));return {count:c.entries.length,localizedKristals:c.entries.filter(e=>Object.keys(e.localizations||{}).length).length,c4:inspectSite(site),logo:fs.existsSync(path.join(site,'assets/logo_k.svg'))};}
if(opts['--collection']){
  const collection=path.resolve(opts['--collection']);
  if(within(collection,out)||within(out,collection))throw Error('Output must not overlap collection.');
  if(!fs.existsSync(logo))throw Error('Restore the official light/src/assets/logo_k.svg before a full rebuild.');
  const count=opts['--expected-count']||'127';
  const buildArgs=[path.join(root,'scripts/preparer-site-web-126.mjs'),'--collection',collection,'--out',out,'--expected-count',count,'--local-only','YES'];
  if(opts['--localizations'])buildArgs.push('--localizations',path.resolve(opts['--localizations']));
  const r=spawnSync(process.execPath,buildArgs,{stdio:'inherit',cwd:root});if(r.error||r.status!==0)throw Error('Full local build failed: '+(r.error?.message||r.status));
}else{
  if(opts['--localizations']||opts['--expected-count'])throw Error('These options require --collection.');
  // Only reuse an ordinary, already integrity-checked catalogue. Do not admit source-only beta packs here.
  inspectSite(input);
  const c=JSON.parse(fs.readFileSync(path.join(input,'data/catalog.json'),'utf8'));
  if(c.lexical_source!==undefined)throw Error('Source-beta catalogue requires its dedicated verification.');
  fs.mkdirSync(path.dirname(out),{recursive:true});
  const temp=fs.mkdtempSync(path.join(path.dirname(out),'.light-local-'));
  try{
    fs.cpSync(path.join(input,'data'),path.join(temp,'data'),{recursive:true,errorOnExist:true,force:false});
    for(const name of shell){const f=path.join(src,name);if(!fs.lstatSync(f).isFile()||fs.lstatSync(f).isSymbolicLink())throw Error('Invalid reader file: '+name);fs.copyFileSync(f,path.join(temp,name));}
    fs.writeFileSync(path.join(temp,'.nojekyll'),'');
    if(fs.existsSync(logo)){if(!fs.lstatSync(logo).isFile()||fs.lstatSync(logo).isSymbolicLink())throw Error('Invalid official logo');fs.mkdirSync(path.join(temp,'assets'));fs.copyFileSync(logo,path.join(temp,'assets/logo_k.svg'));}
    else console.warn('Official logo absent: local preview only; no replacement logo manufactured.');
    const checked=report(temp);if(checked.c4.github_pages_gate!=='BLOCK_REAL_COLLECTION')throw Error('Unexpected C4 gate; preview refused.');
    if(fs.existsSync(out))throw Error('Output already exists.');fs.renameSync(temp,out);
  }finally{if(fs.existsSync(temp))fs.rmSync(temp,{recursive:true,force:true});}
}
console.log(JSON.stringify({mode:opts['--collection']?'full-local-build':'reader-refresh-existing-packs',output:out,...report(out),publication:false},null,2));
console.log('Preview: node scripts/serve-light.mjs '+JSON.stringify(out));
