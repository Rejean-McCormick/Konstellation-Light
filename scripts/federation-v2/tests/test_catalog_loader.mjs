import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {validatePublicCatalog,entrypointURL,fetchVerifiedEntrypoint,loadPublicCatalog} from "../catalog_loader.mjs";
const fixture=JSON.parse(readFileSync(new URL("./catalog.synthetic.json",import.meta.url),"utf8"));
const expectedOwner=fixture.owner;
const copy=()=>structuredClone(fixture);
function canon(v){
  if(Array.isArray(v))return "["+v.map(canon).join(",")+"]";
  if(v!==null&&typeof v==="object")return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canon(v[k])).join(",")+"}";
  return JSON.stringify(v);
}
function seal(v){
  const {catalog_digest,...body}=v;
  v.catalog_digest="sha256:"+createHash("sha256").update(canon(body)).digest("hex");return v;
}
test("cross-language fixture and immutable commit-pinned URL",async()=>{
  let c=await validatePublicCatalog(copy(),{expectedOwner,expectedDigest:fixture.catalog_digest});
  assert.equal(c.count,1);
  assert(Object.isFrozen(c)&&Object.isFrozen(c.kristals[0]));
  const row=c.kristals[0];
  assert.equal(entrypointURL(row,expectedOwner),"https://raw.githubusercontent.com/"+expectedOwner+"/kristal-math/"+row.commit+"/kristals/math/AI_START_HERE.md");
  assert.throws(()=>entrypointURL(copy().kristals[0],expectedOwner));
  assert.throws(()=>entrypointURL(row,"AnotherOwner"));
});
test("private audience, private item, leaked extra fields, wrong path or limited profile fail even with digest",async()=>{
  for(const mutate of [
    d=>d.audience="local-private",
    d=>d.kristals[0].visibility="private",
    d=>d.registry_digest="sha256:"+"a".repeat(64),
    d=>d.kristals[0].entrypoint="kristals/other/AI_START_HERE.md",
    d=>d.kristals[0].entrypoint="kristals/math/README.md",
    d=>{d.kristals[0].slug="math\n";d.kristals[0].repository=expectedOwner+"/kristal-math\n";d.kristals[0].entrypoint="kristals/math\n/AI_START_HERE.md";},
    d=>d.kristals[0].repository="Attacker/kristal-math",
    d=>d.remote_checked=false,
    d=>{d.kristals.push(structuredClone(d.kristals[0]));d.count++;}
  ]){
    const d=copy();mutate(d);seal(d);
    await assert.rejects(validatePublicCatalog(d,{expectedOwner}));
  }
});
test("digest, expected owner, expected digest are independent checks",async()=>{
  const d=copy();d.kristals[0].title="changed";
  await assert.rejects(validatePublicCatalog(d,{expectedOwner}));
  await assert.rejects(validatePublicCatalog(copy(),{expectedOwner:"Other"}));
  await assert.rejects(validatePublicCatalog(copy(),{expectedOwner,expectedDigest:"sha256:"+"e".repeat(64)}));
});
test("verified byte fetch, no credentials, rejecting mismatched bytes or moved target",async()=>{
  const c=await validatePublicCatalog(copy(),{expectedOwner});
  const prior=globalThis.fetch;
  try {
    globalThis.fetch=async(url,opts)=>{
      assert.equal(url,entrypointURL(c.kristals[0],expectedOwner));
      assert.equal(opts.credentials,"omit");assert.equal(opts.redirect,"error");
      return new Response("Bonjour, Kristal !\r\n",{status:200});
    };
    assert.equal(await fetchVerifiedEntrypoint(c.kristals[0],expectedOwner),"Bonjour, Kristal !\r\n");
    globalThis.fetch=async()=>new Response("wrong",{status:200});
    await assert.rejects(fetchVerifiedEntrypoint(c.kristals[0],expectedOwner));
    globalThis.fetch=async()=>new Response("missing",{status:404});
    await assert.rejects(fetchVerifiedEntrypoint(c.kristals[0],expectedOwner));
  } finally {globalThis.fetch=prior;}
});
test("cross-origin catalog needs independent digest pin",async()=>{
  const oldFetch=globalThis.fetch;
  try{
    globalThis.fetch=async(url,opts)=>{assert.equal(opts.credentials,"omit");return new Response(JSON.stringify(fixture),{status:200})};
    await assert.rejects(loadPublicCatalog("https://example.invalid/catalog.json",{expectedOwner}));
    const c=await loadPublicCatalog("https://example.invalid/catalog.json",{expectedOwner,expectedDigest:fixture.catalog_digest});
    assert.equal(c.count,1);
  } finally {globalThis.fetch=oldFetch;}
});
