// Print the animation tracks in a glTF binary: node, path, key count, first and
// last key. Used to check what Blender exported.   node tools/tracks.mjs <file.glb>
import { readFileSync } from "node:fs";
if (!process.argv[2]) {
  console.error("usage: node tools/tracks.mjs <file.glb>");
  process.exit(1);
}
const file = readFileSync(process.argv[2]);
const jsonLen = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLen).toString());
const bin = file.subarray(20 + jsonLen + 8);
const sizes = { SCALAR: 1, VEC3: 3, VEC4: 4 };
function read(index) {
  const a = gltf.accessors[index],
    view = gltf.bufferViews[a.bufferView],
    n = sizes[a.type],
    at = (view.byteOffset || 0) + (a.byteOffset || 0);
  const row = (i) =>
    Array.from({ length: n }, (_, k) =>
      Number(bin.readFloatLE(at + (i * n + k) * 4).toFixed(3)),
    );
  return { count: a.count, first: row(0), last: row(a.count - 1) };
}
for (const anim of gltf.animations ?? []) {
  console.log(anim.name);
  for (const c of anim.channels) {
    const s = anim.samplers[c.sampler],
      out = read(s.output),
      time = read(s.input);
    console.log(
      "  " + (gltf.nodes[c.target.node].name + "." + c.target.path).padEnd(24),
      String(out.count).padStart(4),
      "keys",
      ("0.." + time.last[0] + "s").padEnd(10),
      JSON.stringify(out.first),
      "->",
      JSON.stringify(out.last),
    );
  }
}
