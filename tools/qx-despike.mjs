// Spreads single-frame rotation jumps ("pops") in Qingxiao's baked clips over a few frames.
//
//   node tools/qx-despike.mjs <in.glb> <out.glb> [--dry]
//
// Runs on the uncompressed export (pipelines/blender/qingxiao.py writes qingxiao-anim.glb), before the
// meshopt pass. A key step is a pop when it turns a limb bone at least MIN degrees and RATIO times
// the steps around it: the bake's two-bone IK lets a near-straight knee or elbow swap sides in one
// frame (Dodge_Back's shin: 53 degrees against 6 either side). The jump's excess over the expected
// step is shared out over the SPREAD frames on each side with a smooth ramp, so the pose before and
// after the window is untouched and the clip keeps its timing and its hit frames.
//
// Not touched: the hips, spine, neck and head (a whole-body snap in one frame is a keyed whip: the
// Ephemeral strikes), a limb spike on a frame where the hips also jump (part of that whip), the
// spring, finger and sword bones, and the clips the user approved as they are (KEEP).
//
// A leg spread is checked against the foot: turning a hip, knee or ankle bone moves the foot, and with
// no IK after it a foot standing on the floor would be lifted off it or put through it (Dodge_Counter's
// planted foot went 6 cm under the floor). A leg spread is kept only where every key it changes either
// leaves the ankle and toe within FOOT_SHIFT of where they were or has that foot well off the floor.
import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";

const [src, dst] = process.argv.slice(2);
const dry = process.argv.includes("--dry");
const MIN = 18;
const RATIO = 3;
const SPREAD = 3;
const LIMB = /^(Left|Right)(UpLeg|Leg|Foot|ToeBase|Shoulder|Arm|ForeArm|Hand)$/;
const LEG = /^(Left|Right)(UpLeg|Leg|Foot|ToeBase)$/;
const FOOT_SHIFT = 0.01;
const AIRBORNE = 0.05;
// Ankle and toe joint heights above the sole when she stands (as in projects/studio-demo/content/vfx/stringblade.ts auditPose).
const SOLE = { Left: [0.165, 0.038], Right: [0.145, 0.051] };
const KEEP = new Set(["Idle_Graceful", "Idle_Drawn", "Run_Loop", "Stringblade_1", "Stringblade_2", "Stringblade_3", "Stringblade_4"]);

const buf = readFileSync(src);
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen));
const binStart = 20 + jsonLen + 8;
if (json.extensionsUsed?.includes("EXT_meshopt_compression")) throw new Error("run on the uncompressed export");

const deg = (r) => (r * 180) / Math.PI;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
const angle = (a, b) => deg(2 * Math.acos(Math.min(1, Math.abs(dot(a, b)))));
const mul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const inv = (q) => [-q[0], -q[1], -q[2], q[3]];
const norm = (q) => {
  const l = Math.hypot(...q);
  return q.map((v) => v / l);
};
// Rotation by `t` of the way along q (q taken on the w >= 0 side).
const part = (q, t) => {
  const s = q[3] < 0 ? q.map((v) => -v) : q;
  const half = Math.acos(Math.min(1, s[3]));
  if (half < 1e-6) return [0, 0, 0, 1];
  const k = Math.sin(half * t) / Math.sin(half);
  return [s[0] * k, s[1] * k, s[2] * k, Math.cos(half * t)];
};
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const median = (xs) => {
  const s = xs.filter((x) => x !== undefined).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

function read(acc) {
  const view = json.bufferViews[acc.bufferView];
  if (acc.componentType !== 5126 || (view.byteStride && view.byteStride !== 16)) throw new Error("expected tight float VEC4");
  const off = binStart + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const keys = [];
  for (let k = 0; k < acc.count; k++) keys.push([0, 1, 2, 3].map((c) => buf.readFloatLE(off + (k * 4 + c) * 4)));
  return { keys, write: () => keys.forEach((q, k) => q.forEach((v, c) => buf.writeFloatLE(v, off + (k * 4 + c) * 4))) };
}

// Rest skeleton for forward kinematics (foot checks).
const objs = json.nodes.map((n) => {
  const o = new T.Object3D();
  o.name = n.name;
  if (n.translation) o.position.fromArray(n.translation);
  if (n.rotation) o.quaternion.fromArray(n.rotation);
  if (n.scale) o.scale.fromArray(n.scale);
  return o;
});
json.nodes.forEach((n, i) => (n.children || []).forEach((c) => objs[i].add(objs[c])));
const fkRoot = new T.Object3D();
objs.forEach((o) => !o.parent && fkRoot.add(o));
const rest = objs.map((o) => [o.position.clone(), o.quaternion.clone()]);
const nodeOf = new Map(json.nodes.map((n, i) => [n.name, i]));
const v3 = new T.Vector3();
function readVec(acc) {
  const view = json.bufferViews[acc.bufferView];
  const n = { VEC3: 3, VEC4: 4 }[acc.type];
  const off = binStart + (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const out = [];
  for (let k = 0; k < acc.count; k++) out.push([...Array(n)].map((_, c) => buf.readFloatLE(off + (k * n + c) * 4)));
  return out;
}
// Ankle and toe positions of one side at key j, with `override` keys for one bone.
function feetAt(chans, j, side, bone, override) {
  objs.forEach((o, i) => (o.position.copy(rest[i][0]), o.quaternion.copy(rest[i][1])));
  for (const c of chans) {
    const keys = c.bone === bone && c.path === "rotation" ? override : c.keys;
    const k = keys[Math.min(j, keys.length - 1)];
    if (c.path === "rotation") objs[c.node].quaternion.fromArray(k);
    else objs[c.node].position.fromArray(k);
  }
  fkRoot.updateMatrixWorld(true);
  const ankle = objs[nodeOf.get(side + "Foot")].getWorldPosition(new T.Vector3());
  const toe = objs[nodeOf.get(side + "ToeBase")].getWorldPosition(new T.Vector3());
  return { ankle, toe, sole: Math.min(ankle.y - SOLE[side][0], toe.y - SOLE[side][1]) };
}

const report = [];
for (const anim of json.animations) {
  if (KEEP.has(anim.name)) continue;
  const tracks = new Map();
  for (const ch of anim.channels) {
    if (ch.target.path !== "rotation") continue;
    const sampler = anim.samplers[ch.sampler];
    if ((sampler.interpolation ?? "LINEAR") !== "LINEAR") continue;
    tracks.set(json.nodes[ch.target.node].name, json.accessors[sampler.output]);
  }
  const steps = (keys) => keys.slice(1).map((q, i) => angle(keys[i], q));
  const spikes = (keys) => {
    const s = steps(keys);
    const out = [];
    for (let i = 0; i < s.length; i++) {
      if (s[i] < MIN) continue;
      const m = median([s[i - 2], s[i - 1], s[i + 1], s[i + 2]]);
      if (s[i] > RATIO * Math.max(m, 2)) out.push(i + 1);
    }
    return out;
  };
  // Every rotation and translation channel of the clip (Root's travel left out: in place).
  const chans = anim.channels
    .filter((c) => c.target.path !== "scale" && json.nodes[c.target.node].name !== "Root")
    .map((c) => ({
      node: c.target.node,
      bone: json.nodes[c.target.node].name,
      path: c.target.path,
      keys: readVec(json.accessors[anim.samplers[c.sampler].output]),
    }));
  const hipsJumps = new Set(tracks.has("Hips") ? spikes(read(tracks.get("Hips")).keys) : []);
  for (const [bone, acc] of tracks) {
    if (!LIMB.test(bone)) continue;
    const t = read(acc);
    const q = t.keys;
    const found = spikes(q).filter((k) => !hipsJumps.has(k) && !hipsJumps.has(k - 1) && !hipsJumps.has(k + 1));
    if (!found.length) continue;
    for (const k of found) {
      const before = angle(q[k - 1], q[k]);
      // Expected step: the one before the jump carried on (or none at the first key).
      const pred = k >= 2 ? mul(mul(q[k - 1], inv(q[k - 2])), q[k - 1]) : q[k - 1];
      const excess = norm(mul(q[k], inv(pred)));
      const peak = (keys, a, b) => Math.max(...steps(keys).slice(Math.max(0, a - 1), Math.min(keys.length - 1, b + 1)));
      const was = peak(q, k - SPREAD - 2, k + SPREAD + 2);
      let best = null;
      for (const spread of [2, 3, 4, 5]) {
        const lo = Math.max(0, k - spread);
        const hi = Math.min(q.length, k + spread);
        const n = hi - lo;
        const c = q.map((x) => x.slice());
        for (let j = lo; j < hi; j++) {
          const r = smooth((j - lo + 1) / (n + 1));
          // Keys before the jump turn on toward it, keys after it turn back toward before it.
          c[j] = norm(j < k ? mul(part(excess, r), c[j]) : mul(part(inv(excess), 1 - r), c[j]));
        }
        for (let j = 1; j < c.length; j++) if (dot(c[j - 1], c[j]) < 0) c[j] = c[j].map((v) => -v);
        const got = peak(c, k - SPREAD - 2, k + SPREAD + 2);
        if (LEG.test(bone)) {
          const side = bone.startsWith("Left") ? "Left" : "Right";
          let moved = false;
          for (let j = lo; j < hi && !moved; j++) {
            const was = feetAt(chans, j, side, bone, q);
            const now = feetAt(chans, j, side, bone, c);
            if (Math.min(was.sole, now.sole) > AIRBORNE) continue;
            moved = was.ankle.distanceTo(now.ankle) > FOOT_SHIFT || was.toe.distanceTo(now.toe) > FOOT_SHIFT;
          }
          if (moved) continue;
        }
        if (!best || got < best.got) best = { got, c, spread };
      }
      if (!best) {
        report.push(`${anim.name} ${bone}@${k}: ${before.toFixed(1)} deg, left as keyed (a spread would move the planted foot)`);
        continue;
      }
      if (best.got > was * 0.85) {
        report.push(`${anim.name} ${bone}@${k}: ${before.toFixed(1)} deg, left as keyed (no spread helps: ${best.got.toFixed(1)})`);
        continue;
      }
      best.c.forEach((x, j) => (q[j] = x));
      report.push(`${anim.name} ${bone}@${k}: ${before.toFixed(1)} -> peak ${was.toFixed(1)} -> ${best.got.toFixed(1)} deg (spread ${best.spread})`);
    }
    if (!dry) t.write();
  }
}
console.log(report.join("\n") || "no pops");
console.log(`${report.filter((r) => r.includes("->")).length} of ${report.length} pops spread${dry ? " (dry run, nothing written)" : ""}`);
if (!dry) writeFileSync(dst, buf);
