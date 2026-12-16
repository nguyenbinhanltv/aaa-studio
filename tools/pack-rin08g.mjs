// Run from the project root. Compact the approved LOD1 without re-encoding mesh data.
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const name = "work/rin03-eclipse08G/Rin03-08G-LOD1";
const data = readFileSync(name + ".glb");
assert.equal(
  createHash("sha256").update(data).digest("hex"),
  JSON.parse(readFileSync(name + ".json")).sha256,
);
const len = data.readUInt32LE(12),
  g = JSON.parse(data.subarray(20, 20 + len)),
  bin = data.subarray(28 + len);
const keep = new Set([
  "Walk",
  "Run",
  "Dash",
  "DodgeL",
  "DodgeR",
  "DodgeBack",
  "StepL",
  "StepR",
  "T01",
  "T07",
  "E01",
  "E09",
  "Held_Ready",
  "Held_Atk_01",
  "Held_Atk_02",
  "Held_Atk_03",
  "Held_Skill_R",
  "Held_Burst",
]);
g.animations = g.animations.filter((a) => keep.has(a.name));
assert.equal(g.animations.length, keep.size);
for (const a of g.animations) {
  const { beats, style, held } = a.extras;
  a.extras = { beats, style, held };
}
const used = [],
  map = new Map();
function use(id) {
  if (!map.has(id)) {
    map.set(id, used.length);
    used.push(g.accessors[id]);
  }
  return map.get(id);
}
for (const a of g.animations)
  for (const s of a.samplers) {
    s.input = use(s.input);
    s.output = use(s.output);
  }
for (const s of g.skins) s.inverseBindMatrices = use(s.inverseBindMatrices);
for (const m of g.meshes)
  for (const p of m.primitives) {
    if (p.indices != null) p.indices = use(p.indices);
    for (const attrs of [p.attributes, ...(p.targets ?? [])])
      for (const k of Object.keys(attrs)) attrs[k] = use(attrs[k]);
  }
g.accessors = used;
const views = [],
  parts = [],
  indices = new Map();
let offset = 0;
function view(x) {
  if (x?.bufferView == null) return;
  const id = x.bufferView;
  if (!indices.has(id)) {
    const v = g.bufferViews[id],
      start = v.byteOffset || 0,
      pad = -v.byteLength & 3;
    indices.set(id, views.length);
    views.push({ ...v, byteOffset: offset });
    parts.push(bin.subarray(start, start + v.byteLength), Buffer.alloc(pad));
    offset += v.byteLength + pad;
  }
  x.bufferView = indices.get(id);
}
for (const a of used) {
  view(a);
  view(a.sparse?.indices);
  view(a.sparse?.values);
}
g.images.forEach(view);
g.bufferViews = views;
g.buffers[0].byteLength = offset;
const json = Buffer.from(JSON.stringify(g)),
  size = (json.length + 3) & ~3;
const header = Buffer.alloc(20 + size + 8, 32);
header.write("glTF");
header.writeUInt32LE(2, 4);
header.writeUInt32LE(header.length + offset, 8);
header.writeUInt32LE(size, 12);
header.write("JSON", 16);
json.copy(header, 20);
header.writeUInt32LE(offset, 20 + size);
header.write("BIN\0", 24 + size);
const out = Buffer.concat([header, ...parts]);
writeFileSync("src/golden/Rin08G.glb", out);
console.log(out.length, "bytes", g.animations.length, "clips");

const report = JSON.parse(readFileSync(name + ".json"));
const clocks = {};
for (const { name: key } of g.animations) {
  const { duration, loop, beats, style, held, end, distance, travelXZ } = report.clips[key];
  const path = travelXZ?.some(([x, z]) => x || z) ? travelXZ : undefined;
  clocks[key] = { duration, loop, beats, style, held, end, distance, path };
}
writeFileSync("src/golden/motion.json", JSON.stringify(clocks, null, 2) + "\n");
