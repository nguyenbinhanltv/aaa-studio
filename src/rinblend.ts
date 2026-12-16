import * as T from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";

// Rin's runtime smoothness (upgrade C2), wired into actors.ts, locomotion.ts,
// posture.ts, secondary.ts, rinforms.ts, dualform.ts and main.ts by
// tools/patches/wire-rin-C2.py:
//   - inertial blending: a clip change plays only the new clip and carries the
//     pose difference over as an offset that dies away (inertia below);
//   - a small idle gesture after she has stood still a while (idleLife);
//   - dodge afterimages in the outline of the body she wears (bodyGhosts).
// ?showcase=1 is a frame-stepped capture that must stay bit-for-bit as it was:
// everything here is off there. ?blend=classic keeps the weight cross-fade, so
// the two ways of changing clips can be compared; the rest stays on.
const query = typeof location === "undefined" ? "" : location.search;
export const showcaseMode = /[?&]showcase\b/.test(query);
/** The C2 behaviours (hand-overs, starts and stops, lean, idle life, springs). */
export const live = !showcaseMode;
/** Clip changes by inertial blending; off with ?blend=classic and in the showcase. */
export const inertial = live && !/[?&]blend=classic\b/.test(query);

/** Time spent in this file's per-frame work, for work/rin-ref/blendcheck.mjs. */
export const blendStats = { ms: 0, frames: 0, blends: 0, gestures: 0 };
if (live && /[?&](formQA|qa)\b/.test(query))
  (globalThis as { __rinblend?: typeof blendStats }).__rinblend = blendStats;
const now = () => performance.now();

// The offset x(t) follows a critically damped spring toward zero,
//   x(t) = (x0 + (v0 + w x0) t) e^(-w t),  w = K / fade,
// started with the velocity that keeps her moving as she was: v0 is the old
// motion's velocity less the new clip's, so the first frames carry on at the old
// speed and the new clip's own speed takes over as the offset dies. A window over
// the last 40% of the fade brings it to exactly zero at the fade's end.
const K = 4,
  LEG = /(UpLeg|Leg|Foot|Toe)/,
  MAX_V = 20, // rad/s: a cap on the carried-over spin
  // Share of the old motion's velocity carried into the new clip. All of it keeps
  // a fast cut sweeping on past its hand-over (a chain stage leaves mid-follow-
  // through at swingEnd); a part of it still avoids a dead stop.
  CARRY = 0.35;
const window = (u: number) => 1 - T.MathUtils.smoothstep(u, 0.6, 1);
// Rotation vector (axis * angle) of a unit quaternion, the short way round.
function log(q: T.Quaternion, out: T.Vector3) {
  const sg = q.w < 0 ? -1 : 1,
    x = q.x * sg,
    y = q.y * sg,
    z = q.z * sg,
    w = q.w * sg,
    s = Math.sqrt(x * x + y * y + z * z);
  if (s < 1e-9) return out.set(2 * x, 2 * y, 2 * z);
  const k = (2 * Math.atan2(s, w)) / s;
  return out.set(x * k, y * k, z * k);
}
function exp(v: T.Vector3, out: T.Quaternion) {
  const a = v.length();
  if (a < 1e-9) return out.set(v.x / 2, v.y / 2, v.z / 2, 1).normalize();
  const s = Math.sin(a / 2) / a;
  return out.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2));
}

/**
 * Inertial blending over `bones` (local rotations) and the hips (local
 * position). Per frame, in this order:
 *   restore()  before the mixer: puts back the clip's own pose wherever an
 *              offset was added (the mixer only writes values that changed);
 *   apply(dt)  after the mixer: remembers the clip's pose and adds the offset.
 * start(fade, holdFeet) at a clip change: on the next apply the offset is taken
 * between where the old motion would have gone this frame and the new clip's
 * pose; the frame after, the new clip's velocity is known and the offset's own
 * velocity is set from it. Leg bones held by `holdFeet` keep the whole offset
 * (and no velocity) for that many frames. No allocation per frame.
 */
export function inertia(bones: T.Object3D[], hips: T.Object3D) {
  const n = bones.length,
    raw = bones.map((b) => b.quaternion.clone()),
    raw0 = bones.map((b) => b.quaternion.clone()),
    shown = bones.map((b) => b.quaternion.clone()),
    before = bones.map((b) => b.quaternion.clone()),
    x0 = bones.map(() => new T.Vector3()),
    v0 = bones.map(() => new T.Vector3()),
    leg = bones.map((b) => LEG.test(b.name)),
    rawP = hips.position.clone(),
    raw0P = hips.position.clone(),
    shownP = hips.position.clone(),
    beforeP = hips.position.clone(),
    x0P = new T.Vector3(),
    v0P = new T.Vector3(),
    q = new T.Quaternion(),
    x = new T.Vector3(),
    v = new T.Vector3();
  let t = 0,
    len = 0,
    w = 0,
    hold = 0,
    legT = 0,
    lastDt = 0,
    pending = false,
    snapped = false,
    needVelocity = false,
    active = false,
    touched = false;
  // x(t) for one channel into `x`; held feet start their own fade, from rest,
  // when the hold ends (legT is how long they have been fading).
  const at = (a: T.Vector3, b: T.Vector3, still: boolean, feet = false) => {
    if (still) return x.copy(a);
    const u = feet ? legT : t;
    const e = Math.exp(-w * u) * window(u / len);
    return x
      .copy(a)
      .multiplyScalar(1 + w * u)
      .addScaledVector(b, feet ? 0 : u)
      .multiplyScalar(e);
  };
  return {
    start(fade: number, holdFeet = 0) {
      pending = true;
      legT = holdFeet > 0 ? 0 : fade;
      len = fade;
      w = K / fade;
      hold = holdFeet;
      t = 0;
      blendStats.blends++;
    },
    restore() {
      if (!touched) return;
      const s = now();
      for (let i = 0; i < n; i++) bones[i].quaternion.copy(raw[i]);
      hips.position.copy(rawP);
      touched = false;
      blendStats.ms += now() - s;
    },
    apply(dt: number) {
      const s = now();
      for (let i = 0; i < n; i++) raw[i].copy(bones[i].quaternion);
      rawP.copy(hips.position);
      if (snapped) snapped = pending = active = false;
      if (pending) {
        pending = false;
        active = len > 0;
        needVelocity = true;
        t = 0;
        const k = lastDt > 0 ? dt / lastDt : 0;
        for (let i = 0; i < n; i++) {
          // Where the old motion goes this frame: last step, once more.
          log(q.copy(before[i]).invert().premultiply(shown[i]), v);
          v0[i].copy(v).multiplyScalar(lastDt > 0 ? CARRY / lastDt : 0);
          exp(v.multiplyScalar(k * CARRY), q).multiply(shown[i]);
          raw0[i].copy(raw[i]).invert();
          log(q.multiply(raw0[i]), x0[i]);
          raw0[i].copy(raw[i]);
        }
        v0P.subVectors(shownP, beforeP).multiplyScalar(lastDt > 0 ? CARRY / lastDt : 0);
        x0P.copy(shownP).addScaledVector(v0P, dt).sub(rawP);
        raw0P.copy(rawP);
      } else if (active && dt > 0) {
        t += dt;
        if (hold > 0) hold--;
        else legT += dt;
        if (needVelocity) {
          // The new clip's own velocity, from its first two frames.
          needVelocity = false;
          for (let i = 0; i < n; i++) {
            log(q.copy(raw0[i]).invert().premultiply(raw[i]), v);
            v0[i].addScaledVector(v, -1 / dt).clampLength(0, MAX_V);
          }
          v0P.addScaledVector(v.subVectors(rawP, raw0P), -1 / dt);
        }
        if (t >= len && legT >= len) active = false;
      }
      if (active) {
        for (let i = 0; i < n; i++) {
          const feet = leg[i] && legT < len;
          exp(at(x0[i], v0[i], needVelocity || (feet && hold > 0), feet), q);
          bones[i].quaternion.premultiply(q);
        }
        hips.position.add(at(x0P, v0P, needVelocity));
        touched = true;
      }
      if (dt > 0) {
        for (let i = 0; i < n; i++) before[i].copy(shown[i]);
        beforeP.copy(shownP);
        lastDt = dt;
      }
      for (let i = 0; i < n; i++) shown[i].copy(bones[i].quaternion);
      shownP.copy(hips.position);
      blendStats.ms += now() - s;
    },
    /** The studio: the next frame is the clip's own pose, whatever was being blended away. */
    snap() {
      snapped = true;
    },
    get active() {
      return active || pending;
    },
  };
}

type Bone = (name: string) => T.Object3D;
const V = T.Vector3;
/**
 * One small gesture after 9-14 s of standing still, then back to the idle:
 * base form, the free (left) hand brushes the hair back from her face, the head
 * leaning into it; Sovereign form, she rolls the sword wrist so the greatsword's
 * tip draws a slow arc on the floor. Built here as a layer over the idle (arm and
 * head only), since no clip exists for either. Seeded, so a run repeats.
 */
export function idleLife(bone: Bone, seed = 20251214) {
  const shoulder = bone("LeftArm"),
    elbow = bone("LeftForeArm"),
    wrist = bone("LeftHand"),
    head = bone("Head"),
    neck = bone("Neck"),
    fore = bone("RightForeArm"),
    hand = bone("RightHand");
  const touched = [shoulder, elbow, head, hand],
    saved = touched.map((b) => b.quaternion.clone());
  let rng = seed % 2147483647;
  const chance = () => (rng = (rng * 16807) % 2147483647) / 2147483647;
  const wait = () => 9 + 5 * chance();
  let still = 0,
    due = wait(),
    playing = -1,
    kind = 0,
    fadeOut = 0,
    dirty = false;
  const BASE = 2.3,
    SOV = 2.8;
  const a = new V(),
    b = new V(),
    c = new V(),
    d = new V(),
    target = new V(),
    pole = new V(),
    sp = new V(),
    ep = new V(),
    wp = new V(),
    hp = new V(),
    axis = new V(),
    q = new T.Quaternion(),
    pq = new T.Quaternion(),
    hq = new T.Quaternion();
  const ease = (x: number) => T.MathUtils.smootherstep(x, 0, 1);
  // Turn bone `o` by the world rotation `r` (premultiplied in world space).
  function worldTurn(o: T.Object3D, r: T.Quaternion) {
    o.parent!.getWorldQuaternion(pq);
    q.copy(pq).invert().multiply(r).multiply(pq);
    o.quaternion.premultiply(q);
    o.updateMatrixWorld(true);
  }
  // Two-bone reach: the left hand toward `target`, by weight w.
  function reach(w: number) {
    shoulder.getWorldPosition(sp);
    elbow.getWorldPosition(ep);
    wrist.getWorldPosition(wp);
    const l1 = sp.distanceTo(ep),
      l2 = ep.distanceTo(wp);
    a.copy(wp).lerp(target, w).sub(sp);
    const dist = T.MathUtils.clamp(a.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999);
    a.normalize();
    // Keep the elbow on the side it already points to (down and out).
    c.subVectors(ep, sp);
    c.addScaledVector(a, -c.dot(a));
    if (c.lengthSq() < 1e-8) c.copy(pole);
    c.normalize();
    const along = (l1 * l1 + dist * dist - l2 * l2) / (2 * dist),
      out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    d.copy(a).multiplyScalar(along).addScaledVector(c, out).add(sp); // new elbow
    b.subVectors(ep, sp).normalize();
    hq.setFromUnitVectors(b, axis.subVectors(d, sp).normalize());
    worldTurn(shoulder, hq);
    elbow.getWorldPosition(ep);
    wrist.getWorldPosition(wp);
    b.subVectors(wp, ep).normalize();
    hq.setFromUnitVectors(b, axis.copy(a).multiplyScalar(dist).add(sp).sub(ep).normalize());
    worldTurn(elbow, hq);
  }
  return {
    /** Before the mixer: undo last frame's gesture (the mixer writes only changes). */
    restore() {
      if (!dirty) return;
      for (let i = 0; i < touched.length; i++) touched[i].quaternion.copy(saved[i]);
      dirty = false;
    },
    /** After the mixer and the blend. `idle` is "base", "sov" or "" (not standing still). */
    update(dt: number, idle: "" | "base" | "sov") {
      if (!live) return;
      const s = now();
      if (!idle) {
        still = 0;
        if (playing >= 0) {
          // Interrupted: let go over a few frames from where it is.
          fadeOut = Math.min(fadeOut || 1, 1);
          playing = -1;
        }
      } else if (playing < 0) {
        still += dt;
        if (still >= due) {
          playing = 0;
          kind = idle === "sov" ? 1 : 0;
          still = 0;
          due = wait();
          blendStats.gestures++;
        }
      }
      let w = 0,
        u = 0;
      if (playing >= 0) {
        playing += dt;
        const len = kind ? SOV : BASE;
        u = playing / len;
        if (u >= 1 || (kind === 1) !== (idle === "sov")) playing = -1;
        else w = ease(Math.min(1, u / 0.28)) * (1 - ease(Math.max(0, (u - 0.62) / 0.38)));
      } else if (fadeOut > 0) {
        fadeOut = Math.max(0, fadeOut - dt / 0.15);
        w = 0;
      }
      if (w > 1e-4) {
        for (let i = 0; i < touched.length; i++) saved[i].copy(touched[i].quaternion);
        dirty = true;
        if (kind === 0) {
          // The hand travels from beside her cheek back over the ear.
          head.updateWorldMatrix(true, false);
          head.getWorldPosition(hp);
          head.getWorldQuaternion(hq);
          const sweep = ease(T.MathUtils.clamp((u - 0.22) / 0.42, 0, 1));
          target
            .set(0.085, T.MathUtils.lerp(0.06, 0.1, sweep), T.MathUtils.lerp(0.07, -0.05, sweep))
            .applyQuaternion(hq)
            .add(hp);
          pole.set(1, -1, -0.4).normalize();
          reach(w);
          // The head leans into the hand, and a little down.
          neck.getWorldPosition(a);
          axis.set(0, 0, 1).applyQuaternion(hq);
          worldTurn(head, hq.setFromAxisAngle(axis, -0.16 * w));
        } else {
          // Roll the wrist about the forearm: the tip sweeps across and back.
          fore.getWorldPosition(a);
          hand.getWorldPosition(b);
          axis.subVectors(b, a).normalize();
          const roll = 0.5 * Math.sin(T.MathUtils.clamp((u - 0.12) / 0.76, 0, 1) * Math.PI * 2) * w;
          worldTurn(hand, hq.setFromAxisAngle(axis, roll));
          // Her eyes follow the tip down.
          axis.set(1, 0, 0);
          head.getWorldQuaternion(hq);
          axis.applyQuaternion(hq);
          worldTurn(head, hq.setFromAxisAngle(axis, 0.12 * w));
        }
      }
      blendStats.ms += now() - s;
    },
    get playing() {
      return playing >= 0;
    },
  };
}

/**
 * Feet kept where they were on the ground for the first frames of a clip change
 * (a dodge out of an attack: two frames, as the brief asks; a change into or
 * between gaits: two frames and a two-frame release, so a planted foot does not
 * skate while the blend turns the legs). Two-bone IK on the hidden rig, after
 * the foot locks; the bodies follow it. start() is called at the clip change,
 * before the new frame has moved her, and reads where the feet were drawn.
 */
export function feetPin(bone: Bone) {
  const legs = ["Left", "Right"].map((s) => ({
    hip: bone(s + "UpLeg"),
    knee: bone(s + "Leg"),
    foot: bone(s + "Foot"),
    at: new V(),
    on: false,
  }));
  const hp = new V(),
    kp = new V(),
    fp = new V(),
    a = new V(),
    c = new V(),
    d = new V(),
    b = new V(),
    to = new V(),
    q = new T.Quaternion(),
    pq = new T.Quaternion(),
    r = new T.Quaternion(),
    u = new T.Quaternion();
  let hold = 0,
    release = 0,
    out = 0;
  function turn(o: T.Object3D, rot: T.Quaternion) {
    o.parent!.getWorldQuaternion(pq);
    q.copy(pq).invert().multiply(rot).multiply(pq);
    o.quaternion.premultiply(q);
    o.updateMatrixWorld(true);
  }
  return {
    start(frames: number, letGo: number, floor: number, onlyLow: boolean) {
      if (!live) return;
      for (const l of legs) {
        l.at.setFromMatrixPosition(l.foot.matrixWorld);
        l.on = !onlyLow || l.at.y - floor < 0.18;
      }
      hold = frames;
      release = out = letGo;
    },
    update(dt: number) {
      if (hold <= 0 && out <= 0) return;
      const s = now();
      const w = hold > 0 ? 1 : out / (release + 1);
      if (dt > 0) {
        if (hold > 0) hold--;
        else out--;
      }
      for (const l of legs) {
        if (!l.on) continue;
        l.hip.updateWorldMatrix(true, false);
        l.hip.getWorldPosition(hp);
        l.knee.getWorldPosition(kp);
        l.foot.getWorldPosition(fp);
        const l1 = hp.distanceTo(kp),
          l2 = kp.distanceTo(fp);
        a.copy(fp).lerp(l.at, w).sub(hp);
        const dist = T.MathUtils.clamp(a.length(), Math.abs(l1 - l2) + 1e-3, (l1 + l2) * 0.999);
        a.normalize();
        // The knee keeps pointing the way it does.
        c.subVectors(kp, hp);
        c.addScaledVector(a, -c.dot(a));
        if (c.lengthSq() < 1e-8) continue;
        c.normalize();
        const along = (l1 * l1 + dist * dist - l2 * l2) / (2 * dist),
          side = Math.sqrt(Math.max(0, l1 * l1 - along * along));
        d.copy(a).multiplyScalar(along).addScaledVector(c, side).add(hp);
        // The foot keeps its own turn in the world.
        l.foot.getWorldQuaternion(r);
        b.subVectors(kp, hp).normalize();
        turn(l.hip, u.setFromUnitVectors(b, to.subVectors(d, hp).normalize()));
        l.knee.getWorldPosition(kp);
        l.foot.getWorldPosition(fp);
        b.subVectors(fp, kp).normalize();
        to.copy(a).multiplyScalar(dist).add(hp).sub(kp).normalize();
        turn(l.knee, u.setFromUnitVectors(b, to));
        l.foot.parent!.getWorldQuaternion(pq);
        l.foot.quaternion.copy(pq.invert().multiply(r));
      }
      blendStats.ms += now() - s;
    },
  };
}

type Spirit = (g: T.Object3D, scene: T.Scene) => {
  tint: { value: T.Color };
  edge: { value: T.Color };
  fade: { value: number };
  mode: { value: number };
  time: { value: number };
};
/**
 * Afterimages for the bodies Rin wears (src/rinforms.ts): one small pool per
 * body, posed from that body's own bones, so the silhouette is the outline she
 * has at that moment and not the hidden rig's.
 */
export function bodyGhosts(scene: T.Scene, spirit: Spirit, bodies: T.Object3D[], count = 5) {
  const pools = bodies.map((body) =>
    Array.from({ length: count }, () => {
      const g = clone(body),
        uniforms = spirit(g, scene),
        pairs: [T.Object3D, T.Object3D][] = [];
      g.traverse((o) => {
        if (o.name === "Halo") o.visible = false;
      });
      body.traverse((o) => {
        if (o instanceof T.Bone) {
          const twin = g.getObjectByName(o.name);
          if (twin) pairs.push([o, twin]);
        }
      });
      g.matrixAutoUpdate = true;
      return { g, uniforms, pairs, life: 0, max: 1 };
    }),
  );
  const at = pools.map(() => 0),
    m = new T.Matrix4(),
    p = new V(),
    s = new V(),
    r = new T.Quaternion();
  return {
    all: pools.flat(),
    /** A ghost of body `index`, moved by `shift` (world) from where the body is. */
    take(index: number, shift: T.Vector3) {
      const pool = pools[index],
        ghost = pool[at[index]++ % pool.length],
        body = bodies[index];
      body.updateWorldMatrix(true, false);
      m.copy(body.matrixWorld).decompose(p, r, s);
      ghost.g.position.copy(p).add(shift);
      ghost.g.quaternion.copy(r);
      ghost.g.scale.copy(s);
      for (const [from, to] of ghost.pairs) {
        to.position.copy(from.position);
        to.quaternion.copy(from.quaternion);
        to.scale.copy(from.scale);
      }
      return ghost;
    },
  };
}
