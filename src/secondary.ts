import * as T from "three";
import { theme } from "./theme";
const V = T.Vector3,
  white = new T.Color(0xffffff);
type Bone = (key: string) => T.Object3D;

// Three tiers of spring chain, each with its own feel. `stiffness` pulls a link
// back to its rest shape, `drag` bleeds its velocity (per second), `gravity`
// and `lift` set how far it hangs at the root and how much of that the tip
// sheds, `air` is how hard the wind and her own movement push on it, and
// `margin` is the clearance it keeps from her body.
const TIERS = {
  // Coat tails: heavy cloth. Slow to start, slow to settle, barely notices a breeze.
  coat: {
    length: 0.072,
    stiffness: 770,
    drag: 12,
    gravity: 1.08,
    lift: 0.25,
    air: 0.62,
    flutter: 0.09,
    margin: 0.05,
  },
  // Hair: light and quick, floats on any gust and settles at once.
  hair: {
    length: 0.043,
    stiffness: 525,
    drag: 17,
    gravity: 0.9,
    lift: 0.54,
    air: 1.25,
    flutter: 0.15,
    margin: 0.016,
  },
  // Ribbons: long, loose and under-damped, so they trail and overshoot.
  ribbon: {
    length: 0.093,
    stiffness: 430,
    drag: 8.5,
    gravity: 1,
    lift: 0.5,
    air: 1,
    flutter: 0.13,
    margin: 0.016,
  },
};
// Model-independent body frame. Bone local rotations include Blender's rest roll.
export function springBones(scene: T.Object3D, bone: Bone, offsets: T.Vector3[], jade=false) {
  const hips = new V(),
    neck = new V(),
    axis = new V(),
    back = new V(),
    up = new V(),
    cross = new V();
  // Capsule colliders: lower torso, ribcage, pelvis (hip to hip), thighs, shins,
  // arms and the skull. `r` keeps a chain's centre line clear of the body;
  // `skin` is the body's own radius there, which the ribbon drawn round that
  // line must not cut into either (a coat tail is 22 cm wide).
  const capsules = [
    ["Hips", "Spine1", 0.152, 0.104],
    ["Spine1", "Neck", 0.166, 0.112],
    ["LeftUpLeg", "RightUpLeg", 0.128, 0.1],
    ["LeftUpLeg", "LeftLeg", 0.105, 0.082],
    ["RightUpLeg", "RightLeg", 0.105, 0.082],
    ["LeftLeg", "LeftFoot", 0.066, 0.05],
    ["RightLeg", "RightFoot", 0.066, 0.05],
    ["LeftArm", "LeftForeArm", 0.062, 0.052],
    ["RightArm", "RightForeArm", 0.062, 0.052],
    ["LeftForeArm", "LeftHand", 0.056, 0.047],
    ["RightForeArm", "RightHand", 0.056, 0.047],
    // The skull: from the head joint to the crown.
    ["Head", "Head", 0.108, 0.104],
  ] as const;
  const bodies = capsules.map(([a, b, r, skin]) => ({
    a,
    b,
    r,
    skin,
    start: new V(),
    span: new V(),
  }));
  const chains = [-1, 1].flatMap((side) =>
    (jade?["coat","hair","ribbon","sleeve"]:["coat","hair","ribbon"]).map((kind) => {
      const coat = kind === "coat",
        hair = kind === "hair",
        tier = TIERS[kind as keyof typeof TIERS]??TIERS.coat,
        sleeve=kind==='sleeve',length = sleeve?.041: tier.length;
      const geom = new T.PlaneGeometry(1, 1, 2, 12);
      const mat = new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
      });
      const col = new T.Float32BufferAttribute(new Float32Array(39 * 3), 3);
      for (let j = 0; j < 39; j++) {
        const trim = j % 3 === (side < 0 ? 0 : 2);
        const color = new T.Color(
          coat
            ? trim
              ? "#8d2140"
              : "#160f21"
            : hair
              ? trim
                ? "#4d354a"
                : "#190e24"
              : trim
                ? "#ffc985"
                : "#99142c",
        );
        if(jade)color.set(hair?(trim?'#9ff6ff':'#389bc2'):sleeve?(trim?'#a8fff8':'#eefcff'):coat?(trim?'#f2d58a':'#8be9f0'):trim?'#ffdf8a':'#5de8ec')
        col.setXYZ(j, color.r, color.g, color.b);
      }
      geom.setAttribute("color", col);
      const mesh = new T.Mesh(geom, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      const nodes = Array.from({ length: 13 }, () => ({
        x: new V(),
        prev: new V(),
      }));
      return {
        side,sleeve,
        coat,
        hair,
        geom,
        mat,
        length,
        tier,
        nodes,
        anchor: new V(),
        last: new V(),
        ready: false,
        previousStep: 1 / 120,
      };
    }),
  );
  const d = new V(),
    vel = new V(),
    force = new V(),
    old = new V(),
    pt = new V(),
    normal = new V(),
    lat = new V(),
    air = new V(),
    wind = new V();
  let time = 0;
  /**
   * @param velocity her ground velocity in world space, m/s
   * @param inverse inverse of her world rotation
   */
  return (dt: number, velocity: T.Vector3, inverse: T.Quaternion) => {
    if (!dt) return;
    // The arena's breeze: a steady drift with slow swells and the odd sharp gust.
    const swell = 0.5 + 0.5 * Math.sin(time * 0.43 + 1.1),
      gust =
        Math.max(0, Math.sin(time * 0.71) + Math.sin(time * 1.37 + 2) - 1.15) *
        1.4;
    wind
      .set(0.78, 0.05, 0.62)
      .multiplyScalar(0.07 + 0.12 * swell + 0.5 * gust)
      .applyAxisAngle(up.set(0, 1, 0), 0.5 * Math.sin(time * 0.19));
    // Moving through still air is the same as the air moving past her.
    air.copy(velocity).clampLength(0, 8.5).multiplyScalar(-0.095).add(wind);
    bone("Hips").getWorldPosition(hips);
    bone("Neck").getWorldPosition(neck);
    up.subVectors(neck, hips).normalize();
    for (const c of bodies) {
      bone(c.a).getWorldPosition(c.start);
      if (c.a === c.b)
        // The head has no end bone: its centre sits 8.5 cm up the neck's line.
        c.span.set(0, 0, 0) && c.start.addScaledVector(up, 0.085);
      else bone(c.b).getWorldPosition(c.span).sub(c.start);
    }
    const steps = Math.max(1, Math.ceil(Math.min(dt, 0.05) * 120)),
      h = Math.min(0.05, dt) / steps;
    time += dt;
    for (const chain of chains) {
      const { coat, hair, nodes, length, side, anchor, last, geom, mat, tier } =
        chain;
      bone(coat ? "LeftUpLeg" : "LeftShoulder").getWorldPosition(axis);
      axis
        .sub(bone(coat ? "RightUpLeg" : "RightShoulder").getWorldPosition(d))
        .normalize();
      back.crossVectors(up, axis).normalize();
      cross.crossVectors(back, up).normalize();
      anchor
        .copy(coat ? hips : neck)
        .addScaledVector(cross, side * (coat ? 0.133 : hair ? 0.079 : 0.107))
        .addScaledVector(back, hair ? 0.09 : coat ? 0.154 : 0.124)
        .addScaledVector(up, coat ? 0.034 : hair ? 0.126 : 0);
      if(chain.sleeve)bone(side<0?'RightForeArm':'LeftForeArm').getWorldPosition(anchor).lerp(bone(side<0?'RightHand':'LeftHand').getWorldPosition(d),.6)
      if (!jade&&!coat && !hair) mat.color.set(theme.core).lerp(white, 0.38);
      const reset = !chain.ready || last.distanceToSquared(anchor) > 1.7;
      if (reset) last.copy(anchor);
      for (let k = 1; k <= steps; k++) {
        nodes[0].x.lerpVectors(last, anchor, k / steps);
        for (let j = 1; j <= 12; j++) {
          const { x, prev } = nodes[j],
            parent = nodes[j - 1].x,
            s = j / 12;
          // Rest direction of the link: hanging, held a little off the body,
          // then bent by the air and by a flutter that grows toward the tip.
          force
            .copy(back)
            .multiplyScalar(0.29 + (coat ? 0.13 : 0.34) * s)
            .addScaledVector(
              cross,
              side * (coat ? 0.17 : 0.068) +
                s *
                  (tier.flutter + 0.3 * gust * tier.air) *
                  Math.sin(5 * time - j * 0.4 + side),
            )
            .addScaledVector(air, tier.air * (0.55 + 0.45 * s));
          force.y -= tier.gravity * (1 - s * tier.lift);
          force.setLength(length);
          if (reset) {
            x.copy(parent).add(force);
            prev.copy(x);
          }
          old.copy(x);
          vel
            .subVectors(x, prev)
            .multiplyScalar(
              Math.exp(-tier.drag * h) * (k === 1 ? h / chain.previousStep : 1),
            )
            .clampLength(0, length * 0.9);
          x.add(vel).addScaledVector(
            force.add(parent).sub(x),
            tier.stiffness * h * h,
          );
          prev.copy(old);
          for (let pass = 0; pass < 2; pass++) {
            x.copy(d.subVectors(x, parent).setLength(length)).add(parent);
            for (const c of bodies) {
              const amount = T.MathUtils.clamp(
                d.subVectors(x, c.start).dot(c.span) /
                  Math.max(0.0001, c.span.lengthSq()),
                0,
                1,
              );
              pt.copy(c.start).addScaledVector(c.span, amount);
              const radius = c.r + tier.margin;
              if (normal.subVectors(x, pt).lengthSq() < radius * radius)
                x.copy(pt).add(normal.setLength(radius));
            }
            x.y = Math.max(0.027, x.y);
          }
        }
      }
      // Feed the collision-resolved displacement back into the skinned
      // garment and hair in model space, including their depth pass.
      if (coat || hair) {
        const offset = offsets[(coat ? 0 : 2) + (side > 0 ? 1 : 0)];
        offset.subVectors(nodes[8].x, anchor).applyQuaternion(inverse);
        offset.y += length * 7;
        offset
          .multiplyScalar(coat ? 0.31 : 0.13)
          .clampLength(0, coat ? 0.126 : 0.031);
      }
      chain.previousStep = h;
      chain.ready = true;
      last.copy(anchor);
      const pos = geom.attributes.position;
      for (let j = 0; j <= 12; j++) {
        const s = j / 12,
          x = nodes[j].x;
        const width = jade
          ? chain.sleeve
            ? 0.02 * (1 - 0.5 * s ** 3)
            : coat
              ? 0.024 * (1 - 0.55 * s ** 4)
              : hair
                ? 0.013 * (1 - s ** 2)
                : 0.016 * (1 - s ** 4)
          : chain.sleeve
            ? 0.083 * (1 - 0.55 * s ** 4)
            : coat
              ? 0.112 * (1 + 0.22 * s) * (1 - 0.74 * s ** 6)
              : hair
                ? 0.025 * (1 - s ** 2)
                : 0.032 * (1 - s ** 4);
        d.subVectors(
          nodes[Math.min(12, j + 1)].x,
          nodes[Math.max(0, j - 1)].x,
        ).normalize();
        lat.copy(cross).addScaledVector(d, -d.dot(cross)).normalize();
        for (let i = -1; i <= 1; i++) {
          pt.copy(x)
            .addScaledVector(lat, i * width)
            .addScaledVector(back, (i === 0 ? 0.14 : -0.12) * width);
          // The centre line is kept off her body; the cloth's edges are not, so
          // each drawn vertex is lifted out of whatever it would cut into. Not
          // the first rows: a strip starts on her.
          if (j > 2)
            for (const c of bodies) {
              const amount = T.MathUtils.clamp(
                d.subVectors(pt, c.start).dot(c.span) /
                  Math.max(0.0001, c.span.lengthSq()),
                0,
                1,
              );
              old.copy(c.start).addScaledVector(c.span, amount);
              const radius = c.skin + 0.006;
              if (normal.subVectors(pt, old).lengthSq() < radius * radius)
                pt.copy(old).add(normal.setLength(radius));
            }
          pos.setXYZ(3 * j + i + 1, pt.x, pt.y, pt.z);
        }
      }
      pos.needsUpdate = true;
    }
  };
}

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
   */
  return (
    dt: number,
    serial: number,
    p: number,
    windows: [string, number, number][],
    floor = -Infinity,
    spin = 0,
  ) => {
    for (const leg of legs) {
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
      if (leg.off.lengthSq() < 1e-7) continue;
      target.addVectors(c, leg.off);
      if (target.y < floor) target.y = floor;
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
