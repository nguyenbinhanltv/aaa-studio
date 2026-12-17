import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { audit } from "./audit.mjs";
const sample = JSON.parse(readFileSync(new URL("../assets/trace.json",import.meta.url)));
const run = edit => {
  const trace = structuredClone(sample);
  edit(trace.events);
  return audit(trace);
};
assert.deepEqual(audit(sample),{casts:2,delaysMs:[5],errors:[]});
assert.equal(run(e=>e.splice(2,2)).errors.length,0);
assert.equal(run(e=>e.splice(3,0,{...e[2],target:"other"},{...e[3],target:"other"})).errors.length,0);
for (const [reason,edit] of [
  ["unconfirmed",e=>e.splice(2,1)],
  ["duplicate impact",e=>e.splice(3,0,e[3])],
  ["missing impact",e=>e.splice(3,1)],
  ["late",e=>e[3].ms=138],
  ["unreleased",e=>e.splice(5,1)],
  ["event after exit",e=>e.push({...e[2],ms:400,cast:"b"})],
  ["missing exit",e=>e.pop()]
]) assert(run(edit).errors.some(x=>x.msg.includes(reason)),reason);
assert.throws(()=>run(e=>e.reverse()),/time order/);
console.log("11 synthetic VFX trace checks passed");
