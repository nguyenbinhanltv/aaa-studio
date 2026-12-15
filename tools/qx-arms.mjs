// Qingxiao's arms, done again on the baked export: only the eight arm bones (shoulder, upper arm,
// forearm, hand, both sides) change. Body, legs, fingers, the sword bone, clip lengths and events stay.
//
//   node tools/qx-arms.mjs <in.glb> <out.glb> [--only A,B] [--steps seam,pop,spring,twist]
//
// Runs on the uncompressed export after tools/qx-despike.mjs, before the meshopt pack.
// work/xiao-ref/PLAN-arms.md, steps 1-4A:
//   seam   every clip starts and ends on the arm pose of the clip it joins (the stance poses are the first key
//          of Idle_Graceful, Idle_Drawn, Sword_Flight_Loop, Sword_Glide_Loop and Run_Loop). In between the
//          clip's own arm motion comes back, at a share small enough that easing in and out of it never turns
//          an arm more than RATE deg a frame. Loops (Walk, Fall_Loop) keep their own motion about the stance
//          pose. The left hand stays behind the back in the dodges and hits.
//   pop    an isolated one-frame jump of an arm bone (>= 18 deg and 3x the frames around) is spread over the
//          frames either side, unless the hips jump on that frame too (a whip of the whole body).
//   spring the arms lag behind the chest and are thrown by it: a damped spring on each upper arm driven by
//          the chest's turning and the shoulder's acceleration; the idles breathe. Faded out at both ends
//          of a clip that is not a loop, so the seams stay put.
//   twist  half the hand's twist about the forearm moves onto the forearm (the hand ends where it was in
//          space), so the wrist ring of the skin carries half of it.
// The seven clips the user approved (Idle_Graceful, Idle_Drawn, Run_Loop, Stringblade_1-4) get only the
// spring and the breathing; Stringblade_4 also its pop spread.
import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";

const args = process.argv.slice(2);
const [src, dst] = args;
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const only = opt("--only") ? new Set(opt("--only").split(",")) : null;
const STEPS = new Set((opt("--steps") || "seam,pop,spring,twist,clear").split(","));

const FPS = 60;
const DT = 1 / FPS;
const RATE = 10;
// deg a frame the easing into and out of a clip's own motion may add
const SIDES = ["Left", "Right"];
const PARTS = ["Shoulder", "Arm", "ForeArm", "Hand"];
const ARMS = SIDES.flatMap((s) => PARTS.map((p) => s + p));
const APPROVED = new Set(["Idle_Graceful", "Idle_Drawn", "Run_Loop", "Stringblade_1", "Stringblade_2", "Stringblade_3", "Stringblade_4"]);
const POP_OK = new Set(["Stringblade_4"]);
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
const BURST = 26; // deg a frame an arm bone may turn outside a whip of the whole body
const FLIP = rad(22); // the most the hand's roll about the forearm may change in a frame

// ------------------------------------------------------------------ glb in
const buf = readFileSync(src);
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
if (json.extensionsUsed?.includes("EXT_meshopt_compression")) throw new Error("run on the uncompressed export");
const binLen = buf.readUInt32LE(20 + jsonLen);
const bin = buf.subarray(20 + jsonLen + 8, 20 + jsonLen + 8 + binLen);
const floats = (i) => {
  const a = json.accessors[i], v = json.bufferViews[a.bufferView];
  const n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
  const off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const stride = v.byteStride ?? n * 4;
  const out = [];
  for (let k = 0; k < a.count; k++) {
    const row = [];
    for (let c = 0; c < n; c++) row.push(bin.readFloatLE(off + k * stride + c * 4));
    out.push(row);
  }
  return out;
};

const nodes = json.nodes;
const idx = new Map(nodes.map((n, i) => [n.name, i]));
const parent = new Array(nodes.length).fill(-1);
nodes.forEach((n, i) => (n.children || []).forEach((c) => (parent[c] = i)));
const restT = nodes.map((n) => new T.Vector3().fromArray(n.translation || [0, 0, 0]));
const restR = nodes.map((n) => new T.Quaternion().fromArray(n.rotation || [0, 0, 0, 1]));
const restS = nodes.map((n) => new T.Vector3().fromArray(n.scale || [1, 1, 1]));
// The nodes from the scene root down to the hands: what the arm pose depends on.
const need = new Set();
for (const n of [...ARMS, "Hips", "Spine2", "Neck"]) for (let i = idx.get(n); i >= 0; i = parent[i]) need.add(i);
const order = [...need].sort((a, b) => depth(a) - depth(b));
function depth(i) {
  let d = 0;
  for (let j = parent[i]; j >= 0; j = parent[j]) d++;
  return d;
}

// ------------------------------------------------------------------ sampling a clip at 60 fps
function sampler(anim, s, path) {
  const times = floats(anim.samplers[s].input).map((r) => r[0]);
  const vals = floats(anim.samplers[s].output);
  const interp = anim.samplers[s].interpolation || "LINEAR";
  return (t) => {
    let k = 0;
    while (k + 1 < times.length && times[k + 1] <= t + 1e-6) k++;
    if (interp === "STEP" || k + 1 >= times.length || t <= times[0]) return vals[k];
    const u = (t - times[k]) / (times[k + 1] - times[k]);
    if (path === "rotation") {
      const a = new T.Quaternion().fromArray(vals[k]), b = new T.Quaternion().fromArray(vals[k + 1]);
      return a.slerp(b, u).toArray();
    }
    return vals[k].map((x, c) => x + (vals[k + 1][c] - x) * u);
  };
}

function loadClip(anim) {
  let dur = 0;
  for (const c of anim.channels) dur = Math.max(dur, json.accessors[anim.samplers[c.sampler].input].max[0]);
  const N = Math.round(dur * FPS);
  const tr = new Map(); // node -> {rotation:[], translation:[], scale:[]}
  for (const c of anim.channels) {
    if (!need.has(c.target.node)) continue;
    const f = sampler(anim, c.sampler, c.target.path);
    const rows = [];
    for (let k = 0; k <= N; k++) rows.push(f(Math.min(dur, k * DT)));
    if (!tr.has(c.target.node)) tr.set(c.target.node, {});
    tr.get(c.target.node)[c.target.path] = rows;
  }
  const q = {};
  for (const b of ARMS) {
    const r = tr.get(idx.get(b))?.rotation;
    q[b] = Array.from({ length: N + 1 }, (_, k) => new T.Quaternion().fromArray(r ? r[k] : restR[idx.get(b)].toArray()));
  }
  return { anim, name: anim.name, dur, N, tr, q, loop: false };
}

// World transforms of the nodes in `need` at frame k, with the arm bones taken from clip.q.
function fk(clip, k) {
  const W = new Map();
  const m = new T.Matrix4(), tq = new T.Quaternion(), tv = new T.Vector3(), ts = new T.Vector3();
  for (const i of order) {
    const t = clip.tr.get(i) || {};
    tv.copy(restT[i]);
    if (t.translation) tv.fromArray(t.translation[k]);
    tq.copy(restR[i]);
    if (t.rotation) tq.fromArray(t.rotation[k]);
    const name = nodes[i].name;
    if (clip.q[name]) tq.copy(clip.q[name][k]);
    ts.copy(restS[i]);
    if (t.scale) ts.fromArray(t.scale[k]);
    m.compose(tv, tq, ts);
    W.set(i, parent[i] >= 0 && W.has(parent[i]) ? W.get(parent[i]).clone().multiply(m) : m.clone());
  }
  return W;
}
const rotOf = (M) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(M));
const posOf = (M) => new T.Vector3().setFromMatrixPosition(M);

// ------------------------------------------------------------------ load
const clips = new Map();
for (const a of json.animations) clips.set(a.name, loadClip(a));
const LOOPS = ["Idle_Graceful", "Idle_Drawn", "Run_Loop", "Sprint_Loop", "Walk", "Fall_Loop", "Sword_Flight_Loop", "Sword_Glide_Loop"];
for (const l of LOOPS) if (clips.has(l)) clips.get(l).loop = true;

// Stance poses: the first key of each, per side, from the export as it came.
const first = (name) => Object.fromEntries(ARMS.map((b) => [b, clips.get(name).q[b][0].clone()]));
const SH = first("Idle_Graceful"), DR = first("Idle_Drawn"), FL = first("Sword_Flight_Loop");
const GL = first("Sword_Glide_Loop"), RL = first("Run_Loop");
// Between the two stances: a dodge or a hit can come from either, so its right arm starts and ends halfway.
const MID = Object.fromEntries(ARMS.map((b) => [b, b.startsWith("Right") ? SH[b].clone().slerp(DR[b], 0.5) : SH[b].clone()]));
const side = (pose, s) => Object.fromEntries(PARTS.map((p) => [s + p, pose[s + p]]));

// What each clip joins. in/out: the arm pose at its ends (null: as it is). back: the left hand held behind
// the back for the whole clip. rebase: a loop keeps its own motion about a stance, at that share per side.
const CFG = {
  Run_Start: { in: MID, out: RL },
  Run_Stop: { in: RL, out: SH },
  Turn_Pivot_180: { out: RL },
  Walk: { rebase: SH, share: { Left: 0.2, Right: 0.8 } },
  Jump: { in: MID, out: DR },
  Fall_Loop: { rebase: DR, share: { Left: 0.15, Right: 0.4 } },
  Land_Soft: { in: DR, out: SH },
  Dodge_Back: { in: MID, out: MID, back: true, kick: 1.6 },
  Dodge_Left: { in: MID, out: MID, back: true, kick: 1.6 },
  Dodge_Right: { in: MID, out: MID, back: true, kick: 1.6 },
  Dodge_Ground: { in: MID, out: MID, back: true, kick: 1.6 },
  Hit_React: { in: MID, out: MID, back: true, kick: 1.6 },
  Air_Hit_React: { in: DR, out: DR, back: true, kick: 1.6 },
  Sword_Dodge: { in: FL, out: FL, back: true, kick: 1.6 },
  Sword_Flight_Takeoff: { in: MID, out: FL },
  Sword_Flight_Land: { in: FL, out: SH },
  Sword_Glide_Start: { in: FL, out: GL },
  Sword_Glide_Stop: { in: GL, out: FL },
  Victory_Sheathe: { in: DR, out: SH },
  Outro_Depart: { in: SH },
};
const MOCAP = new Set(["Walk", "Jump", "Fall_Loop", "Land_Soft", "Sword_Flight_Takeoff", "Sword_Flight_Land", "Sword_Glide_Start",
  "Sword_Glide_Stop", "Victory_Sheathe", "Outro_Depart"]);
// deg the upper arm lifts on each breath (the forearm 0.7 of it), and breaths per lap of the loop.
const BREATHE = { Idle_Graceful: [3.0, 1], Idle_Drawn: [5.0, 1], Sword_Flight_Loop: [5.4, 1], Sword_Glide_Loop: [2.5, 2] };

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const log = [];

// ------------------------------------------------------------------ step 1: seams
function seam(c) {
  const cfg = CFG[c.name];
  if (!cfg || APPROVED.has(c.name)) return;
  const N = c.N;
  for (const s of SIDES) {
    const bones = PARTS.map((p) => s + p);
    if (cfg.rebase) {
      const sh = cfg.share[s];
      for (const b of bones) {
        const q0inv = c.q[b][0].clone().invert();
        c.q[b] = c.q[b].map((q) => cfg.rebase[b].clone().multiply(new T.Quaternion().slerp(q0inv.clone().multiply(q), sh)));
      }
      log.push(`${c.name} ${s[0]} rebased, share ${sh}`);
      continue;
    }
    if (cfg.back && s === "Left") {
      for (const b of bones) c.q[b] = c.q[b].map(() => SH[b].clone());
      log.push(`${c.name} L behind the back`);
      continue;
    }
    const A = cfg.in || null, B = cfg.out || null;
    if (!A && !B) continue;
    // The stance path: from the pose it starts on to the one it ends on.
    const path = (b, k) => {
      const a = A ? A[b] : c.q[b][0], z = B ? B[b] : c.q[b][N];
      return a.clone().slerp(z, smooth(k / N));
    };
    // How far the clip's own pose is from that path near each end decides how slow the ease must be.
    const far = (k0, k1) => Math.max(...bones.flatMap((b) => Array.from({ length: k1 - k0 + 1 }, (_, i) => deg(c.q[b][k0 + i].angleTo(path(b, k0 + i))))));
    const cap = Math.max(4, Math.floor(N * 0.45));
    let Lin = 0, Lout = 0, share = 1;
    if (A) {
      const d = far(0, Math.min(N, 24));
      Lin = Math.min(cap, Math.max(6, Math.ceil((1.5 * d) / RATE)));
      share = Math.min(share, (RATE * Lin) / (1.5 * Math.max(d, 1e-3)));
    }
    if (B) {
      const d = far(Math.max(0, N - 24), N);
      Lout = Math.min(cap, Math.max(6, Math.ceil((1.5 * d) / RATE)));
      share = Math.min(share, (RATE * Lout) / (1.5 * Math.max(d, 1e-3)));
    }
    share = Math.min(1, share);
    for (const b of bones) {
      const own = c.q[b].map((q) => q.clone());
      c.q[b] = own.map((q, k) => {
        const wi = A ? smooth(k / Lin) : 1, wo = B ? smooth((N - k) / Lout) : 1;
        return path(b, k).slerp(q, share * Math.min(wi, wo));
      });
    }
    log.push(`${c.name} ${s[0]} ends set, ease ${Lin}/${Lout} frames, own motion ${(share * 100).toFixed(0)}%`);
  }
}

// ------------------------------------------------------------------ step 3: pops
function pops(c) {
  if (APPROVED.has(c.name) && !POP_OK.has(c.name)) return;
  const N = c.N;
  const hipsR = c.tr.get(idx.get("Hips"))?.rotation;
  const hipStep = (k) => (hipsR && k > 0 && k <= N ? deg(new T.Quaternion().fromArray(hipsR[k]).angleTo(new T.Quaternion().fromArray(hipsR[k - 1]))) : 0);
  const med = (xs) => (xs.sort((a, b) => a - b), xs[Math.floor(xs.length / 2)] ?? 0);
  const whip = (k) => hipStep(k) >= 6 && hipStep(k) >= 3 * Math.max(med([hipStep(k - 2), hipStep(k - 1), hipStep(k + 1), hipStep(k + 2)]), 0.5);
  const steps = (q) => q.map((x, k) => (k ? deg(x.angleTo(q[k - 1])) : 0));
  // The keys from a to z follow the same path, evenly spaced along it.
  const spread = (q, a, z) => {
    const seg = [];
    let total = 0;
    for (let j = a + 1; j <= z; j++) seg.push((total += q[j].angleTo(q[j - 1])));
    const keys = q.slice(a, z + 1).map((x) => x.clone());
    const at = (dist) => {
      let j = 0;
      while (j < seg.length - 1 && seg[j] < dist) j++;
      const lo = j ? seg[j - 1] : 0, hi = seg[j];
      return keys[j].clone().slerp(keys[j + 1], hi > lo ? (dist - lo) / (hi - lo) : 0);
    };
    const out = q.map((x) => x.clone());
    for (let j = a + 1; j < z; j++) out[j] = at((total * (j - a)) / (z - a));
    return out;
  };
  for (const b of ARMS) {
    const skip = new Set();
    for (let pass = 0; pass < 40; pass++) {
      const q = c.q[b];
      const st = steps(q);
      // The worst frame that is a pop (18 deg and 3x the frames around) or a burst (over BURST).
      let k = -1, worst = 0;
      for (let j = 3; j <= N - 2; j++) {
        if (skip.has(j)) continue;
        const m = Math.max(med([st[j - 2], st[j - 1], st[j + 1], st[j + 2]].filter((x) => x !== undefined)), 2);
        const bad = (st[j] >= 18 && st[j] >= 3 * m) || st[j] > BURST;
        if (bad && st[j] > worst) (worst = st[j]), (k = j);
      }
      if (k < 0) break;
      if (whip(k)) {
        skip.add(k);
        continue;
      }
      // The smallest window around it that brings the steps in it under BURST, 4 to 10 frames each side.
      let best = null;
      for (let w = 4; w <= 10; w++) {
        const a = Math.max(2, k - w), z = Math.min(N - 2, k + w - 1);
        if (z - a < 3) continue;
        const out = spread(q, a, z);
        const peak = Math.max(...steps(out).slice(a, z + 2));
        if (!best || peak < best.peak - 0.5) best = { out, peak, a, z };
        if (peak <= BURST) break;
      }
      if (!best || best.peak > worst * 0.92) {
        skip.add(k);
        continue;
      }
      c.q[b] = best.out;
      log.push(`${c.name} ${b} ${worst.toFixed(1)} deg at ${k} spread over ${best.a}-${best.z} (now ${best.peak.toFixed(1)})`);
    }
  }
}

// ------------------------------------------------------------------ step 2: spring and breathing
const K = (2 * Math.PI * 2.0) ** 2; // 2 Hz
const C = 2 * 0.42 * Math.sqrt(K);
const LIM = rad(12);
const DRIVE = 45; // rad/s^2: a whole-body snap in one frame would otherwise throw the arm in one frame too
function spring(c) {
  const N = c.N, laps = c.loop ? 3 : 1;
  const L = c.name;
  // An attack keys its arms itself: the spring only adds a little overlap there.
  const attack = !c.loop && !MOCAP.has(L) && !CFG[L];
  const gain = { Left: attack ? 0.65 : 1.0, Right: MOCAP.has(L) ? 0.4 : attack ? 0.35 : 0.45 };
  const kick = CFG[L]?.kick || 1;
  // Per frame: chest turn, shoulder positions, arm direction (chest space).
  const ch = [], sh = { Left: [], Right: [] }, dir = { Left: [], Right: [] }, fwd = [], up = [];
  for (let k = 0; k <= N; k++) {
    const W = fk(c, k);
    const Cq = rotOf(W.get(idx.get("Spine2")));
    ch.push(Cq);
    const inv = Cq.clone().invert();
    for (const s of SIDES) {
      const p = posOf(W.get(idx.get(s + "Arm")));
      sh[s].push(p);
      dir[s].push(posOf(W.get(idx.get(s + "Hand"))).sub(p).normalize().applyQuaternion(inv));
    }
    const lat = posOf(W.get(idx.get("RightArm"))).sub(posOf(W.get(idx.get("LeftArm")))).normalize().applyQuaternion(inv);
    const u = posOf(W.get(idx.get("Neck"))).sub(posOf(W.get(idx.get("Spine2")))).normalize().applyQuaternion(inv);
    up.push(u);
    fwd.push(new T.Vector3().crossVectors(u, lat).normalize());
  }
  const at = (arr, k) => arr[c.loop ? ((k % N) + N) % N : Math.max(0, Math.min(N, k))];
  const omega = (k) => {
    const d = at(ch, k - 1).clone().invert().multiply(at(ch, k));
    if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
    const ang = 2 * Math.acos(Math.min(1, d.w));
    const s = Math.sqrt(Math.max(1e-12, 1 - d.w * d.w));
    return new T.Vector3(d.x / s, d.y / s, d.z / s).multiplyScalar(ang / DT);
  };
  for (const s of SIDES) {
    const th = new T.Vector3(), v = new T.Vector3();
    const out = new Array(N + 1);
    const total = laps * N + (c.loop ? 0 : 1);
    for (let i = 0; i < total; i++) {
      const k = c.loop ? i % N : i;
      const alpha = omega(k + 1).sub(omega(k)).divideScalar(DT); // chest angular acceleration, chest space
      const acc = at(sh[s], k + 1).clone().add(at(sh[s], k - 1)).sub(at(sh[s], k).clone().multiplyScalar(2)).divideScalar(DT * DT);
      if (!c.loop && (k === 0 || k === N)) acc.set(0, 0, 0);
      acc.applyQuaternion(at(ch, k).clone().invert());
      const drive = alpha.multiplyScalar(-0.6).add(new T.Vector3().crossVectors(at(dir[s], k), acc.negate()).multiplyScalar(1.5 / 0.55 * 0.5));
      drive.multiplyScalar(gain[s] * kick);
      if (drive.length() > DRIVE * kick) drive.setLength(DRIVE * kick);
      for (let sub = 0; sub < 4; sub++) {
        const a = drive.clone().sub(th.clone().multiplyScalar(K)).sub(v.clone().multiplyScalar(C));
        v.addScaledVector(a, DT / 4);
        th.addScaledVector(v, DT / 4);
      }
      if (i >= total - (c.loop ? N : N + 1)) out[k] = th.clone();
    }
    if (c.loop) {
      out[N] = out[0].clone();
      // Close the lap: the little that is left between its two ends spread over it.
      const d = out[N - 1].clone().sub(out[0]);
      for (let k = 0; k < N; k++) out[k].addScaledVector(d, -k / N + 0.0);
      out[N] = out[0].clone();
    }
    const fade = (k) => (c.loop ? 1 : smooth(k / 6) * smooth((N - k) / 8));
    let peak = 0;
    const [breathe, breaths] = BREATHE[L] || [0, 1];
    // Which way about her forward axis lifts this arm out to the side.
    const lift = Math.sign(new T.Vector3().crossVectors(fwd[0], dir[s][0]).dot(up[0])) || 1;
    for (let k = 0; k <= N; k++) {
      const t = out[k].clone();
      const m = t.length();
      if (m > 1e-9) t.multiplyScalar((LIM * Math.tanh(m / LIM)) / m);
      t.multiplyScalar(fade(k));
      peak = Math.max(peak, t.length());
      let off = new T.Quaternion().setFromAxisAngle(t.length() > 1e-9 ? t.clone().normalize() : new T.Vector3(1, 0, 0), t.length());
      const b = breathe ? rad(breathe) * 0.5 * (1 - Math.cos((2 * Math.PI * breaths * k) / N)) : 0;
      if (b) off = new T.Quaternion().setFromAxisAngle(fwd[k], lift * b).multiply(off);
      // Arm local' = P^-1 (C off C^-1) P local, P the shoulder bone's world turn.
      let W = fk(c, k);
      const P = rotOf(W.get(idx.get(s + "Shoulder")));
      const Rw = ch[k].clone().multiply(off).multiply(ch[k].clone().invert());
      c.q[s + "Arm"][k] = P.clone().invert().multiply(Rw).multiply(P).multiply(c.q[s + "Arm"][k]);
      if (b) {
        // The forearm lifts with the breath too, a little less.
        W = fk(c, k);
        const Pf = rotOf(W.get(idx.get(s + "Arm")));
        const lf = new T.Quaternion().setFromAxisAngle(fwd[k].clone().applyQuaternion(ch[k]), lift * b * 0.7);
        c.q[s + "ForeArm"][k] = Pf.clone().invert().multiply(lf).multiply(Pf).multiply(c.q[s + "ForeArm"][k]);
      }
    }
    c.springPeak = { ...(c.springPeak || {}), [s]: +deg(peak).toFixed(1) };
  }
}

// ------------------------------------------------------------------ step 5: out of the body
// A hand or elbow closer than INSIDE to the hips-neck line is inside her (work/kit/qxarms.mjs counts it).
// The upper arm turns about the shoulder just enough to bring it out to CLEAR, and the turns are blurred
// over the frames around, so the arm goes round her instead of through her.
const INSIDE = 0.115, CLEAR = 0.125;
function clear(c) {
  if (APPROVED.has(c.name)) return;
  const N = c.N;
  for (const s of SIDES) {
    const fix = [];
    let any = false;
    for (let k = 0; k <= N; k++) {
      const W = fk(c, k);
      const hips = posOf(W.get(idx.get("Hips"))), neck = posOf(W.get(idx.get("Neck")));
      const sh = posOf(W.get(idx.get(s + "Arm")));
      let turn = new T.Quaternion();
      for (const j of ["Hand", "ForeArm"]) {
        const p = posOf(W.get(idx.get(s + j))).sub(sh).applyQuaternion(turn).add(sh);
        const ab = neck.clone().sub(hips);
        const u = Math.max(0, Math.min(1, p.clone().sub(hips).dot(ab) / ab.lengthSq()));
        const near = hips.clone().addScaledVector(ab, u);
        const off = p.clone().sub(near);
        const d = off.length();
        if (d >= INSIDE) continue;
        // Out from the line, sideways from her (never toward her front or back alone when it is at the line).
        const side = s === "Left" ? -1 : 1;
        const lat = posOf(W.get(idx.get("RightArm"))).sub(posOf(W.get(idx.get("LeftArm")))).normalize().multiplyScalar(side);
        const out = d > 1e-3 ? off.clone().normalize() : lat;
        const want = near.clone().addScaledVector(out, CLEAR);
        const q = new T.Quaternion().setFromUnitVectors(p.clone().sub(sh).normalize(), want.sub(sh).normalize());
        turn = q.multiply(turn);
        any = true;
      }
      fix.push(turn);
    }
    if (!any) continue;
    // Blur the turns over +-4 frames (in angle-axis, then rebuilt), keeping the largest at each frame.
    const vec = fix.map((q) => {
      const w = Math.min(1, Math.abs(q.w)), a = 2 * Math.acos(w), sg = q.w < 0 ? -1 : 1;
      const n = Math.sqrt(Math.max(1e-12, 1 - w * w));
      return new T.Vector3(q.x * sg, q.y * sg, q.z * sg).multiplyScalar(a / n);
    });
    // Tapered dilation (each frame takes the largest neighbour turn, scaled down with distance), then a
    // light average: the arm eases out and back over about five frames each side.
    const taper = [1, 0.93, 0.78, 0.58, 0.36, 0.14];
    const dil = vec.map((_, k) => {
      let best = new T.Vector3();
      for (let j = -5; j <= 5; j++) {
        const i = k + j;
        if (i < 0 || i > N) continue;
        const v = vec[i].clone().multiplyScalar(taper[Math.abs(j)]);
        if (v.length() > best.length()) best = v;
      }
      return best;
    });
    const blur = dil.map((v, k) => {
      const acc = new T.Vector3();
      let wsum = 0;
      for (let j = -2; j <= 2; j++) {
        const i = Math.max(0, Math.min(N, k + j));
        const w = 3 - Math.abs(j);
        acc.addScaledVector(dil[i], w);
        wsum += w;
      }
      const a = acc.divideScalar(wsum);
      return a.length() < v.length() * 0.9 ? v.clone().multiplyScalar(0.9) : a;
    });
    let peak = 0, frames = 0;
    for (let k = 0; k <= N; k++) {
      const v = blur[k];
      if (v.length() < 1e-5) continue;
      frames++;
      peak = Math.max(peak, v.length());
      const Rw = new T.Quaternion().setFromAxisAngle(v.clone().normalize(), v.length());
      const P = rotOf(fk(c, k).get(idx.get(s + "Shoulder")));
      c.q[s + "Arm"][k] = P.clone().invert().multiply(Rw).multiply(P).multiply(c.q[s + "Arm"][k]);
    }
    log.push(`${c.name} ${s[0]} kept out of the body on ${frames} frames, ${deg(peak).toFixed(1)} deg at most`);
  }
}

// ------------------------------------------------------------------ step 4A: twist share
function twist(c) {
  if (APPROVED.has(c.name)) return; // approved as they are: only the spring and the breathing there
  for (const s of SIDES) {
    const hi = idx.get(s + "Hand");
    const axis = restT[hi].clone().normalize(); // the forearm's axis, forearm space
    const rinv = restR[hi].clone().invert();
    // The hand's roll about the forearm, frame by frame, kept on one branch.
    const tws = [];
    let prev = null;
    for (let k = 0; k <= c.N; k++) {
      const d = c.q[s + "Hand"][k].clone().multiply(rinv);
      let tw = 2 * Math.atan2(d.x * axis.x + d.y * axis.y + d.z * axis.z, d.w);
      if (prev !== null) tw += 2 * Math.PI * Math.round((prev - tw) / (2 * Math.PI));
      tws.push((prev = tw));
    }
    // A roll faster than FLIP a frame is eased: blurred where it is too fast, the ends of a clip that is not
    // a loop pinned (the seams). Only the hand's roll about its forearm moves, never where it points.
    const sm = tws.slice();
    const pin = c.loop ? 0 : 2;
    for (let it = 0; it < 40; it++) {
      let fast = false;
      const nx = sm.slice();
      for (let k = 1; k < sm.length - 1; k++) {
        const near = Math.max(Math.abs(sm[k] - sm[k - 1]), Math.abs(sm[k + 1] - sm[k]));
        if (near <= FLIP || k < pin || k > sm.length - 1 - pin) continue;
        fast = true;
        nx[k] = 0.25 * sm[k - 1] + 0.5 * sm[k] + 0.25 * sm[k + 1];
      }
      sm.splice(0, sm.length, ...nx);
      if (!fast) break;
    }
    let worst = 0, eased = 0;
    for (let k = 0; k <= c.N; k++) {
      const H = c.q[s + "Hand"][k];
      const roll = new T.Quaternion().setFromAxisAngle(axis, sm[k] - tws[k]);
      const tw = sm[k];
      const share = 0.5 + 0.1 * smooth((Math.abs(tw) - rad(90)) / rad(40));
      const r = new T.Quaternion().setFromAxisAngle(axis, tw * share);
      // Hand' = r^-1 roll H: the forearm takes `share` of the roll, the hand keeps the rest.
      c.q[s + "ForeArm"][k] = c.q[s + "ForeArm"][k].clone().multiply(r);
      c.q[s + "Hand"][k] = r.clone().invert().multiply(roll).multiply(H);
      worst = Math.max(worst, Math.abs(tw));
      eased = Math.max(eased, Math.abs(sm[k] - tws[k]));
    }
    log.push(`${c.name} ${s[0]} twist ${deg(worst).toFixed(0)} deg shared, roll eased by ${deg(eased).toFixed(0)} deg at most`);
  }
}

for (const c of clips.values()) {
  if (only && !only.has(c.name)) continue;
  if (STEPS.has("seam")) seam(c);
  if (STEPS.has("twist")) twist(c);
  if (STEPS.has("spring")) spring(c);
  if (STEPS.has("clear")) clear(c), clear(c);
  if (STEPS.has("pop")) pops(c);
  for (const b of ARMS) {
    const q = c.q[b];
    for (let k = 1; k < q.length; k++) if (q[k].dot(q[k - 1]) < 0) q[k].set(-q[k].x, -q[k].y, -q[k].z, -q[k].w);
  }
  c.changed = true;
}

// ------------------------------------------------------------------ glb out: new samplers for the arm bones
const extra = [];
let extraLen = 0;
const pad4 = (n) => (n + 3) & ~3;
const base = pad4(bin.length);
const addView = (data) => {
  const off = base + extraLen;
  extra.push(data);
  extraLen += pad4(data.length);
  if (data.length % 4) extra.push(Buffer.alloc(pad4(data.length) - data.length));
  json.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: data.length });
  return json.bufferViews.length - 1;
};
for (const c of clips.values()) {
  if (!c.changed) continue;
  const times = Buffer.alloc((c.N + 1) * 4);
  for (let k = 0; k <= c.N; k++) times.writeFloatLE(Math.min(c.dur, k * DT), k * 4);
  json.accessors.push({ bufferView: addView(times), componentType: 5126, count: c.N + 1, type: "SCALAR", min: [0], max: [c.dur] });
  const input = json.accessors.length - 1;
  for (const b of ARMS) {
    const data = Buffer.alloc((c.N + 1) * 16);
    c.q[b].forEach((q, k) => q.toArray().forEach((v, j) => data.writeFloatLE(v, (k * 4 + j) * 4)));
    json.accessors.push({ bufferView: addView(data), componentType: 5126, count: c.N + 1, type: "VEC4" });
    c.anim.samplers.push({ input, output: json.accessors.length - 1, interpolation: "LINEAR" });
    const sIdx = c.anim.samplers.length - 1;
    const ch = c.anim.channels.find((x) => x.target.node === idx.get(b) && x.target.path === "rotation");
    if (ch) ch.sampler = sIdx;
    else c.anim.channels.push({ sampler: sIdx, target: { node: idx.get(b), path: "rotation" } });
  }
}
// Samplers no channel uses any more are dropped (glTF allows them, but keep the file tidy).
for (const a of json.animations) {
  const used = [...new Set(a.channels.map((c) => c.sampler))].sort((x, y) => x - y);
  const remap = new Map(used.map((s, i) => [s, i]));
  a.samplers = used.map((s) => a.samplers[s]);
  a.channels.forEach((c) => (c.sampler = remap.get(c.sampler)));
}
const newBin = Buffer.concat([bin, Buffer.alloc(base - bin.length), ...extra]);
json.buffers[0].byteLength = newBin.length;
let js = Buffer.from(JSON.stringify(json), "utf8");
js = Buffer.concat([js, Buffer.alloc(pad4(js.length) - js.length, 0x20)]);
const head = Buffer.alloc(12);
head.writeUInt32LE(0x46546c67, 0);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(12 + 8 + js.length + 8 + newBin.length, 8);
const ch0 = Buffer.alloc(8);
ch0.writeUInt32LE(js.length, 0);
ch0.writeUInt32LE(0x4e4f534a, 4);
const ch1 = Buffer.alloc(8);
ch1.writeUInt32LE(newBin.length, 0);
ch1.writeUInt32LE(0x004e4942, 4);
writeFileSync(dst, Buffer.concat([head, ch0, js, ch1, newBin]));
for (const l of log) console.log(l);
const peaks = [...clips.values()].filter((c) => c.springPeak).map((c) => `${c.name} ${c.springPeak.Left}/${c.springPeak.Right}`);
console.log("SPRING peak deg L/R:", peaks.join(", "));
console.log(`QXARMS ${[...clips.values()].filter((c) => c.changed).length} clips, steps ${[...STEPS].join(",")}, wrote ${dst}`);
