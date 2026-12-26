import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { sourceFile } from "../../../tests/lib/package-files.mjs";

const asset = (name) => readFileSync(sourceFile("studio-demo", "public/assets/" + name));
function glb(name) {
  const data = asset(name);
  assert.equal(data.toString("ascii", 0, 4), "glTF");
  assert.equal(data.readUInt32LE(8), data.length);
  return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
}
// The impact kit's meshes and flipbooks.
const kit = glb("vfx/vfx_meshes.glb");
for (const n of [
  "slash_arc_crescent",
  "slash_arc_wide",
  "shockwave_dome",
  "shockwave_ring",
  "rift_shard_cluster",
  "ground_crater_decal",
  "vortex_cone",
]) {
  const mesh = kit.meshes.find((m) => m.name === "vfx_" + n);
  for (const key of ["POSITION", "NORMAL", "TEXCOORD_0", "COLOR_0"])
    assert(key in mesh.primitives[0].attributes);
}
for (const file of ["havoc_ink", "impact_burst", "frequency_arcs", "energy_slash"]) {
  // The game loads the lossless WebP (the PNG sources are in assets/raw/vfx). VP8L header: 14 bits each of width - 1 and height - 1.
  const webp = asset("vfx/flipbook_" + file + ".webp");
  assert.equal(webp.toString("ascii", 8, 16), "WEBPVP8L");
  assert.equal(1 + (webp[21] | ((webp[22] & 0x3f) << 8)), 1024);
  assert.equal(1 + ((webp[22] >> 6) | (webp[23] << 2) | ((webp[24] & 0x0f) << 10)), 1024);
}
console.log("Combat assets passed", {
  meshes: kit.meshes.length,
  atlases: 4,
});
