import {checkLexicalSearch} from './lexical-browser.mjs';
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {createRequire} from 'node:module';
const [rootArg,kon,out,chromiumPath]=process.argv.slice(2);const root=path.resolve(rootArg);
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const need=(v,m)=>{if(!v)throw Error(m)};
const cat=read(path.join(root,'data/catalog.json'));
const files=new Map();for(const n of fs.readdirSync(root)){if(fs.statSync(path.join(root,n)).isFile())files.set('/'+n,path.join(root,n));}
for(const row of cat.entries){files.set('/'+row.path,path.join(root,row.path));for(const d of Object.values(row.localizations||{}))files.set('/'+d.path,path.join(root,d.path));}
files.set('/data/catalog.json',path.join(root,'data/catalog.json'));files.set('/',path.join(root,'index.html'));
if(fs.existsSync(path.join(root,'assets/logo_k.svg')))files.set('/assets/logo_k.svg',path.join(root,'assets/logo_k.svg'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'};
const prefix='/Konstellation-Light';
const server=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');const f=u.pathname.startsWith(prefix+'/')?files.get(u.pathname.slice(prefix.length)):undefined;if(!f||req.method!=='GET'){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}).end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
const report={status:'BLOCKED',runs:[],lexical:[],server:'STATIC_LOOPBACK_ALLOWLIST',page_errors:0,external_requests:0,beta_notice_checked:0,pages_path:prefix+'/'};let browser;
const langs=['fr','en','es','it','fi','de'];
const titles={fr:['Comprendre','Explorer','Sources'],en:['Understand','Explore','Sources'],es:['Comprender','Explorar','Fuentes'],it:['Comprendere','Esplorare','Fonti'],fi:['Ymmärrä','Tutki','Lähteet'],de:['Verstehen','Erkunden','Quellen']};
try{
 const req=createRequire(path.join(path.resolve(kon),'package.json'));
 let pw;for(const name of ['playwright','@playwright/test','playwright-core']){try{pw=req(name);if(pw.chromium)break;}catch{}}
 need(pw?.chromium,'Playwright installed in Konstellation is required');
 for(const opts of chromiumPath?[{executablePath:chromiumPath}]:[{}, {channel:'msedge'}, {channel:'chrome'}]){try{browser=await pw.chromium.launch({headless:true,...opts});break;}catch(e){console.log('Browser unavailable:',String(e).slice(0,300));}}
 need(browser,'Chromium unavailable');await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});const origin='http://127.0.0.1:'+server.address().port;
 const specimens=['biology','accounting'].map(slug=>{const row=cat.entries.find(x=>x.slug===slug);need(row,'Missing '+slug);const b=read(path.join(root,row.path));let n;if(slug==='biology')n=b.nodes.find(x=>x.kind==='notion'&&x.label!==x.id&&!x.technical_identifier);else{const doc=b.reading.documents.find(x=>x.sections?.length)||b.reading.documents[0];n=b.nodes.find(x=>x.kind==='hosted_file'&&x.label===doc.path);}need(n,'No specimen '+slug);return {row,b,n};});
 for(const {row,b,n} of specimens)for(const lang of langs)for(const width of [1440,390]){
  const ctx=await browser.newContext({viewport:{width,height:1000},serviceWorkers:'block'});let errors=[],external=[],requests=[];
  try{
   await ctx.route('**/*',route=>{if(new URL(route.request().url()).origin===origin)return route.continue();external.push(route.request().url());return route.abort();});
   const page=await ctx.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>requests.push(r.url()));
   const url=origin+prefix+'/?'+new URLSearchParams({k:row.slug,r:row.revision,ui:lang,lens:'registry',focus:n.id,ids:'1',lang:'original'});
   await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});
   const root=page.locator('#inspection .ku9-public-summary');await root.waitFor({state:'visible',timeout:30000});
   const notice=page.locator('#konstellation-public-beta-disclosure');need(await notice.isVisible(),'Beta notice hidden');need((await notice.innerText()).includes('Wikidata')&&(await notice.innerText()).includes('127'),'Beta notice incomplete');need(await notice.evaluate(e=>getComputedStyle(e).backgroundColor==='rgb(255, 243, 205)'&&e.scrollWidth<=e.clientWidth+2),'Beta notice style or overflow');report.beta_notice_checked++;
   const tabs=root.getByRole('tab');need(await tabs.count()===3,'Wrong tab count');need(JSON.stringify(await tabs.allTextContents())===JSON.stringify(titles[lang]),'Wrong locale');
   const height=await tabs.evaluateAll(xs=>Math.min(...xs.map(x=>x.getBoundingClientRect().height)));need(height>=36,'Target height below 36: '+height);
   // Wait for the selected inspector and all loading to settle before tab-only interaction.
   await tabs.nth(0).scrollIntoViewIfNeeded();await tabs.nth(0).focus();let count=requests.length;
   for(const [key,index] of [['ArrowRight',1],['ArrowRight',2],['Home',0],['End',2],['ArrowLeft',1],['Home',0]]){
    await page.keyboard.press(key);need(await tabs.nth(index).getAttribute('aria-selected')==='true','Selection failed '+key);
    need(await tabs.nth(index).evaluate(x=>document.activeElement===x),'Focus lost '+key);
    need(await root.locator(`#ku9-public-panel-${index}`).isVisible(),'Active panel hidden');
    need(await root.locator('.ku9-public-panel:not([hidden])').count()===1,'More than one panel visible');
    const overflow=await root.evaluate(x=>x.scrollWidth>x.clientWidth+2);need(!overflow,'Inspector overflow');
   }
   await tabs.nth(2).click();need((await root.locator('#ku9-public-panel-2').innerText()).includes(n.id),'Contextual identity mismatch');need((await root.locator('#ku9-public-panel-2').innerText()).includes(b.surface_digest),'Surface proof missing');
   need(requests.length===count,'Tab-only interaction fetched resources');need(!errors.length&&!external.length,'Unexpected browser error or external request');
   const denied=await page.request.get(origin+prefix+'/api/knowledge/search');need(denied.status()===404,'Private route available');
   report.runs.push({slug:row.slug,locale:lang,width,status:'PASS',min_height:height,keyboard_activations:6,focus_loss:0,no_tab_requests:true});console.log('PASS',row.slug,lang,width,height);
  }finally{report.page_errors+=errors.length;report.external_requests+=external.length;await ctx.close();}
 }
 if(cat.lexical_source==='wikidata-public-cc0-v1'){
  const samples=read(path.join(path.dirname(root),'WIKIDATA/samples.json'));
  for(const lang of langs){const s=samples.find(x=>x.locale===lang&&x.alias);need(s,'No alias witness '+lang);const ctx=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});let errors=[],external=[];
   try{await ctx.route('**/*',route=>new URL(route.request().url()).origin===origin?route.continue():(external.push(route.request().url()),route.abort()));const p=await ctx.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.goto(origin+prefix+'/?'+new URLSearchParams({k:s.slug,r:s.revision,ui:lang,lens:'registry',lang,focus:s.node,ids:'1'}),{waitUntil:'domcontentloaded'});await p.locator('#inspection .ku9-public-summary').waitFor({timeout:30000});
    need(await p.locator('#localization').inputValue()===lang,'Locale not loaded');
    const selector='.ml-search-results .record[data-source-node-id="'+s.node+'"]';
    await checkLexicalSearch(p,selector,s,need);await p.locator('#inspection .ku9-public-summary').waitFor();
    need((await p.locator('#ku9-public-panel-0').innerText()).includes(s.alias),'Alias absent from inspector');await p.locator('#ku9-public-tab-2').click();need((await p.locator('#ku9-public-panel-2').innerText()).includes('wikidata:'),'Wikidata proof missing');need(!errors.length&&!external.length,'Browser errors');report.lexical.push({locale:lang,status:'PASS',label:true,alias:true,provenance:true});console.log('PASS Wikidata',lang);
   }finally{report.page_errors+=errors.length;report.external_requests+=external.length;await ctx.close();}
  }
 }
 need(report.runs.length===24&&(!cat.lexical_source||report.lexical.length===6),'Incomplete coverage');report.status='PASS';
}catch(e){report.error=String(e.stack||e);console.error(report.error);process.exitCode=2;}
finally{if(browser)await browser.close();if(server.listening)await new Promise(r=>server.close(r));fs.writeFileSync(out,JSON.stringify(report,null,2));}
