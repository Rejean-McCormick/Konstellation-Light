import test from 'node:test';
import assert from 'node:assert/strict';
import {checkLexicalSearch} from './lexical-browser.mjs';
const need=(v,m)=>assert.ok(v,m);
function fixture(label='Biology') {
 const calls=[];
 const rec={waitFor:async opts=>{assert.equal(opts.state,'visible');calls.push('wait');},locator:s=>{assert.equal(s,'strong');return {innerText:async()=>label};},click:async()=>calls.push('click')};
 const page={locator:s=>s==='#search'?{fill:async t=>calls.push(t)}:{first(){calls.push('first()');return rec;}}};
 return {page,calls};
}
test('real Locator method contract, label and alias each checked then clicked',async()=>{
 const {page,calls}=fixture();await checkLexicalSearch(page,'.record',{label:'Biology',alias:'Life science'},need);
 assert.deepEqual(calls,['first()','Biology','wait','Life science','wait','click']);
});
test('wrong result is rejected before click',async()=>{
 const {page,calls}=fixture('Wrong');await assert.rejects(checkLexicalSearch(page,'.record',{label:'Biology',alias:'Life science'},need),/mismatch/);assert.ok(!calls.includes('click'));
});
