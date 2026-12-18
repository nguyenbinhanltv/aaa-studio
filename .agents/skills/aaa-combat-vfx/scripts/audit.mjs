import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const id = x => typeof x === "string" && x.trim().length > 0;
const types = new Set(["start","end","cancel","open","close","hit","impact"]);

export function audit({ toleranceMs, events }) {
  if (!Number.isFinite(toleranceMs) || toleranceMs < 0 || !Array.isArray(events) || !events.length)
    throw Error("Provide toleranceMs and a nonempty events array");
  let prev = 0;
  const casts = new Map(), errors = [], delaysMs = [];
  for (const [i,e] of events.entries()) {
    const {ms,cast,type,layer,hit,target} = e;
    if (!Number.isFinite(ms) || ms < prev || !id(cast) || !types.has(type) ||
        (["open","close"].includes(type) && !id(layer)) ||
        (["hit","impact"].includes(type) && (!id(hit) || !id(target))))
      throw Error("Invalid event or time order at index " + i);
    prev = ms;
    const fail = msg => errors.push({i,cast,msg});
    const c = casts.get(cast);
    if (type === "start") {
      if (c) fail("reused cast ID");
      else casts.set(cast,{done:false,layers:new Set(),hits:new Map()});
      continue;
    }
    if (!c) { fail("unknown cast"); continue; }
    if (type === "close") {
      if (!c.layers.delete(layer)) fail("layer not open: "+layer);
      continue;
    }
    if (c.done && type !== "impact") { fail("event after exit"); continue; }
    if (type === "end" || type === "cancel") c.done = true;
    else if (type === "open") {
      if (c.layers.has(layer)) fail("duplicate layer: "+layer);
      c.layers.add(layer);
    } else {
      const key = JSON.stringify([hit,target]);
      const h = c.hits.get(key);
      if (type === "hit") {
        if (h) fail("duplicate hit "+key);
        else c.hits.set(key,{ms,shown:false});
      } else if (!h) fail("unconfirmed impact "+key);
      else if (h.shown) fail("duplicate impact "+key);
      else {
        h.shown = true;
        delaysMs.push(ms-h.ms);
        if (ms-h.ms > toleranceMs) fail("late impact "+key);
      }
    }
  }
  for (const [cast,c] of casts) {
    if (!c.done) errors.push({cast,msg:"missing exit"});
    for (const layer of c.layers) errors.push({cast,msg:"unreleased layer: "+layer});
    for (const [key,h] of c.hits) if (!h.shown) errors.push({cast,msg:"missing impact "+key});
  }
  return {casts:casts.size,delaysMs,errors};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (!process.argv[2]) throw Error("Usage: node audit.mjs trace.json");
    const report = audit(JSON.parse(readFileSync(process.argv[2],"utf8")));
    console.log(JSON.stringify(report,null,2));
    if (report.errors.length) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
