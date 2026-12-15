// Qingxiao: last clean-up of the baked clips (work/xiao-ref/PLAN-anymove-eval.md, steps 2, 3 and 4A).
//
//   node tools/qx-polish.mjs <in.glb> <out.glb> <events.json> [--steps calm,whip,knee,bend,body] [--only A,B]
//
// Runs on the uncompressed export after tools/qx-despike.mjs and tools/qx-arms.mjs, before the meshopt pack.
//   calm  a foot that jumps up and down on alternate frames has its leg smoothed (capture noise); then
//         a bone that turns and turns straight back the next frame (8 deg or more each way) is capture noise:
//         that frame eases toward its neighbours (legs only off the ground, never on a hit frame).
//   whip  a turn of the whole body (or of any body bone) of 25 deg or more in one frame, and 2.5x the frames
//         around it, is spread over 2 or 3 frames (the user, 15/12: "cho phép trải ra 2-3 khung"). The window
//         ends on the hit frame when the turn arrives on it and starts there when the turn leaves it, so the
//         pose on a hit frame is kept. A window that would move a planted foot more than FOOT_SHIFT keeps the
//         hips and legs as they are and spreads the spine, neck, head and arms only.
//   knee  a thigh that rolls about the hip-ankle line by 20 deg or more in one frame (a two-bone IK swapping
//         the side the knee bends to) turns back about that line; the ankle stays where it is and the foot
//         keeps its turn in space.
//   bend  a wrist bent more than 70 deg is eased toward 80 deg at most (the anymove limit); the twist stays.
//   body  each arm is kept out of her torso: the torso is measured from the skin of this file (the outer
//         radius of every 3 cm slice along the spine, in 24 directions), the elbow, forearm, wrist and hand
//         are tested against it with the thickness of the limb, and the upper arm turns about the shoulder
//         just enough to clear; the turns are eased over the frames around.
// Clip lengths, events, fingers, the sword bone and spring chains are not touched.
import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";

const args = process.argv.slice(2);
const [src, dst, evp] = args;
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const STEPS = new Set((opt("--steps") || "calm,whip,knee,bend,body").split(","));
const only = opt("--only") ? new Set(opt("--only").split(",")) : null;
const EVENTS = JSON.parse(readFileSync(evp, "utf8")).clips;

const FPS = 60;
const DT = 1 / FPS;
const deg = (r) => (r * 180) / Math.PI;
const rad = (d) => (d * Math.PI) / 180;
// The seven clips the user approved: only the arms may change there (and Stringblade_4 its pops).
const KEEP_BODY = new Set(["Idle_Graceful", "Idle_Drawn", "Run_Loop", "Stringblade_1", "Stringblade_2", "Stringblade_3", "Stringblade_4"]);
const LOOPS = new Set(["Idle_Graceful", "Idle_Drawn", "Run_Loop", "Sprint_Loop", "Walk", "Fall_Loop", "Sword_Flight_Loop", "Sword_Glide_Loop"]);
const SIDES = ["Left", "Right"];
const SPINE = ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head"];
const ARM = ["Shoulder", "Arm", "ForeArm", "Hand"];
const LEG = ["UpLeg", "Leg", "Foot", "ToeBase"];
const BODY = [...SPINE, ...SIDES.flatMap((s) => [...ARM, ...LEG].map((p) => s + p))];
const UPPER = new Set(["Spine", "Spine1", "Spine2", "Neck", "Head", ...SIDES.flatMap((s) => ARM.map((p) => s + p))]);
const BURST = 40; // deg in one frame: 2400 deg/s, a snap at 60 fps whatever the frames around do
const WHIP = 25, WHIP_RATIO = 2.5, KNEE = 20, FOOT_SHIFT = 0.015, AIRBORNE = 0.05;
const SOLE = { Left: [0.165, 0.038], Right: [0.145, 0.051] }; // ankle, toe joint heights over the sole

// ------------------------------------------------------------------ glb in
const buf = readFileSync(src);
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
if (json.extensionsUsed?.includes("EXT_meshopt_compression")) throw new Error("run on the uncompressed export");
const binLen = buf.readUInt32LE(20 + jsonLen);
const bin = buf.subarray(20 + jsonLen + 8, 20 + jsonLen + 8 + binLen);
const SIZE = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 };
const read = (i) => {
  const a = json.accessors[i], v = json.bufferViews[a.bufferView];
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const sz = SIZE[a.componentType];
  const off = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const stride = v.byteStride ?? n * sz;
  const get = { 5126: (o) => bin.readFloatLE(o), 5125: (o) => bin.readUInt32LE(o), 5123: (o) => bin.readUInt16LE(o), 5121: (o) => bin.readUInt8(o) }[a.componentType];
  const scale = a.normalized ? { 5123: 65535, 5121: 255 }[a.componentType] : 1;
  const out = [];
  for (let k = 0; k < a.count; k++) {
    const row = [];
    for (let c = 0; c < n; c++) row.push(get(off + k * stride + c * sz) / scale);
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
const depth = (i) => {
  let d = 0;
  for (let j = parent[i]; j >= 0; j = parent[j]) d++;
  return d;
};
const TIP = (s) => [`${s}HandMiddle1`, `${s}HandIndex1`].find((n) => idx.has(n));
const need = new Set();
for (const n of [...BODY, TIP("Left"), TIP("Right")]) for (let i = idx.get(n); i >= 0; i = parent[i]) need.add(i);
const order = [...need].sort((a, b) => depth(a) - depth(b));
const rotOf = (M) => new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(M));
const posOf = (M) => new T.Vector3().setFromMatrixPosition(M);

// ------------------------------------------------------------------ clips at 60 fps
function sampler(anim, s, path) {
  const times = read(anim.samplers[s].input).map((r) => r[0]);
  const vals = read(anim.samplers[s].output);
  const interp = anim.samplers[s].interpolation || "LINEAR";
  return (t) => {
    let k = 0;
    while (k + 1 < times.length && times[k + 1] <= t + 1e-6) k++;
    if (interp === "STEP" || k + 1 >= times.length || t <= times[0]) return vals[k];
    const u = (t - times[k]) / (times[k + 1] - times[k]);
    if (path === "rotation") return new T.Quaternion().fromArray(vals[k]).slerp(new T.Quaternion().fromArray(vals[k + 1]), u).toArray();
    return vals[k].map((x, c) => x + (vals[k + 1][c] - x) * u);
  };
}

function loadClip(anim) {
  let dur = 0;
  for (const c of anim.channels) dur = Math.max(dur, json.accessors[anim.samplers[c.sampler].input].max[0]);
  const N = Math.round(dur * FPS);
  const tr = new Map();
  for (const c of anim.channels) {
    if (!need.has(c.target.node) || c.target.path === "weights") continue;
    const f = sampler(anim, c.sampler, c.target.path);
    const rows = [];
    for (let k = 0; k <= N; k++) rows.push(f(Math.min(dur, k * DT)));
    if (!tr.has(c.target.node)) tr.set(c.target.node, {});
    tr.get(c.target.node)[c.target.path] = rows;
  }
  const q = {};
  for (const b of BODY) {
    const r = tr.get(idx.get(b))?.rotation;
    q[b] = Array.from({ length: N + 1 }, (_, k) => new T.Quaternion().fromArray(r ? r[k] : restR[idx.get(b)].toArray()));
  }
  const ht = tr.get(idx.get("Hips"))?.translation;
  const hips = Array.from({ length: N + 1 }, (_, k) => new T.Vector3().fromArray(ht ? ht[k] : restT[idx.get("Hips")].toArray()));
  return { anim, name: anim.name, dur, N, tr, q, hips, loop: LOOPS.has(anim.name), dirty: new Set(), log: [] };
}

function fk(c, k, q = c.q, hips = c.hips) {
  const W = new Map();
  const m = new T.Matrix4(), tq = new T.Quaternion(), tv = new T.Vector3(), ts = new T.Vector3();
  for (const i of order) {
    const t = c.tr.get(i) || {};
    const name = nodes[i].name;
    tv.copy(restT[i]);
    if (t.translation) tv.fromArray(t.translation[k]);
    if (name === "Hips") tv.copy(hips[k]);
    tq.copy(restR[i]);
    if (t.rotation) tq.fromArray(t.rotation[k]);
    if (q[name]) tq.copy(q[name][k]);
    ts.copy(restS[i]);
    if (t.scale) ts.fromArray(t.scale[k]);
    m.compose(tv, tq, ts);
    W.set(i, parent[i] >= 0 && W.has(parent[i]) ? W.get(parent[i]).clone().multiply(m) : m.clone());
  }
  return W;
}
const at = (W, n) => posOf(W.get(idx.get(n)));
const median = (xs) => {
  const s = xs.filter((x) => x !== undefined).sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

// The hit frames of a clip (its pose there is kept).
function hitFrames(c) {
  const ev = EVENTS[c.name];
  return new Set((ev?.hitboxWindow || []).map((h) => Math.round(h.start * c.N)));
}

// Feet: the lowest the sole gets in the clip, and whether a foot is down at a frame.
function feet(c, k, q, hips) {
  const W = fk(c, k, q, hips);
  const out = {};
  for (const s of SIDES) {
    const ankle = at(W, s + "Foot"), toe = at(W, s + "ToeBase");
    out[s] = { ankle, toe, sole: Math.min(ankle.y - SOLE[s][0], toe.y - SOLE[s][1]) };
  }
  return out;
}

// ------------------------------------------------------------------ whip: spread over 2-3 frames
function worldSteps(c) {
  const R = [];
  for (let k = 0; k <= c.N; k++) {
    const W = fk(c, k);
    R.push(Object.fromEntries(BODY.map((b) => [b, rotOf(W.get(idx.get(b)))])));
  }
  return BODY.map((b) => R.slice(1).map((r, i) => deg(r[b].angleTo(R[i][b]))));
}

function peakIn(steps, a, b) {
  let p = 0;
  for (const s of steps) for (let i = Math.max(0, a); i < Math.min(s.length, b); i++) p = Math.max(p, s[i]);
  return p;
}

function whip(c) {
  if (KEEP_BODY.has(c.name)) return;
  const hits = hitFrames(c);
  for (let pass = 0; pass < 3; pass++) {
    const steps = worldSteps(c);
    // step i is frame i -> i+1
    const spike = new Array(c.N).fill(0);
    steps.forEach((s) => {
      for (let i = 0; i < s.length; i++) {
        if (s[i] < WHIP) continue;
        const m = median([s[i - 2], s[i - 1], s[i + 1], s[i + 2]]);
        // A lone spike, or a burst so fast it reads as a snap even inside a quick turn.
        if (s[i] >= WHIP_RATIO * Math.max(m, 2) || s[i] >= BURST) spike[i] = Math.max(spike[i], s[i]);
      }
    });
    const regions = [];
    for (let i = 0; i < spike.length; i++) {
      if (!spike[i]) continue;
      const r = regions[regions.length - 1];
      // Spikes close together are one turn, unless a hit frame lies between them.
      if (r && i - r.b <= 2 && ![...hits].some((h) => h > r.a && h < i + 1)) (r.b = i), (r.peak = Math.max(r.peak, spike[i]));
      else regions.push({ a: i, b: i, peak: spike[i] });
    }
    if (!regions.length) return;
    let changed = false;
    for (const r of regions) {
      // The jump runs from frame r.a to frame r.b + 1; spread it over `total` steps.
      const m = r.b - r.a + 1;
      // 2-3 frames in between (the user, 15/12): 3 for a turn of 40 deg or more in one frame.
      const total = Math.max(m + 1, r.peak >= BURST ? 4 : r.peak > 30 ? 3 : 2);
      const extra = total - m;
      // The window: as wide as asked if no hit frame falls inside it, else narrower or shifted so the
      // hit pose stays as keyed (a hit may be the window's first or last frame).
      const fits = (a, b) => a >= 0 && b <= c.N && b - a >= 2 && a <= r.a && b >= r.b + 1 && ![...hits].some((h) => h > a && h < b);
      let lo = -1, hi = -1;
      for (let t = total; t >= m + 1 && lo < 0; t--) {
        const e = t - m, cands = [];
        if (hits.has(r.b + 1)) cands.push([r.b + 1 - t, r.b + 1]); // arrives on the hit
        if (hits.has(r.a)) cands.push([r.a, r.a + t]); // leaves the hit
        cands.push([r.a - Math.floor(e / 2), r.b + 1 + (e - Math.floor(e / 2))]);
        for (let sh = 0; sh <= e; sh++) cands.push([r.a - sh, r.a - sh + t]);
        for (const [a, b] of cands) {
          let A = a, B = b;
          if (A < 0) (B -= A), (A = 0);
          if (B > c.N) (A -= B - c.N), (B = c.N);
          if (fits(A, B)) { (lo = A), (hi = B); break; }
        }
      }
      if (lo < 0) {
        c.log.push(`whip f${r.a + 1}: ${r.peak.toFixed(0)} deg left as keyed (no window clear of the hit frames)`);
        continue;
      }
      const was = peakIn(steps, lo - 1, hi + 1);
      const tryBones = (bones, withHips) => {
        const q = { ...c.q }, hips = c.hips.slice();
        for (const b of bones) {
          q[b] = c.q[b].slice();
          for (let j = lo + 1; j < hi; j++) q[b][j] = c.q[b][lo].clone().slerp(c.q[b][hi], (j - lo) / (hi - lo));
        }
        if (withHips) for (let j = lo + 1; j < hi; j++) hips[j] = c.hips[lo].clone().lerp(c.hips[hi], (j - lo) / (hi - lo));
        return { q, hips };
      };
      // Legs solved again on every frame of the window: each ankle where it was, the knee on the side it
      // bent to, the foot turned as it was in space.
      const plantLegs = (cand, free = []) => {
        for (let j = lo + 1; j < hi; j++) {
          const W0 = fk(c, j);
          for (const s of SIDES) {
            if (free.includes(s)) continue;
            const H0 = at(W0, s + "UpLeg"), K0 = at(W0, s + "Leg"), A = at(W0, s + "Foot");
            const footW = rotOf(W0.get(idx.get(s + "Foot")));
            const L1 = K0.distanceTo(H0), L2 = A.distanceTo(K0);
            const pole = K0.clone().sub(H0);
            const u0 = A.clone().sub(H0).normalize();
            pole.sub(u0.clone().multiplyScalar(pole.dot(u0)));
            let W = fk(c, j, cand.q, cand.hips);
            const H = at(W, s + "UpLeg");
            const d = Math.min(L1 + L2 - 1e-4, Math.max(1e-3, A.distanceTo(H)));
            const u = A.clone().sub(H).normalize();
            const along = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
            const hgt = Math.sqrt(Math.max(0, L1 * L1 - along * along));
            const pp = pole.clone().sub(u.clone().multiplyScalar(pole.dot(u)));
            if (pp.lengthSq() < 1e-10) continue;
            const K = H.clone().addScaledVector(u, along).addScaledVector(pp.normalize(), hgt);
            const turn = (bone, from, to, pivot) => {
              const Wb = fk(c, j, cand.q, cand.hips);
              const P = rotOf(Wb.get(parent[idx.get(bone)]));
              const R = new T.Quaternion().setFromUnitVectors(from.clone().sub(pivot).normalize(), to.clone().sub(pivot).normalize());
              if (cand.q[bone] === c.q[bone]) cand.q[bone] = c.q[bone].slice();
              cand.q[bone][j] = P.clone().invert().multiply(R).multiply(P).multiply(cand.q[bone][j]);
            };
            turn(s + "UpLeg", at(W, s + "Leg"), K, H);
            W = fk(c, j, cand.q, cand.hips);
            turn(s + "Leg", at(W, s + "Foot"), A, K);
            W = fk(c, j, cand.q, cand.hips);
            if (cand.q[s + "Foot"] === c.q[s + "Foot"]) cand.q[s + "Foot"] = c.q[s + "Foot"].slice();
            cand.q[s + "Foot"][j] = rotOf(W.get(idx.get(s + "Leg"))).invert().multiply(footW);
          }
        }
        return cand;
      };
      const footOk = (cand, free = []) => {
        for (let j = lo + 1; j < hi; j++) {
          const a = feet(c, j, c.q, c.hips), b = feet(c, j, cand.q, cand.hips);
          for (const s of SIDES) {
            if (free.includes(s)) continue;
            if (Math.min(a[s].sole, b[s].sole) > AIRBORNE) continue;
            if (a[s].ankle.distanceTo(b[s].ankle) > FOOT_SHIFT || a[s].toe.distanceTo(b[s].toe) > FOOT_SHIFT) return false;
          }
        }
        return true;
      };
      // A leg whose foot stays off the ground over the whole window is spread like the rest of her; a
      // leg with its foot down (at any frame of the window) is solved again to keep that foot planted.
      // Also free: a leg taking off (its foot 15 cm or more up at the window's end) or landing (up at
      // its start) - the foot leaves or meets the ground a frame sooner or later, it does not slide.
      const TAKEOFF = 0.15;
      const airborne = SIDES.filter((s) => {
        const f0 = feet(c, lo, c.q, c.hips)[s].sole, f1 = feet(c, hi, c.q, c.hips)[s].sole;
        if (f0 > TAKEOFF || f1 > TAKEOFF) return true;
        for (let j = lo; j <= hi; j++) if (feet(c, j, c.q, c.hips)[s].sole <= AIRBORNE) return false;
        return true;
      });
      const legBones = airborne.flatMap((s) => LEG.map((p) => s + p));
      let cand = plantLegs(tryBones([...BODY.filter((b) => !/(UpLeg|Leg|Foot|ToeBase)$/.test(b)), ...legBones], true), airborne), part = "whole body";
      if (!footOk(cand, airborne)) (cand = tryBones([...UPPER], false)), (part = "upper body (a foot is down)");
      const test = { ...c, q: cand.q, hips: cand.hips };
      const got = peakIn(worldSteps(test), lo - 1, hi + 1);
      // Kept only if it clearly helps: 15% lower, or a snap brought under BURST.
      if (!(got <= was * 0.85 || (was > BURST && got <= BURST))) {
        c.log.push(`whip f${r.a + 1}: ${r.peak.toFixed(0)} deg left as keyed (spread gives ${got.toFixed(0)})`);
        continue;
      }
      for (const b of BODY) if (cand.q[b] !== c.q[b]) (c.q[b] = cand.q[b]), c.dirty.add(b);
      if (cand.hips !== c.hips && part === "whole body") (c.hips = cand.hips), c.dirty.add("HipsT");
      c.log.push(`whip f${r.a + 1}-${r.b + 1}: ${r.peak.toFixed(0)} deg over frames ${lo}-${hi} (${part}), peak ${was.toFixed(0)} -> ${got.toFixed(0)}`);
      changed = true;
    }
    if (!changed) return;
  }
}

// ------------------------------------------------------------------ calm: zig-zag jitter
// A bone that turns one way and straight back the next frame (both 8 deg or more) is noise from the
// capture, not motion: that frame moves toward the middle of its neighbours. Legs only while the
// foot is off the ground, the hips only while both are; hit frames keep their pose.
const ZIG = 8;
const logq = (q) => {
  const w = Math.min(1, Math.abs(q.w)), a = 2 * Math.acos(w), sg = q.w < 0 ? -1 : 1;
  const n = Math.sqrt(Math.max(1e-12, 1 - w * w));
  return new T.Vector3(q.x * sg, q.y * sg, q.z * sg).multiplyScalar(a / n);
};
function calm(c) {
  if (KEEP_BODY.has(c.name)) return;
  const hits = hitFrames(c);
  const air = [];
  for (let k = 0; k <= c.N; k++) {
    const f = feet(c, k, c.q, c.hips);
    air.push({ Left: f.Left.sole > AIRBORNE, Right: f.Right.sole > AIRBORNE });
  }
  const done = {};
  for (let pass = 0; pass < 4; pass++) {
    let moved = 0;
    for (const b of BODY) {
      const q = c.q[b];
      const leg = LEG.some((p) => b.endsWith(p)) ? (b.startsWith("Left") ? "Left" : "Right") : null;
      for (let k = 1; k < c.N; k++) {
        if (hits.has(k)) continue;
        if (leg && !air[k][leg]) continue;
        if (b === "Hips" && !(air[k].Left && air[k].Right)) continue;
        const w1 = logq(q[k - 1].clone().invert().multiply(q[k]));
        const w2 = logq(q[k].clone().invert().multiply(q[k + 1]));
        const a1 = deg(w1.length()), a2 = deg(w2.length());
        if (Math.min(a1, a2) < ZIG || w1.dot(w2) > -0.3 * w1.length() * w2.length()) continue;
        if (q === c.q[b] && !done[b]) (c.q[b] = q.map((x) => x.clone())), (done[b] = true);
        const mid = c.q[b][k - 1].clone().slerp(c.q[b][k + 1], 0.5);
        c.q[b][k] = c.q[b][k].clone().slerp(mid, 0.75);
        c.dirty.add(b);
        moved++;
      }
    }
    if (!moved) break;
    c.log.push(`calm pass ${pass + 1}: ${moved} zig-zag frames eased`);
  }

}

// ------------------------------------------------------------------ flick: feet and toes, after whip
function flick(c) {
  if (KEEP_BODY.has(c.name)) return;
  const hits = hitFrames(c);
  // Toes: a toe bone flicking 30 deg or more in one frame eases over the 3 frames before (or after,
  // at the clip's start). The toe is the end of the leg, so nothing else moves.
  // Same for a foot that snaps (30 deg or more in space) while its leg is calm (under 20 deg): the foot
  // turns about the ankle, so the leg and the ankle stay where they were.
  const wsteps = worldSteps(c), wi = (b) => BODY.indexOf(b);
  for (const s of SIDES) {
    const b = s + "Foot", q = c.q[b];
    for (let k = 1; k <= c.N; k++) {
      const st = wsteps[wi(b)][k - 1];
      if (st < 30 || wsteps[wi(s + "Leg")][k - 1] > 20 || wsteps[wi(s + "UpLeg")][k - 1] > 20) continue;
      let lo = Math.max(0, k - 4), hi = k;
      if (k - lo < 3) hi = Math.min(c.N, lo + 4);
      if ([...hits].some((h) => h > lo && h < hi)) continue;
      // Ease the foot's turn in space, then express it under the leg as it is at each frame.
      const Wl = fk(c, lo), Wh = fk(c, hi);
      const A = rotOf(Wl.get(idx.get(b))), Bq = rotOf(Wh.get(idx.get(b)));
      const nq = q.map((x) => x.clone());
      for (let j = lo + 1; j < hi; j++) {
        const t = (j - lo) / (hi - lo);
        const want = A.clone().slerp(Bq, t * t * (3 - 2 * t));
        const P = rotOf(fk(c, j).get(parent[idx.get(b)]));
        nq[j] = P.invert().multiply(want);
      }
      c.q[b] = nq;
      c.dirty.add(b);
      c.log.push(`foot ${s} f${k}: ${st.toFixed(0)} deg snap eased over frames ${lo}-${hi}`);
      k = hi;
    }
  }
  for (const s of SIDES) {
    const b = s + "ToeBase", q = c.q[b];
    for (let k = 1; k <= c.N; k++) {
      if (deg(q[k - 1].angleTo(q[k])) < 30) continue;
      let lo = Math.max(0, k - 4), hi = k;
      if (k - lo < 3) hi = Math.min(c.N, lo + 4);
      if ([...hits].some((h) => h > lo && h < hi)) continue;
      const nq = q.map((x) => x.clone());
      for (let j = lo + 1; j < hi; j++) {
        const t = (j - lo) / (hi - lo);
        nq[j] = q[lo].clone().slerp(q[hi], t * t * (3 - 2 * t));
      }
      c.q[b] = nq;
      c.dirty.add(b);
      c.log.push(`toe ${s} f${k}: ${deg(q[k - 1].angleTo(q[k])).toFixed(0)} deg flick eased over frames ${lo}-${hi}`);
      k = hi;
    }
  }
}

// A foot that jumps up and down by 4 cm or more on alternate frames (twice or more in a clip) is capture
// noise in the whole leg: that leg's rotations are smoothed over the inner frames (a 1-4-6-4-1 filter,
// run until the zig-zag is gone, at most 4 times); the first and last frames stay, for the blends.
function legNoise(c) {
  if (KEEP_BODY.has(c.name) || c.N < 6) return;
  const zig = (s) => {
    const z = [];
    for (let k = 0; k <= c.N; k++) z.push(feet(c, k, c.q, c.hips)[s].toe.y);
    let n = 0, worst = 0;
    for (let k = 1; k < c.N; k++) {
      const a = z[k] - z[k - 1], b = z[k + 1] - z[k];
      if (a * b < 0 && Math.min(Math.abs(a), Math.abs(b)) > 0.04) n++, (worst = Math.max(worst, Math.min(Math.abs(a), Math.abs(b))));
    }
    return [n, worst];
  };
  const air = [];
  for (let k = 0; k <= c.N; k++) {
    const f = feet(c, k, c.q, c.hips);
    air.push({ Left: f.Left.sole > AIRBORNE, Right: f.Right.sole > AIRBORNE });
  }
  for (const s of SIDES) {
    let [n0, w0] = zig(s);
    if (n0 < 2) continue;
    let it = 0;
    for (; it < 4; it++) {
      for (const p of LEG) {
        const b = s + p, q = c.q[b].map((x) => x.clone());
        for (let k = 1; k < c.N; k++) {
          if (!air[k][s]) continue; // a foot on the ground keeps its leg (no sliding)
          const at2 = (i) => q[Math.max(0, Math.min(c.N, i))];
          // weighted slerp average around k (small turns: a running blend is close enough)
          let acc = at2(k - 2).clone();
          acc = acc.slerp(at2(k - 1), 4 / 5);
          acc = acc.slerp(at2(k), 6 / 11);
          acc = acc.slerp(at2(k + 1), 4 / 15);
          acc = acc.slerp(at2(k + 2), 1 / 16);
          c.q[b][k] = acc;
        }
        c.dirty.add(b);
      }
      if (zig(s)[0] < 2) { it++; break; }
    }
    const [n1, w1] = zig(s);
    c.log.push(`legnoise ${s}: foot zig-zagged ${n0} times (up to ${(w0 * 100).toFixed(0)} cm) -> ${n1} (${(w1 * 100).toFixed(0)} cm), ${it} smoothing runs`);
  }
}

// ------------------------------------------------------------------ knee: the thigh's roll about hip-ankle
function knee(c) {
  if (KEEP_BODY.has(c.name)) return;
  for (const s of SIDES) {
    const up = s + "UpLeg";
    const frame = (k) => {
      const W = fk(c, k);
      const H = at(W, up), A = at(W, s + "Foot");
      const axis = A.clone().sub(H).normalize();
      const x = new T.Vector3(1, 0, 0).applyQuaternion(rotOf(W.get(idx.get(up))));
      const v = x.sub(axis.clone().multiplyScalar(x.dot(axis))).normalize();
      return { W, axis, v };
    };
    let F = Array.from({ length: c.N + 1 }, (_, k) => frame(k));
    const roll = (a, b) => Math.atan2(b.axis.clone().dot(a.v.clone().cross(b.v)), a.v.dot(b.v));
    const st = F.slice(1).map((f, i) => Math.abs(deg(roll(F[i], f))));
    for (let i = 0; i < st.length; i++) {
      if (st[i] < KNEE) continue;
      const m = median([st[i - 2], st[i - 1], st[i + 1], st[i + 2]]);
      if (st[i] < 3 * Math.max(m, 2)) continue;
      const lo = Math.max(0, i - 1), hi = Math.min(c.N, i + 2);
      // Target roll: from frame lo to frame hi evenly; frames between turn about their own hip-ankle line.
      const total = roll(F[lo], F[hi]);
      for (let j = lo + 1; j < hi; j++) {
        const want = total * ((j - lo) / (hi - lo));
        const have = roll(F[lo], F[j]);
        const d = want - have;
        const Wj = F[j].W;
        const P = rotOf(Wj.get(parent[idx.get(up)]));
        const foot = rotOf(Wj.get(idx.get(s + "Foot")));
        const R = new T.Quaternion().setFromAxisAngle(F[j].axis, d);
        c.q[up][j] = P.clone().invert().multiply(R).multiply(P).multiply(c.q[up][j]);
        // The foot keeps its turn in space.
        const W2 = fk(c, j);
        const legW = rotOf(W2.get(idx.get(s + "Leg")));
        c.q[s + "Foot"][j] = legW.invert().multiply(foot);
      }
      c.dirty.add(up), c.dirty.add(s + "Foot");
      F = Array.from({ length: c.N + 1 }, (_, k) => frame(k));
      const now = Math.max(...F.slice(lo + 1, hi + 1).map((f, j) => Math.abs(deg(roll(F[lo + j], f)))));
      c.log.push(`knee ${s} f${i + 1}: thigh rolled ${st[i].toFixed(0)} deg in a frame -> ${now.toFixed(0)} deg (frames ${lo}-${hi})`);
    }
  }
}

// ------------------------------------------------------------------ bend: wrist <= 80 deg
// Twist of a local rotation about its bone's axis (relative to the rest pose), in radians, signed.
function twistOf(q, R0, axis) {
  const d = R0.clone().invert().multiply(q);
  if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
  const dot = d.x * axis.x + d.y * axis.y + d.z * axis.z;
  return 2 * Math.atan2(dot, d.w);
}

function bend(c) {
  // The forearm may twist 90 deg at most (anymove), the hand 60: a forearm past FORE_MAX hands what
  // is over to the hand, which turns back by the same amount about the same line, so the hand stays
  // exactly where it was in space.
  const FORE_MAX = rad(75), HAND_MAX = rad(55);
  for (const s of SIDES) {
    const f = idx.get(s + "ForeArm"), h = idx.get(s + "Hand");
    const fa = restT[h].clone().normalize(); // the forearm's line, in its own frame
    const ha = restT[idx.get(TIP(s))].clone().normalize();
    let n = 0, worst = 0;
    for (let k = 0; k <= c.N; k++) {
      const tw = twistOf(c.q[s + "ForeArm"][k], restR[f], fa);
      worst = Math.max(worst, Math.abs(tw));
      if (Math.abs(tw) <= FORE_MAX) continue;
      let e = tw - Math.sign(tw) * FORE_MAX;
      const htw = twistOf(c.q[s + "Hand"][k], restR[h], ha);
      // How much the hand can take, given its own twist and that its line runs close to the forearm's.
      const room = Math.max(0, HAND_MAX - Math.sign(e) * htw);
      if (Math.abs(e) > room) e = Math.sign(e) * room;
      if (Math.abs(e) < rad(1)) continue;
      const Te = new T.Quaternion().setFromAxisAngle(fa, e);
      c.q[s + "ForeArm"][k] = c.q[s + "ForeArm"][k].clone().multiply(Te.clone().invert());
      c.q[s + "Hand"][k] = Te.clone().multiply(c.q[s + "Hand"][k]);
      n++;
    }
    if (n) c.dirty.add(s + "ForeArm"), c.dirty.add(s + "Hand"), c.log.push(`twist ${s}: forearm ${deg(worst).toFixed(0)} deg, the part over 75 handed to the hand on ${n} frames`);
  }
  for (const s of SIDES) {
    const h = idx.get(s + "Hand");
    const axis = restT[idx.get(TIP(s))].clone().normalize();
    const R0 = restR[h], R0i = R0.clone().invert();
    let worst = 0, n = 0;
    for (let k = 0; k <= c.N; k++) {
      const d = R0i.clone().multiply(c.q[s + "Hand"][k]);
      if (d.w < 0) d.set(-d.x, -d.y, -d.z, -d.w);
      const p = axis.clone().multiplyScalar(d.x * axis.x + d.y * axis.y + d.z * axis.z);
      const tw = new T.Quaternion(p.x, p.y, p.z, d.w).normalize();
      const sw = d.clone().multiply(tw.clone().invert());
      const a = 2 * Math.acos(Math.min(1, Math.abs(sw.w)));
      worst = Math.max(worst, deg(a));
      if (deg(a) <= 66) continue;
      const want = rad(66 + 10 * Math.tanh((deg(a) - 66) / 10)); // 76 at most: the eval's 80 with a margin
      const sw2 = new T.Quaternion().slerp(sw, want / a);
      c.q[s + "Hand"][k] = R0.clone().multiply(sw2.multiply(tw));
      n++;
    }
    if (n) c.dirty.add(s + "Hand"), c.log.push(`bend ${s}: wrist ${worst.toFixed(0)} deg eased to 76 at most on ${n} frames`);
  }
}

// ------------------------------------------------------------------ body: the torso, measured from the skin
const TORSO = ["Hips", "Spine", "Spine1", "Spine2", "Neck"];
const SLICE = 0.03, DIRS = 24;
const torso = (() => {
  const skinNode = nodes.findIndex((n) => /Body/.test(n.name) && n.mesh !== undefined && n.skin !== undefined);
  const mesh = nodes[skinNode].mesh;
  const joints = json.skins[nodes[skinNode].skin].joints;
  const prim = json.meshes[mesh].primitives[0];
  const P = read(prim.attributes.POSITION), J = read(prim.attributes.JOINTS_0), Wt = read(prim.attributes.WEIGHTS_0);
  const rest = fk({ tr: new Map(), q: {}, hips: [restT[idx.get("Hips")]] }, 0);
  const segs = TORSO.map((b) => {
    const i = idx.get(b);
    const kid = b === "Neck" ? "Head" : TORSO[TORSO.indexOf(b) + 1];
    const M = rest.get(i), Mi = M.clone().invert();
    const a = posOf(rest.get(idx.get(kid))).applyMatrix4(Mi);
    const len = a.length();
    const axis = a.clone().normalize();
    const e1 = new T.Vector3(1, 0, 0).sub(axis.clone().multiplyScalar(axis.x)).normalize();
    const e2 = axis.clone().cross(e1);
    const scale = new T.Vector3().setFromMatrixScale(M).x;
    return { b, i, Mi, len, axis, e1, e2, scale, slices: new Map() };
  });
  const armJ = new Set(SIDES.flatMap((s) => ARM.map((p) => idx.get(s + p))));
  const torJ = new Map(segs.map((s) => [s.i, s]));
  let used = 0;
  for (let v = 0; v < P.length; v++) {
    let top = -1, tw = 0, armW = 0;
    for (let c = 0; c < 4; c++) {
      const node = joints[J[v][c]];
      if (armJ.has(node)) armW += Wt[v][c];
      if (Wt[v][c] > tw) (tw = Wt[v][c]), (top = node);
    }
    if (armW > 0.1 || !torJ.has(top) || tw < 0.4) continue;
    const p = new T.Vector3().fromArray(P[v]);
    // The torso segment it lies along (the bone it belongs to, or its neighbour if nearer).
    let best = null;
    for (const s of segs) {
      const l = p.clone().applyMatrix4(s.Mi);
      const h = l.dot(s.axis);
      const lim = s.b === "Hips" ? [-0.35 / s.scale, s.len] : s.b === "Neck" ? [0, s.len * 1.6] : [0, s.len];
      if (h < lim[0] || h > lim[1]) continue;
      const r = l.clone().sub(s.axis.clone().multiplyScalar(h));
      const d = r.length() * s.scale;
      if (!best || d < best.d) best = { s, h, r, d };
    }
    if (!best) continue;
    const { s, h, r, d } = best;
    const bin = Math.floor((h * s.scale) / SLICE);
    const dir = (Math.round((Math.atan2(r.dot(s.e2), r.dot(s.e1)) / (2 * Math.PI)) * DIRS) + DIRS) % DIRS;
    if (!s.slices.has(bin)) s.slices.set(bin, new Array(DIRS).fill(0));
    const row = s.slices.get(bin);
    row[dir] = Math.max(row[dir], d);
    used++;
  }
  // Fill the directions no vertex fell in from their neighbours.
  for (const s of segs)
    for (const row of s.slices.values())
      for (let it = 0; it < DIRS; it++)
        for (let k = 0; k < DIRS; k++) if (!row[k]) row[k] = Math.max(row[(k + 1) % DIRS], row[(k + DIRS - 1) % DIRS]) * 0.97;
  console.log(`torso: ${used} skin vertices in ${segs.reduce((n, s) => n + s.slices.size, 0)} slices`);
  return segs;
})();

// How deep point p (world) with radius rad is in her torso at a pose W; and the way out (world).
function inside(W, p, radius) {
  let best = null;
  for (const s of torso) {
    const M = W.get(s.i), Mi = M.clone().invert();
    const l = p.clone().applyMatrix4(Mi);
    const h = l.dot(s.axis);
    const bin = Math.floor((h * s.scale) / SLICE);
    const row = s.slices.get(bin);
    if (!row) continue;
    const r = l.clone().sub(s.axis.clone().multiplyScalar(h));
    const a = (Math.atan2(r.dot(s.e2), r.dot(s.e1)) / (2 * Math.PI)) * DIRS;
    const k0 = Math.floor(a), f = a - k0;
    const R = row[((k0 % DIRS) + DIRS) % DIRS] * (1 - f) + row[(((k0 + 1) % DIRS) + DIRS) % DIRS] * f;
    const d = R + radius - r.length() * s.scale;
    if (d <= 0) continue;
    const out = r.lengthSq() > 1e-12 ? r.clone().normalize().transformDirection(M) : null;
    if (!best || d > best.d) best = { d, out };
  }
  return best;
}

// The deepest any test point of one arm goes into her over a clip.
function depthOf(c, s) {
  let worst = 0;
  for (let k = 0; k <= c.N; k++) {
    const W = fk(c, k);
    const el = at(W, s + "ForeArm"), wr = at(W, s + "Hand"), tip = at(W, TIP(s));
    for (const [n, u, r] of LIMB) {
      const p = n === "hand" ? wr.clone().lerp(tip, 0.6) : el.clone().lerp(wr, u);
      const got = inside(W, p, r);
      if (got) worst = Math.max(worst, got.d);
    }
  }
  return worst;
}

const LIMB = [
  ["elbow", 0.0, 0.04],
  ["fore", 0.5, 0.035],
  ["wrist", 1.0, 0.028],
  ["hand", 1.6, 0.02],
];
function body(c) {
  for (const s of SIDES) {
    const fix = [];
    let any = false, deepest = 0;
    for (let k = 0; k <= c.N; k++) {
      const W = fk(c, k);
      const sh = at(W, s + "Arm"), el = at(W, s + "ForeArm"), wr = at(W, s + "Hand"), tip = at(W, TIP(s));
      const pts = LIMB.map(([n, u, r]) => [n === "hand" ? wr.clone().lerp(tip, 0.6) : el.clone().lerp(wr, u), r]);
      let turn = new T.Quaternion();
      for (let it = 0; it < 8; it++) {
        let worst = null;
        for (const [p0, r] of pts) {
          const p = p0.clone().sub(sh).applyQuaternion(turn).add(sh);
          const got = inside(W, p, r);
          if (got && got.out && (!worst || got.d > worst.d)) worst = { ...got, p };
        }
        if (!worst) break;
        if (it === 0) deepest = Math.max(deepest, worst.d);
        const want = worst.p.clone().addScaledVector(worst.out, worst.d + 0.004);
        const q = new T.Quaternion().setFromUnitVectors(worst.p.clone().sub(sh).normalize(), want.sub(sh).normalize());
        turn = q.multiply(turn);
        any = true;
      }
      fix.push(turn);
    }
    if (!any) continue;
    const N = c.N;
    const wrap = (i) => (c.loop ? ((i % N) + N) % N : Math.max(0, Math.min(N, i)));
    const vec = fix.map((q) => {
      const w = Math.min(1, Math.abs(q.w)), a = 2 * Math.acos(w), sg = q.w < 0 ? -1 : 1;
      const n = Math.sqrt(Math.max(1e-12, 1 - w * w));
      return new T.Vector3(q.x * sg, q.y * sg, q.z * sg).multiplyScalar(a / n);
    });
    // The turn must cover each frame's need, yet change slowly: its size is the upper envelope of
    // the needs with a slope of RATE per frame (so it eases in and out), its axis a wide weighted
    // average of the needed axes (so it never swings between two fixes from one frame to the next).
    const RATE = (3 * Math.PI) / 180;
    const mag = vec.map((_, k) => {
      let m = 0;
      for (let j = -N; j <= N; j++) {
        const i = c.loop ? wrap(k + j) : k + j;
        if (i < 0 || i > N) continue;
        m = Math.max(m, vec[i].length() - RATE * Math.abs(j));
      }
      return m;
    });
    const blur = vec.map((_, k) => {
      if (mag[k] < 1e-5) return new T.Vector3();
      const acc = new T.Vector3();
      for (let j = -8; j <= 8; j++) {
        const i = c.loop ? wrap(k + j) : k + j;
        if (i < 0 || i > N) continue;
        acc.addScaledVector(vec[i], Math.exp(-(j * j) / 18));
      }
      for (let j = 9; acc.length() < 1e-6 && j <= N; j++)  // far from any need: the nearest one's axis
        for (const i of [k - j, k + j].map((x) => (c.loop ? wrap(x) : x)))
          if (i >= 0 && i <= N && vec[i].length() > 1e-6) acc.add(vec[i]);
      if (acc.length() < 1e-6) return new T.Vector3();
      return acc.normalize().multiplyScalar(mag[k]);
    });
    let peak = 0, frames = 0;
    for (let k = 0; k <= N; k++) {
      const v = blur[k];
      if (v.length() < 1e-5) continue;
      frames++, (peak = Math.max(peak, v.length()));
      const Rw = new T.Quaternion().setFromAxisAngle(v.clone().normalize(), v.length());
      const P = rotOf(fk(c, k).get(parent[idx.get(s + "Arm")]));
      c.q[s + "Arm"][k] = P.clone().invert().multiply(Rw).multiply(P).multiply(c.q[s + "Arm"][k]);
    }
    c.dirty.add(s + "Arm");
    const after = depthOf(c, s);
    c.log.push(`body ${s}: ${(deepest * 1000).toFixed(0)} mm deep at most -> ${(after * 1000).toFixed(0)} mm, arm turned out on ${frames} frames, ${deg(peak).toFixed(1)} deg at most`);
  }
}

// ------------------------------------------------------------------ run
const clips = json.animations.map(loadClip);
const report = [];
for (const c of clips) {
  if (only && !only.has(c.name)) continue;
  if (STEPS.has("calm")) legNoise(c), calm(c);
  if (STEPS.has("whip")) whip(c);
  if (STEPS.has("knee")) knee(c);
  if (STEPS.has("calm")) flick(c);
  if (STEPS.has("bend")) bend(c);
  if (STEPS.has("body")) body(c), body(c);
  if (STEPS.has("depth")) for (const s of SIDES) report.push(`DEPTH ${c.name} ${s} ${(depthOf(c, s) * 1000).toFixed(0)}`);
  for (const b of BODY) {
    const q = c.q[b];
    for (let k = 1; k < q.length; k++) if (q[k].dot(q[k - 1]) < 0) q[k].set(-q[k].x, -q[k].y, -q[k].z, -q[k].w);
  }
  for (const l of c.log) report.push(`${c.name} ${l}`);
}

// ------------------------------------------------------------------ glb out: new samplers for changed channels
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
const setChannel = (c, input, node, path, rows, type) => {
  const n = type === "VEC4" ? 4 : 3;
  const data = Buffer.alloc(rows.length * n * 4);
  rows.forEach((r, k) => r.forEach((v, j) => data.writeFloatLE(v, (k * n + j) * 4)));
  json.accessors.push({ bufferView: addView(data), componentType: 5126, count: rows.length, type,
    ...(type === "VEC3" ? { min: [0, 1, 2].map((j) => Math.min(...rows.map((r) => r[j]))), max: [0, 1, 2].map((j) => Math.max(...rows.map((r) => r[j]))) } : {}) });
  c.anim.samplers.push({ input, output: json.accessors.length - 1, interpolation: "LINEAR" });
  const sIdx = c.anim.samplers.length - 1;
  const ch = c.anim.channels.find((x) => x.target.node === node && x.target.path === path);
  if (ch) ch.sampler = sIdx;
  else c.anim.channels.push({ sampler: sIdx, target: { node, path } });
};
for (const c of clips) {
  if (!c.dirty.size) continue;
  const times = Buffer.alloc((c.N + 1) * 4);
  for (let k = 0; k <= c.N; k++) times.writeFloatLE(Math.min(c.dur, k * DT), k * 4);
  json.accessors.push({ bufferView: addView(times), componentType: 5126, count: c.N + 1, type: "SCALAR", min: [0], max: [c.dur] });
  const input = json.accessors.length - 1;
  for (const b of c.dirty) {
    if (b === "HipsT") setChannel(c, input, idx.get("Hips"), "translation", c.hips.map((v) => v.toArray()), "VEC3");
    else setChannel(c, input, idx.get(b), "rotation", c.q[b].map((q) => q.toArray()), "VEC4");
  }
}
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
console.log(report.join("\n"));
console.log(`QXPOLISH ${clips.filter((c) => c.dirty.size).length} clips changed, steps ${[...STEPS].join(",")}, wrote ${dst}`);
