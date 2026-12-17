import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const asset = (name) => readFileSync("public/assets/" + name);
function glb(name) {
  const data = name === "Rin08G.glb" ? readFileSync("src/golden/" + name) : asset(name);
  assert.equal(data.toString("ascii", 0, 4), "glTF");
  assert.equal(data.readUInt32LE(8), data.length);
  return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
}
const hero = glb("Rin08G.glb");
const clips = JSON.parse(readFileSync("src/golden/motion.json"));
assert.equal(hero.skins.length, 1);
assert.equal(hero.skins[0].joints.length, 93);
assert.deepEqual(hero.animations.map((a) => a.name).sort(), Object.keys(clips).sort());
for (const name of ["J_Bip_C_Head", "J_Bip_R_Hand", "Socket_Chest", "Socket_Hand_R", "EclipseIV"])
  assert(
    hero.nodes.some((n) => n.name === name),
    name,
  );
for (const name of [
  "Held_Ready",
  "Held_Atk_01",
  "Held_Atk_02",
  "Held_Atk_03",
  "Held_Skill_R",
  "Held_Burst",
  "Run",
  "Walk",
  "Dash",
  "DodgeL",
  "DodgeR",
  "DodgeBack",
])
  assert(clips[name], name);
for (const animation of hero.animations) {
  const meta = clips[animation.name];
  assert(meta.duration > 0 && animation.channels.length >= 90, animation.name);
  if (meta.beats) {
    const [wind, start, hit, end] = meta.beats;
    assert(0 < wind && wind < start && start < hit && hit < end && end < meta.duration * 60);
    assert.deepEqual(animation.extras.beats, meta.beats);
  }
}
// Rin04 + W04, the hero the game plays (src/rin04): two skins, every clip with its clock.
{
  const data = readFileSync("src/rin04/Rin04.glb");
  assert.equal(data.toString("ascii", 0, 4), "glTF");
  assert.equal(data.readUInt32LE(8), data.length);
  const rin = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
  const clocks = JSON.parse(readFileSync("src/rin04/clips.json"));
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
  const png = asset("vfx/flipbook_" + file + ".png");
  assert.equal(png.toString("ascii", 1, 4), "PNG");
  assert.equal(png.readUInt32BE(16), 1024);
  assert.equal(png.readUInt32BE(20), 1024);
}
console.log("Combat assets passed", {
  actions: hero.animations.length,
  bones: hero.skins[0].joints.length,
  meshes: kit.meshes.length,
  atlases: 4,
});
