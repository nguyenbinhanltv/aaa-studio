// See references/mechanics.md for the world-space trace format.
import { readFileSync } from "node:fs";

const vector = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const distance = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);

function analyze(samples) {
  if (!Array.isArray(samples) || samples.length < 2) throw Error("Need at least two samples");
  const active = new Map(), plants = [];
  const blade = samples[0]?.base !== undefined;
  let peak = null, min = Infinity, max = 0;
  for (const [i,s] of samples.entries()) {
    const prev = samples[i-1];
    const contacts = s?.plants === undefined ? {} : s.plants;
    if (!Number.isFinite(s?.t) || (i && s.t <= prev.t) ||
        !contacts || typeof contacts !== "object" || Array.isArray(contacts))
      throw Error("Invalid time or plants at sample " + i);
    if (blade) {
      if (!vector(s.base) || !vector(s.tip)) throw Error("Invalid weapon at sample " + i);
      const length = distance(s.base, s.tip);
      min = Math.min(min, length);
      max = Math.max(max, length);
      if (i) {
        const speed = distance(s.tip, prev.tip)/(s.t-prev.t);
        if (!peak || speed > peak.mps) peak = { mps: speed, from: i-1, to: i };
      }
    } else if ("base" in s || "tip" in s) throw Error("Inconsistent weapon at sample " + i);
    for (const key of active.keys()) if (!Object.hasOwn(contacts,key)) active.delete(key);
    for (const [label,p] of Object.entries(contacts)) {
      if (!vector(p)) throw Error("Invalid plant at sample " + i);
      if (!active.has(label)) {
        const row = { label, start:i, end:i, driftMm:null, worst:null };
        plants.push(row);
        active.set(label, { origin:p, row });
      } else {
        const { origin, row } = active.get(label);
        row.end = i;
        const drift = 1000*Math.hypot(p[0]-origin[0],p[2]-origin[2]);
        if (row.driftMm === null || drift > row.driftMm) {
          row.driftMm = drift;
          row.worst = i;
        }
      }
    }
  }
  if (!blade && !plants.length) throw Error("No weapon or plant samples");
  return { samples:samples.length, peakTip:peak, lengthMeters:blade ? {min,max} : null, plants };
}

try {
  if (process.argv.length !== 3) throw Error("Usage: node trace.mjs take.json");
  console.log(JSON.stringify(analyze(JSON.parse(readFileSync(process.argv[2],"utf8"))), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
