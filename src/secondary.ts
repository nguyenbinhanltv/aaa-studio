import * as T from "three";
const V=T.Vector3;
type Bone = (key: string) => T.Object3D;

// Residual world-space two-link IK after motion matching stretches the root
// stride. Keep the baked knee plane and the foot's animated world rotation.
export function footLocks(bone: Bone) {
  const a = new V(),
    b = new V(),
    c = new V(),
    axis = new V(),
    pole = new V(),
    knee = new V(),
    target = new V(),
    v = new V(),
    w = new V();
  const footQ = new T.Quaternion(),
    parentQ = new T.Quaternion(),
    q = new T.Quaternion();
  const legs = ["Left", "Right"].map((s) => ({
    side: s === "Left" ? "fl" : "fr",
    a: bone(s + "UpLeg"),
    b: bone(s + "Leg"),
    c: bone(s + "Foot"),
    key: "",
    lock: new V(),
    // How far the foot is being held from where the clip puts it.
    off: new V(),
    // Which way the knee last pointed, in the pelvis' frame.
    bend: new V(),
    // For `lift`: where the ankle was put last frame, and how far it is raised.
    prev: new V(),
    primed: false,
    up: 0,
    goal: new V(),
    speed: 0,
    low: false,
  }));
  function rotate(joint: T.Object3D, from: T.Vector3, to: T.Vector3) {
    joint.parent!.getWorldQuaternion(parentQ);
    q.setFromUnitVectors(from.normalize(), to.normalize())
      .multiply(parentQ)
      .premultiply(parentQ.invert());
    joint.quaternion.premultiply(q);
    joint.updateMatrixWorld(true);
  }
  // Bend the leg so the ankle sits on `target`, keeping the knee's plane and the
  // foot's world rotation.
  function solve(leg: (typeof legs)[number]) {
    leg.a.getWorldPosition(a);
    leg.b.getWorldPosition(b);
    leg.c.getWorldQuaternion(footQ);
    const l1 = a.distanceTo(b),
      l2 = b.distanceTo(c),
      dist = Math.min(l1 + l2 - 0.0001, Math.max(0.01, a.distanceTo(target)));
    axis.subVectors(target, a).normalize();
    pole.subVectors(b, a);
    pole.addScaledVector(axis, -pole.dot(axis));
    // A straight leg has no knee direction of its own: what is left of it is
    // noise, and a leg bent along noise flicks its knee from side to side. The
    // straighter the leg, the more the knee keeps the way it last pointed.
    leg.a.parent!.getWorldQuaternion(parentQ);
    const own = T.MathUtils.smoothstep(pole.length(), 0.008, 0.05);
    if (!leg.bend.lengthSq())
      leg.bend.copy(pole).normalize().applyQuaternion(q.copy(parentQ).invert());
    pole
      .normalize()
      .multiplyScalar(own)
      .addScaledVector(v.copy(leg.bend).applyQuaternion(parentQ), 1 - own);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    leg.bend.copy(pole).applyQuaternion(q.copy(parentQ).invert());
    const along = (l1 * l1 + dist * dist - l2 * l2) / (2 * dist);
    knee
      .copy(a)
      .addScaledVector(axis, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
    rotate(leg.a, v.subVectors(b, a), w.subVectors(knee, a));
    leg.c.getWorldPosition(c);
    rotate(leg.b, v.subVectors(c, knee), w.subVectors(target, knee));
    leg.c.quaternion
      .copy(leg.b.getWorldQuaternion(parentQ).invert())
      .multiply(footQ);
  }
  /**
   * @param floor lowest world height an ankle may reach; the procedural lean and
   *   blends between clips can push a planted foot through the paving.
   * @param spin how fast she is turning on the spot, rad/s
   * @param lift highest an ankle near the floor is raised while it is carried across the ground faster than
   *   a planted foot moves, so it steps instead of skating (0: off)
   */
  return (
    dt: number,
    serial: number,
    p: number,
    windows: [string, number, number][],
    floor = -Infinity,
    spin = 0,
    lift = 0,
    reset = false,
  ) => {
    for (const leg of legs) {
      if (reset) {
        leg.key = "";
        leg.off.setScalar(0);
        leg.bend.setScalar(0);
        leg.primed = false;
        leg.up = 0;
      }
      leg.c.getWorldPosition(c);
      if (c.y < floor) {
        target.copy(c).setY(floor);
        solve(leg);
      }
    }
    for (const leg of legs) {
      const window = windows.find(
        ([side, start, end]) =>
          leg.side === side && p >= start && p <= end + 0.054,
      );
      leg.c.getWorldPosition(c);
      if (window) {
        const key = serial + "-" + window[1];
        if (leg.key !== key) {
          leg.key = key;
          // Plant where the foot is being shown, which is not where the clip
          // has it if the last move was still holding it.
          leg.lock.copy(c).add(leg.off);
        }
        // A strike snaps her round to face the target. While she is whipping
        // round the plant goes with the clip's foot, and only settles as the
        // turn does: held from the first frame, the foot would stop dead for a
        // frame and then be torn loose.
        leg.lock.lerp(c, T.MathUtils.smoothstep(Math.abs(spin), 3, 9));
        // The hold gives way as the clip's foot leaves it behind (she turns to
        // face the target, a dash carries her off), as the clip lifts the foot
        // off the ground (a plant that runs into a leap's take-off would drag
        // the foot along the paving and then let it fly), and at the end of its
        // window.
        const far = c.distanceTo(leg.lock),
          hold =
            (1 - T.MathUtils.smoothstep(far, 0.16, 0.36)) *
            (1 - T.MathUtils.smoothstep(c.y - leg.lock.y, 0.03, 0.13)) *
            (1 - T.MathUtils.smoothstep(p, window[2], window[2] + 0.054));
        leg.off.subVectors(leg.lock, c).multiplyScalar(hold);
      } else {
        // No plant: whatever the foot was held by eases out instead of being
        // dropped in one frame (a cancel into a move that plants nothing).
        leg.key = "";
        leg.off.multiplyScalar(Math.exp(-dt * 30));
      }
      leg.goal.addVectors(c, leg.off);
      const speed = leg.primed && dt > 0 ? Math.hypot(leg.goal.x - leg.prev.x, leg.goal.z - leg.prev.z) / dt : 0;
      leg.prev.copy(leg.goal);
      leg.primed = true;
      // a jump of metres in a frame is a cut, not a foot moving
      leg.speed = speed < 30 ? speed : 0;
      leg.low = c.y < floor + 0.04;
    }
    for (const leg of legs) {
      target.copy(leg.goal);
      if (lift > 0) {
        // A step: this foot is carried over the ground faster than the other one moves. When both go
        // together she is being moved as a whole (a run starting, a lunge): raising both would float her.
        const other = legs[0] === leg ? legs[1] : legs[0];
        const rel = leg.speed - other.speed;
        const want = leg.low ? T.MathUtils.clamp((rel - 0.6) * 0.015, 0, lift) : 0;
        leg.up += (want - leg.up) * (1 - Math.exp(-Math.max(dt, 0) * (want > leg.up ? 30 : 12)));
        target.y += leg.up;
      }
      if (leg.off.lengthSq() < 1e-7 && leg.up < 1e-4) continue;
      if (target.y < floor) target.y = floor;
      leg.c.getWorldPosition(c); // solve() measures the shin to this leg's own ankle
      solve(leg);
    }
  };
}

export type BoneChainSpec = {
  bones: string[];
  stiffness: number;
  drag: number;
  gravity: number;
  air: number;
  maxAngle: number;
  radius: number;
  collide?: boolean;
  /** Ignore a body capsule the link's own joint sits in: from inside it there is no side to push the
   * tip out to, and the push flips from frame to frame (Qingxiao's sleeves start in the forearm's). */
  skipInside?: boolean;
  /** What the angle clamp and the capsules move a tip by is not turned into speed. Verlet reads a
   * push as velocity, so a tip pushed out bounced back past the clamp the next frame and the
   * sleeve tips flicked 30-50 degrees a frame (Qingxiao). */
  steady?: boolean;
  /** Fastest a link may turn against its parent, rad/s: the hard angle clamp can move a tip that
   * sits outside it to the far side of its cone in one frame (Qingxiao). */
  maxTurn?: number;
  /** rin C2: when the body moves further than this in one frame (dash, teleport, form change),
   * the chain is carried along with it instead of dragged after it. */
  carry?: number;
};

/**
 * Frame-rate-independent multi-bone SpringBone solver driving real SkinnedMesh
 * secondary bone chains (hair, flowing sleeves, waist sashes, celestial hagoromo)
 * with humanoid capsule colliders and zero per-frame allocations.
 */
export function boneSpringChains(
  bone: Bone,
  specs: BoneChainSpec[],
  /** rin C2: more body capsules [from bone, to bone, radius] for this rig. */
  extra: readonly (readonly [string, string, number])[] = [],
) {
  const capsuleDefs = [
    ["Hips", "Spine1", 0.135],
    ["Spine1", "Neck", 0.145],
    ["LeftUpLeg", "RightUpLeg", 0.118],
    ["LeftUpLeg", "LeftLeg", 0.095],
    ["RightUpLeg", "RightLeg", 0.095],
    ["LeftLeg", "LeftFoot", 0.062],
    ["RightLeg", "RightFoot", 0.062],
    ["LeftArm", "LeftForeArm", 0.056],
    ["RightArm", "RightForeArm", 0.056],
    ["LeftForeArm", "LeftHand", 0.05],
    ["RightForeArm", "RightHand", 0.05],
    ["Head", "Head", 0.102],
  ] as const;

  const bodies = [...capsuleDefs, ...extra].map(([a, b, r]) => ({
    a,
    b,
    r,
    start: new V(),
    span: new V(),
  }));

  type Link = {
    obj: T.Object3D;
    restQ: T.Quaternion;
    restLocalDir: T.Vector3;
    length: number;
    tip: T.Vector3;
    prev: T.Vector3;
    ready: boolean;
    /** The local rotation shown last frame (maxTurn). */
    shown?: T.Quaternion;
  };

  const chains = specs
    .map((spec) => {
      const objs = spec.bones.map((n) => bone(n)).filter((o): o is T.Object3D => !!o);
      if (objs.length === 0) return null;
      const links: Link[] = objs.map((obj, idx) => {
        const next = objs[idx + 1];
        const dir = new V(0, 1, 0);
        let length = 0.16;
        if (next && next.position.lengthSq() > 1e-6) {
          length = next.position.length();
          dir.copy(next.position).normalize();
        } else if (idx > 0 && obj.position.lengthSq() > 1e-6) {
          length = obj.position.length() * 0.9;
        }
        return {
          obj,
          restQ: obj.quaternion.clone(),
          restLocalDir: dir,
          length,
          tip: new V(),
          prev: new V(),
          ready: false,
        };
      });
      return { spec, links };
    })
    .filter((c): c is { spec: BoneChainSpec; links: Link[] } => !!c);

  const hips = new V();
  const lastHips = new V(Infinity, 0, 0),
    jump = new V(); // rin C2
  const neck = new V();
  const up = new V();
  const wind = new V();
  const air = new V();
  const headW = new V();
  const restTipW = new V();
  const restDirW = new V();
  const vel = new V();
  const d = new V();
  const pt = new V();
  const normal = new V();
  const parentInvQ = new T.Quaternion();
  const boneWorldQ = new T.Quaternion();
  const localRest = new V();
  const localCur = new V();
  const aimQ = new T.Quaternion();
  const clampAxis = new V();
  const clampQ = new T.Quaternion();
  const nearW = new V();
  const freeTip = new V();
  const headInside = (c: (typeof bodies)[number], rad: number) => {
    const lenSq = c.span.lengthSq();
    const t = lenSq > 1e-6 ? T.MathUtils.clamp(nearW.subVectors(headW, c.start).dot(c.span) / lenSq, 0, 1) : 0;
    return nearW.copy(c.start).addScaledVector(c.span, t).distanceToSquared(headW) < rad * rad;
  };
  let time = 0;

  return {
    reset() {
      for (const c of chains) {
        for (const l of c.links) {
          l.obj.quaternion.copy(l.restQ);
          l.ready = false;
          l.shown = undefined;
        }
      }
    },
    update(dt: number, velocity: T.Vector3) {
      if (dt <= 0) return;
      time += dt;

      // Reset to animated rest pose before applying spring offset (zero cumulative drift!)
      for (const c of chains) {
        for (const l of c.links) l.obj.quaternion.copy(l.restQ);
      }
      bone("Hips").getWorldPosition(hips);
      // rin C2: a jump of the whole body is not a gust: carry those chains along.
      if (lastHips.x !== Infinity) {
        jump.subVectors(hips, lastHips);
        for (const c of chains) {
          const far = c.spec.carry;
          if (far && jump.lengthSq() > far * far)
            for (const l of c.links)
              if (l.ready) {
                l.tip.add(jump);
                l.prev.add(jump);
              }
        }
      }
      lastHips.copy(hips);
      bone("Neck").getWorldPosition(neck);
      up.subVectors(neck, hips).normalize();

      for (const c of bodies) {
        bone(c.a).getWorldPosition(c.start);
        if (c.a === c.b) {
          c.span.set(0, 0, 0);
          c.start.addScaledVector(up, 0.085);
        } else {
          bone(c.b).getWorldPosition(c.span).sub(c.start);
        }
      }

      const swell = 0.5 + 0.5 * Math.sin(time * 0.48 + 0.9);
      const gust = Math.max(0, Math.sin(time * 0.85) + Math.sin(time * 1.62 + 1.8) - 1.1) * 1.3;
      wind
        .set(0.74, 0.08, 0.66)
        .multiplyScalar(0.18 + 0.25 * swell + 0.85 * gust)
        .applyAxisAngle(up.set(0, 1, 0), 0.45 * Math.sin(time * 0.22));
      air.copy(velocity).clampLength(0, 9.0).multiplyScalar(-0.42).add(wind);

      const clampedDt = Math.min(dt, 0.045);
      const steps = Math.max(1, Math.ceil(clampedDt * 120));
      const h = clampedDt / steps;

      for (const { spec, links } of chains) {
        for (let li = 0; li < links.length; li++) {
          const l = links[li];
          l.obj.updateWorldMatrix(true, false);
          l.obj.getWorldPosition(headW);
          l.obj.getWorldQuaternion(boneWorldQ);

          // Rest tip position in world space
          restDirW.copy(l.restLocalDir).applyQuaternion(boneWorldQ).normalize();
          restTipW.copy(headW).addScaledVector(restDirW, l.length);

          if (!l.ready || l.tip.distanceToSquared(restTipW) > 1.8) {
            l.tip.copy(restTipW);
            l.prev.copy(restTipW);
            l.ready = true;
          }

          const dragFactor = Math.exp(-spec.drag * h);
          const flutter = 0.08 * Math.sin(time * 5.2 - li * 0.9);

          for (let k = 0; k < steps; k++) {
            vel.subVectors(l.tip, l.prev).multiplyScalar(dragFactor);
            l.prev.copy(l.tip);

            // Spring pull toward animated rest + inertia/wind + subtle gravity
            d.subVectors(restTipW, l.tip).multiplyScalar(spec.stiffness * h * h);
            l.tip.add(vel).add(d);
            l.tip.addScaledVector(air, spec.air * (0.45 + 0.55 * (li / Math.max(1, links.length - 1))) * h * h);
            l.tip.y -= spec.gravity * h * h;
            l.tip.x += flutter * h * h;

            // Project to exact bone length
            d.subVectors(l.tip, headW);
            if (d.lengthSq() < 1e-8) d.copy(restDirW);
            d.normalize();
            if (spec.steady) freeTip.copy(headW).addScaledVector(d, l.length);

            // Clamp maximum angular deflection against rest axis to guarantee anti-pinch deformation
            const cosA = T.MathUtils.clamp(d.dot(restDirW), -1, 1);
            const ang = Math.acos(cosA);
            if (ang > spec.maxAngle) {
              clampAxis.crossVectors(restDirW, d);
              if (clampAxis.lengthSq() > 1e-8) {
                clampAxis.normalize();
                clampQ.setFromAxisAngle(clampAxis, spec.maxAngle);
                d.copy(restDirW).applyQuaternion(clampQ);
              }
            }
            l.tip.copy(headW).addScaledVector(d, l.length);

            // Capsule collision resolution (keeps hair/sleeves/sashes/hagoromo outside torso, thighs & arms)
            if (spec.collide !== false) {
              for (const c of bodies) {
                const lenSq = c.span.lengthSq();
                const t =
                  lenSq > 1e-6 ? T.MathUtils.clamp(d.subVectors(l.tip, c.start).dot(c.span) / lenSq, 0, 1) : 0;
                pt.copy(c.start).addScaledVector(c.span, t);
                const rad = c.r + spec.radius;
                if (spec.skipInside && headInside(c, rad)) continue;
                if (normal.subVectors(l.tip, pt).lengthSq() < rad * rad) {
                  if (normal.lengthSq() < 1e-8) normal.set(0, 0, 1);
                  l.tip.copy(pt).add(normal.setLength(rad));
                  d.subVectors(l.tip, headW).normalize();
                  l.tip.copy(headW).addScaledVector(d, l.length);
                }
              }
            }
            if (l.tip.y < 0.03) l.tip.y = 0.03;
            if (spec.steady) l.prev.add(freeTip.subVectors(l.tip, freeTip));
          }

          // Compute shortest-arc local aim rotation relative to parent bone
          if (l.obj.parent) {
            l.obj.parent.getWorldQuaternion(parentInvQ).invert();
            localRest.copy(restDirW).applyQuaternion(parentInvQ).normalize();
            localCur.subVectors(l.tip, headW).applyQuaternion(parentInvQ).normalize();
            if (localRest.lengthSq() > 0.5 && localCur.lengthSq() > 0.5) {
              aimQ.setFromUnitVectors(localRest, localCur);
              l.obj.quaternion.copy(aimQ).multiply(l.restQ);
              if (spec.maxTurn) {
                if (l.shown) l.obj.quaternion.copy(l.shown.rotateTowards(l.obj.quaternion, spec.maxTurn * clampedDt));
                else l.shown = l.obj.quaternion.clone();
              }
              l.obj.updateMatrixWorld(true);
            }
          }
        }
      }
    },
  };
}
