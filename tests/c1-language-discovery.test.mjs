import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {PRIORITY_LANGUAGES,uiText,translateShell} from '../light/src/ui-languages.mjs';
const html=fs.readFileSync(new URL('../light/src/index.html',import.meta.url),'utf8');
const app=fs.readFileSync(new URL('../light/src/app.js',import.meta.url),'utf8');
test('Language remains explicit and accessible in all six interface languages',()=>{
 const label=html.match(/<label class="field-label" for="ui-language">([\s\S]*?)<\/label>/)[1];
 assert.match(label,/<svg[^>]+aria-hidden="true"/);assert.match(label,/<strong lang="en">Language<\/strong>/);assert.match(label,/<span data-ui="ui">/);
 assert.match(app,/option\.lang=option\.value/);assert.match(app,/setAttribute\('aria-label',`Language · \$\{t\('ui'\)\}`\)/);
 for(const l of PRIORITY_LANGUAGES){const span={dataset:{ui:'ui'},textContent:''};const source={textContent:'Language'};translateShell({querySelectorAll:q=>q==='[data-ui]'?[span]:[]},l);assert.equal(source.textContent,'Language');assert.equal(span.textContent,uiText(l,'ui'));}
});
test('local unpinned headings retain original text, ordinary source links disclose missing pin',()=>{
 const body=app.slice(app.indexOf('function sourceAnchor('),app.indexOf('\nfunction drawDiscover('));
 for(const l of PRIORITY_LANGUAGES){const ctx={t:k=>uiText(l,k),publicDocLink:()=>null,element:(tag,cls,text)=>({tag,cls,text})};vm.createContext(ctx);vm.runInContext(body,ctx);assert.equal(vm.runInContext("sourceAnchor('Titre original','README.md',1,{heading:true}).text",ctx),'Titre original');assert.match(vm.runInContext("sourceAnchor('link','README.md').text",ctx),/README\.md/);assert.ok(vm.runInContext("sourceAnchor('link','README.md').text",ctx).includes(uiText(l,'sourceLocal')));}
});
test('source language is not guessed and document UI uses localized categories',()=>{
 for(const l of PRIORITY_LANGUAGES){for(const k of ['originalDocument','docPresentation','docDocumentation','docTests','docData','docOther','footerBrand','railConsultation','docMapPage'])assert.ok(uiText(l,k));}
 assert.match(app,/c1-original-document'.*t\('originalDocument'\)/);assert.match(app,/t\('candidateDocument'\)/);assert.match(app,/docCategoryLabel\(group\.key\)/);assert.equal(uiText('en','footerBrand'),'Explore Kristals');assert.notEqual(uiText('fi','docPresentation'),uiText('fr','docPresentation'));
});
