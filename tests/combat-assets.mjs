import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { flips, rotations } from "../tools/glb-quats.mjs";

const asset = (name) => readFileSync("public/assets/" + name);
function glb(name) {
  const data = asset(name);
  assert.equal(data.toString("ascii", 0, 4), "glTF");
  assert.equal(data.readUInt32LE(8), data.length);
  return JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)));
}
const { clips } = JSON.parse(readFileSync("src/clips.json"));
const events = JSON.parse(asset("anim-events.json"));
const hero = glb("hero.glb");
assert.deepEqual(
  hero.animations.map((a) => a.name).sort(),
  Object.keys(events).sort(),
);
assert.equal(hero.animations.length, 61); // vfx-r47: + Transform_In_Cine (tools/patches/rin-transform-cine.py)
// Every rotation key is on its neighbour's side of the sphere, in the file as
// shipped: packing with meshopt's quaternion filter turns the keys back.
assert.deepEqual(
  Object.entries(flips(await rotations("public/assets/hero.glb"))).filter(
    ([, n]) => n,
  ),
  [],
);
for (const node of hero.nodes)
  for (const x of node.scale ?? []) assert(Math.abs(x - 1) < 1e-4, node.name);
let hits = 0,
  plants = 0;
function normalized(t) {
  assert(Number.isFinite(t) && t >= 0 && t <= 1);
}
for (const [name, info] of Object.entries(clips)) {
  const data = events[name];
  assert.equal(data.duration, info.duration);
  const curve = data.lungeVelocityCurve;
  let travel = 0;
  for (const [i, [t, v]] of curve.entries()) {
    normalized(t);
    if (i) assert(t > curve[i - 1][0]);
    assert(
      Math.abs(travel - (info.root?.forward[i] ?? 0)) < 0.0001,
      name + " root drift",
    );
    travel += (v * info.duration) / (curve.length - 1);
  }
  for (const [side, on, off] of data.footLocks) {
    assert(["fl", "fr"].includes(side));
    normalized(on);
    normalized(off);
    assert(on < off);
    plants++;
  }
  const baked = info.events.filter((e) => e.name === "hit");
  const strikes = data.strikes.filter((e) => e.smearStart !== null);
  assert.equal(baked.length, strikes.length);
  for (const [i, e] of baked.entries()) {
    assert(e.arc?.r > 0 && e.arc.sweep > 0, name + " sweep");
    const strike = strikes[i];
    assert.equal(strike.hitboxActive[0], e.t);
    assert(
      Math.abs((strike.smearEnd - strike.smearStart) * (curve.length - 1) - 2) <
        0.001,
    );
    hits++;
  }
  for (const strike of data.strikes) {
    assert(strike.hitstopMs >= 50 && strike.hitstopMs <= 100);
    const [on, off] = strike.hitboxActive;
    assert(on < off);
    for (const t of [
      on,
      off,
      strike.distortionPulse,
      strike.sfxTrigger,
      strike.vfxSpawn,
      strike.smearStart,
      strike.smearEnd,
    ])
      if (t !== null) normalized(t);
  }
}
const skill = events.Skill_Resonance;
assert.equal(
  Math.round(
    (skill.strikes[1].hitboxActive[0] - skill.strikes[0].hitboxActive[0]) *
      skill.duration *
      1000,
  ),
  120,
);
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
for (const file of [
  "havoc_ink",
  "impact_burst",
  "frequency_arcs",
  "energy_slash",
]) {
  const png = asset("vfx/flipbook_" + file + ".png");
  assert.equal(png.toString("ascii", 1, 4), "PNG");
  assert.equal(png.readUInt32BE(16), 1024);
  assert.equal(png.readUInt32BE(20), 1024);
}
console.log("Combat assets passed", {
  actions: hero.animations.length,
  hits,
  plants,
  meshes: kit.meshes.length,
  atlases: 4,
});
