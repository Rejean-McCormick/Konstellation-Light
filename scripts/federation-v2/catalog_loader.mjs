// Public-only reader boundary. This module does not publish, authorize or activate.
// Integration with actual Konstellation Light remains to be reviewed against its source.
const format = "kristal.github-reader-catalog/1.0";
const slugPattern = /^[a-z0-9][a-z0-9-]*$/;
const ownerPattern = /^[A-Za-z0-9][A-Za-z0-9-]*$/;
const oid = /^[0-9a-f]{40}$/;
const sha = /^sha256:[0-9a-f]{64}$/;
const docKeys = ["audience","catalog_digest","count","created_at","format","kristals","owner","remote_checked"];
const rowKeys = ["categories","commit","entrypoint","entrypoint_sha256","repository","slug","state_ref","surface_digest","title","tree","visibility"];
const verifiedRows = new WeakSet();
const isObject = o => o !== null && typeof o === "object" && !Array.isArray(o);
const valid = (r,v) => typeof v==="string" && r.exec(v)?.[0]===v;
function need(test, message) { if (!test) throw new Error(message); }
function keys(o, expected) {
  return isObject(o) && Object.keys(o).sort().join("|") === [...expected].sort().join("|");
}
function canonical(o) {
  if (Array.isArray(o)) return "[" + o.map(canonical).join(",") + "]";
  if (isObject(o)) return "{" + Object.keys(o).sort().map(k=>JSON.stringify(k)+":"+canonical(o[k])).join(",") + "}";
  return JSON.stringify(o);
}
async function digest(bytes) {
  const bin = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return "sha256:" + [...new Uint8Array(bin)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
function validateRow(r,owner) {
  need(keys(r,rowKeys),"Invalid catalog record fields");
  need(valid(slugPattern,r.slug),"Invalid slug");
  need(r.repository===owner+"/kristal-"+r.slug && r.visibility==="public","Invalid/nonpublic reader route");
  need(valid(oid,r.commit) && valid(oid,r.tree),"Invalid Git pins");
  need(valid(sha,r.surface_digest) && valid(sha,r.entrypoint_sha256),"Invalid content pins");
  need(typeof r.state_ref==="string" && r.state_ref.length>0 && typeof r.title==="string" && r.title.length>0,"Invalid reader identity");
  need(r.entrypoint==="kristals/"+r.slug+"/AI_START_HERE.md","Public reader entrypoint is not a full read surface");
  need(Array.isArray(r.categories) && r.categories.every(c=>valid(slugPattern,c)) &&
       r.categories.join("|")===[...new Set(r.categories)].sort().join("|"),"Invalid public categories");
}
// Supply the owner's expected identifier from trusted application configuration.
// The expectedDigest is optional only if the catalog is received from the trusted
// same-origin application deployment. A self-digest alone authenticates no data.
export async function validatePublicCatalog(doc,{expectedOwner,expectedDigest}={}) {
  need(valid(ownerPattern,expectedOwner),"Trusted expected owner is required");
  need(keys(doc,docKeys) && doc.format===format && doc.audience==="public" && doc.owner===expectedOwner &&
       doc.remote_checked===true,"Public catalog required");
  need(typeof doc.created_at==="string" && doc.created_at.length>0,"Invalid creation date");
  need(Array.isArray(doc.kristals) && Number.isSafeInteger(doc.count) && doc.count===doc.kristals.length,"Invalid catalog count");
  need(valid(sha,doc.catalog_digest),"Invalid catalog digest");
  for(const r of doc.kristals) validateRow(r,expectedOwner);
  const slugs=doc.kristals.map(r=>r.slug);
  need(slugs.join("|")===[...new Set(slugs)].sort().join("|"),"Duplicate or unsorted records");
  // Copy before the await to avoid validating a digest and freezing a mutated object.
  const sealed=JSON.parse(JSON.stringify(doc));
  const {catalog_digest,...payload}=sealed;
  const observed=await digest(new TextEncoder().encode(canonical(payload)));
  need(observed===catalog_digest && (expectedDigest===undefined || expectedDigest===catalog_digest),"Catalog digest mismatch");
  for(const row of sealed.kristals){Object.freeze(row.categories);Object.freeze(row);verifiedRows.add(row);}
  Object.freeze(sealed.kristals);
  return Object.freeze(sealed);
}
export async function loadPublicCatalog(url,opts={}) {
  const target=new URL(url,globalThis.location?.href);
  // Anonymous public fetch, no credentials/tokens. Only allow same-origin URLs
  // or a cross-origin URL with an externally trusted exact digest.
  const same=globalThis.location?.origin===target.origin;
  need(target.protocol==="https:" || (same && ["localhost","127.0.0.1"].includes(target.hostname)),"HTTPS required");
  need(same || valid(sha,opts.expectedDigest),"Cross-origin catalog needs a trusted pinned digest");
  const resp=await fetch(target.href,{credentials:"omit",redirect:"error",cache:"no-cache"});
  need(resp.ok,"Catalog unavailable");
  return validatePublicCatalog(await resp.json(),opts);
}
export function entrypointURL(row,expectedOwner) {
  need(valid(ownerPattern,expectedOwner),"Trusted owner is required");
  need(isObject(row) && verifiedRows.has(row),"Use a row returned by the verified catalog");
  validateRow(row,expectedOwner);
  return "https://raw.githubusercontent.com/"+expectedOwner+"/kristal-"+row.slug+"/"+row.commit+"/"+row.entrypoint;
}
// Never render returned content with innerHTML; pass it to the existing safe reader.
// Other member artifacts remain governed by the Kristal manifest and their own hashes.
export async function fetchVerifiedEntrypoint(row,expectedOwner) {
  const url=entrypointURL(row,expectedOwner);
  const resp=await fetch(url,{credentials:"omit",redirect:"error",cache:"default"});
  need(resp.ok,"Pinned public entrypoint unavailable");
  const data=await resp.arrayBuffer();
  need(await digest(data)===row.entrypoint_sha256,"Pinned entrypoint byte mismatch");
  return new TextDecoder("utf-8",{fatal:true}).decode(data);
}
