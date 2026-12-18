import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const asset = (name) => readFileSync("public/assets/" + name);
function glb(name) {
  const data = name.startsWith("src/") ? readFileSync(name) : asset(name);
  assert.equal(data.toString("ascii", 0, 4), "glTF");
  assert.equal(data.readUInt32LE(8), data.length);
  return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
}
// The 08G travel curves that src/rin04/motion.ts still reads for takes without a root track.
{
  const legacy = JSON.parse(readFileSync("src/rin04/legacy-motion.json"));
  for (const name of ["Walk", "Run", "Dash", "DodgeL", "DodgeR", "DodgeBack", "StepL", "StepR"])
    assert(legacy[name]?.distance || legacy[name]?.path, name);
}
// Rin04 + W04, the hero the game plays (src/rin04): two skins, every clip with its clock.
const rin = glb("src/rin04/Rin04.glb");
const clocks = JSON.parse(readFileSync("src/rin04/clips.json"));
{
  assert.deepEqual(rin.skins.map((s) => s.joints.length), [183, 84]);
  assert.deepEqual(rin.animations.map((a) => a.name).sort(), Object.keys(clocks).sort());
  for (const name of ["J_Bip_C_Head", "J_Bip_R_Hand", "Socket_Chest", "Socket_Hand_R", "Socket_Weapon_Tip", "W04_Eclipse"])
    assert(rin.nodes.some((n) => n.name === name), name);
  for (const name of ["Held_Ready", "Held_Burst", "Walk", "RL", "S", "A1", "A2", "A3", "A4", "A5", "E", "F", "K", "B1", "B2", "B3", "B4", "N", "C", "P", "J", "IN", "R"])
    assert(clocks[name], name);
  for (const [name, c] of Object.entries(clocks))
    assert(c.frames > 1 && c.forward.length === c.frames && c.turn.length === c.frames && c.hits.every((h) => h < c.frames), name);
  assert.equal(clocks.R.hits.length, 17);
  assert.equal(clocks.C.hits[1], 29);
}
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
  actions: rin.animations.length,
  bones: rin.skins[0].joints.length,
  meshes: kit.meshes.length,
  atlases: 4,
});
