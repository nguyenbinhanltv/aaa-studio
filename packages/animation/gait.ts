// A way of going as a formula: at each moment of its cycle a pose, worked out for the body that goes. The shoe comes first: on
// the floor it rolls and does not slide (shoe.ts), and in the air it leaves on its tip and lands on its heel. The hips are
// then no higher than the standing legs reach, and trunk and arms swing against the legs.
import * as T from "three";
import { carry, placeOf, type Body, type Frame } from "./body";
import { SIDES, type Human, type Side } from "./human";
import { shoesOf, solve } from "./solve";
import { spotAt, standsOn, toesOver } from "./shoe";
import type { Arm, Gait, Leg, Pose, V3 } from "./text";

const TAU = Math.PI * 2,
  RAD = Math.PI / 180;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
/** From 0 to 1, standing still at both ends. */
const ease = (x: number) => {
  const t = clamp(x);
  return t * t * t * (t * (6 * t - 15) + 10);
};
/** From 0 to 1 with a steady middle: under way after `RAMP` of the time, and slowing down for as long. */
const RAMP = 0.3;
const steady = (x: number) => {
  const t = clamp(Math.min(x, 1 - x) / RAMP),
    way = t < 1 ? RAMP * (t ** 3 - t ** 4 / 2) : Math.min(x, 1 - x) - RAMP / 2,
    done = way / (1 - RAMP);
  return x < 0.5 ? done : 1 - done;
};
/** A curve through points [x, y, slope]. */
const through = (points: readonly (readonly [number, number, number])[]) => (x: number) => {
  const i = Math.max(1, points.findIndex(([at]) => at >= x)),
    [x0, y0, m0] = points[i - 1],
    [x1, y1, m1] = points[i],
    h = x1 - x0,
    t = (x - x0) / h,
    a = t * t,
    b = a * t;
  return (2 * b - 3 * a + 1) * y0 + (b - 2 * a + t) * h * m0 + (3 * a - 2 * b) * y1 + (b - a) * h * m1;
};
/** The larger of two, going over from one to the other within about `soft`. */
const larger = (a: number, b: number, soft: number) => (a + b + Math.sqrt((a - b) ** 2 + soft ** 2)) / 2;

/** Where the ankle is, from the middle under the hips and from the floor, and how foot and toes are pitched. */
interface Step {
  x: number;
  y: number;
  z: number;
  pitch: number;
  toes: number;
}

/** One foot at the part `u` of its own cycle; at 0 it lands. */
function stepOf(g: Gait, body: Body, side: Side): (u: number) => Step {
  const { shoes, roll } = shoesOf(body),
    shoe = shoes[side],
    ankle = roll[side],
    // Wide shoes on short legs stand further apart.
    wide = (side === "left" ? 1 : -1) * Math.max(g.wide, body.thick.shoe / body.k + 0.012),
    yaw = turnOut(g, side) * RAD,
    stride = (g.speed * g.frames) / 60,
    { stance } = g,
    flat = g.run ? 0.03 : 0.075,
    rise = g.run ? stance * 0.42 : 0.3,
    // On a high heel the foot stands steeply already, and has less of its turn left.
    off = Math.min(g.off, 88 - shoe.heeled),
    // The heel comes up slowly and then fast; a runner's sooner.
    late = g.run ? 0 : 0.35;
  const planted = (u: number): Step => {
    const w = (u - rise) / (stance - rise),
      pitch = u < flat ? g.strike * (1 - ease(u / flat)) : w > 0 ? off * ((1 - late) * w ** 2 + late * w ** 4) : 0,
      { y, z } = ankle(pitch);
    return { x: wide + z * Math.sin(yaw), y, z: g.front - stride * u + z * Math.cos(yaw), pitch, toes: toesOver(shoe, pitch) };
  };

  // In the air. The foot turns on with the speed it left the floor with, comes over and points its toes up for the landing.
  const span = 1 - stance,
    from = planted(stance),
    to = planted(0),
    rate = (off * (2 + 2 * late) * span) / (stance - rise),
    pitches = through(
      g.run
        ? [[0, off, rate], [0.36, 98 - shoe.heeled, 0], [0.93, g.strike, 0], [1, g.strike, 0]]
        : [[0, off, rate], [0.12, off + rate * 0.054, 0], [0.86, g.strike - 2, 0], [1, g.strike, 0]],
    ),
    bent = off - from.toes;
  const flying = (w: number): Step => {
    const pitch = pitches(w),
      toes = pitch - bent * (1 - ease(w / 0.3)) - (g.run ? 0 : 12 * Math.sin(Math.PI * clamp(w / 0.7)) ** 2);
    // It turns about the spot it left the floor with, and more and more about the one it will land on. Both stand still on the
    // floor, so nothing slides while the shoe is near it.
    const tip = spotAt(shoe, leaves, pitch, toes),
      heel = spotAt(shoe, lands, pitch, toes),
      way = steady(w),
      forward = (a: number, b: number, turn: number) => (a - tip.z * turn) * (1 - way) + (b - heel.z * turn) * way,
      cos = Math.cos(yaw),
      sin = Math.sin(yaw);
    const low = -standsOn(shoe, pitch, toes).y,
      air = Math.sin(Math.PI * w),
      frames = w * span * g.frames,
      left = (1 - w) * span * g.frames,
      // Up at once and down at the last moment: over the floor before it moves on.
      clear = 0.012 * (1 - Math.exp(-frames / 1.5)) * (1 - Math.exp(-left / 1.5)),
      lift = g.lift * (g.run ? Math.sin(Math.PI * w ** 0.78) ** 1.4 : air ** 2),
      carried = larger(-tip.y, -heel.y, 0.03 * air ** 2) + clear + lift;
    return {
      x: forward(from.x + tip0.z * sin, to.x + heel0.z * sin, sin),
      y: larger(carried, low + clear, 0.012 * air ** 2),
      z: forward(from.z + tip0.z * cos, to.z + heel0.z * cos + stride * span, cos) - stride * span * w,
      pitch,
      toes,
    };
  };
  const { spot: leaves } = standsOn(shoe, off, from.toes),
    { spot: lands } = standsOn(shoe, g.strike, to.toes),
    tip0 = spotAt(shoe, leaves, off, from.toes),
    heel0 = spotAt(shoe, lands, g.strike, to.toes);
  return (u) => (u < stance ? planted(u) : flying((u - stance) / span));
}
const turnOut = (g: Gait, side: Side) => (side === "left" ? 1 : -1) * (g.run ? 3 : 6);

/** One cycle, frame by frame. The left foot lands in the first one and the right foot in the middle; backwards it is the same
 *  cycle from its end. */
export function goes(g: Gait, body: Body): Frame[] {
  const n = g.frames,
    pose = gaitOf(g, body),
    poses = Array.from({ length: n }, (_, i) => pose(i / n));
  let frames = poses.map((p) => solve(p, body));
  if (SIDES.some((side) => body.soles[side].some(({ on }) => on.some(([bone]) => !ofShoe(bone))))) {
    const left = givesWay(g, body, "left", frames),
      right = givesWay(g, body, "right", frames),
      moved = (leg: Leg, by: V3): Leg => ({ ...leg, ankle: [leg.ankle![0] + by[0], leg.ankle![1] + by[1], leg.ankle![2] + by[2]] });
    frames = poses.map((p, i) => solve({ ...p, l: moved(p.l, left[i]), r: moved(p.r, right[(i + n / 2) % n]) }, body));
  }
  return g.back ? frames.map((_, i) => frames[(n - i) % n]) : frames;
}
const ofShoe = (bone: Human) => /Foot$|Toes$/.test(bone);
/** The sole of a careless file hangs on the shin as well, and gives way as the leg turns over the planted foot. By how much the
 *  ankle has to make up for it in each frame of the foot's own cycle, so that the spot that stands on the floor stays there. */
function givesWay(g: Gait, body: Body, side: Side, frames: Frame[]): V3[] {
  const n = g.frames,
    lands = side === "left" ? 0 : n / 2,
    last = Math.floor(g.stance * n),
    sole = body.soles[side],
    floor = Math.min(...sole.map(({ at }) => at.y)),
    p = new T.Vector3();
  const seen = Array.from({ length: last + 1 }, (_, u) => {
    const carried = carry(body, frames[(lands + u) % n]);
    return sole.map((spot) => {
      const is = placeOf(spot, carried, new T.Vector3()),
        { y } = is;
      // What the shin does to it, over what the foot alone would do.
      for (const [bone, weight] of spot.on) is.addScaledVector(p.copy(spot.at).applyMatrix4(carried.get(ofShoe(bone) ? bone : `${side}Foot`)!), -weight);
      return { y, off: is };
    });
  });
  const way = new T.Vector3(),
    out = seen.map((now, u): V3 => {
      const was = seen[u - 1];
      if (was) {
        const height = (i: number) => was[i].y + now[i].y,
          stands = now.reduce((least, _, i) => (height(i) < height(least) ? i : least), 0);
        way.add(was[stands].off).sub(now[stands].off);
      }
      way.y = floor - Math.min(...now.map(({ y }) => y));
      return [way.x / body.k, way.y / body.k, way.z / body.k];
    });
  // In the air it comes back to where it began.
  for (let u = last + 1; u < n; u++) {
    const w = ease((u - last) / (n - last));
    out.push([0, 1, 2].map((c) => out[last][c] * (1 - w) + out[0][c] * w) as unknown as V3);
  }
  return out;
}

/** The pose at each part of the cycle, 0 to 1, forwards. */
export function gaitOf(g: Gait, body: Body): (phase: number) => Pose {
  const step = { left: stepOf(g, body, "left"), right: stepOf(g, body, "right") },
    own = (side: Side, ph: number) => (side === "left" ? ph : (ph + 0.5) % 1),
    wave = (ph: number, at: number) => Math.cos(TAU * (ph - at));
  const hips = (ph: number) => ({
    sway: g.sway * Math.sin(TAU * (ph - 0.05)),
    turn: [g.lean + (g.run ? 1.5 * wave(2 * ph, 0.2) : 0.8 * wave(2 * ph, 0.1)), -g.yaw * wave(ph, 0), g.list * Math.sin(TAU * (ph + 0.02))] as const,
    bob: -g.bob * wave(2 * ph, 2 * g.mid),
  });

  /** How high over their place at rest the hips may be at a moment, so that no leg that stands is pulled off its spot, and none
   *  is so straight as it leaves the floor that its knee snaps. */
  const ceiling = (ph: number) => {
    const { sway, turn } = hips(ph),
      about = new T.Quaternion().setFromEuler(new T.Euler(turn[0] * RAD, turn[1] * RAD, turn[2] * RAD, "YXZ"));
    let top = Infinity;
    for (const side of SIDES) {
      const { x, y, z } = step[side](own(side, ph)),
        joint = body.offset.get(`${side}UpperLeg`)!.clone().applyQuaternion(about).divideScalar(body.k),
        long = ((body.offset.get(`${side}LowerLeg`)!.length() + body.offset.get(`${side}Foot`)!.length()) / body.k) * (g.run ? 0.982 : 0.99),
        floor = (body.at.get(`${side}Foot`)!.y - body.at.get("hips")!.y) / body.k - shoesOf(body).shoes[side].ankle,
        up = Math.sqrt(Math.max(0.01, long ** 2 - (x - sway - joint.x) ** 2 - (z - joint.z) ** 2));
      top = Math.min(top, floor + y + up - joint.y);
    }
    return top;
  };
  let level = g.low;
  for (let i = 0; i < 120; i++) level = Math.min(level, ceiling(i / 120) - hips(i / 120).bob);

  const pose = (ph: number): Pose => {
    const { sway, turn, bob } = hips(ph),
      list = turn[2],
      twist = g.twist * wave(ph, 0.02),
      over = list * -1.25;
    const leg = (side: Side): Leg => {
      const { x, y, z, pitch, toes } = step[side](own(side, ph));
      return { ankle: [x, y, z], yaw: turnOut(g, side), pitch, toes, knee: [side === "left" ? 0.06 : -0.06, 0.1, 1] };
    };
    const arm = (side: Side): Arm => {
      const sg = side === "left" ? 1 : -1,
        swing = -sg * wave(ph, g.run ? 0.03 : 0.045) * g.swing,
        f = (swing + 1) / 2; // 0 behind, 1 before
      if (g.run)
        return {
          from: "shoulder",
          at: [sg * (0.24 - 0.18 * f), -0.7 + 0.54 * f * f + 0.2 * f * (1 - f), -0.13 + 0.8 * f],
          elbow: [sg * (0.2 + 0.12 * f), -0.95 * f, -1 + 0.35 * f],
          wrist: { roll: -12 + 8 * f, bend: [6 - 10 * f, 0] },
          curl: 0.62,
        };
      const hangs = g.hang ? 1 : 0;
      return {
        from: "shoulder",
        at: [sg * (0.224 - 0.046 * f), -0.94 + 0.03 * f * f, 0.09 + 0.236 * swing + 0.03 * f + 0.15 * hangs],
        elbow: [sg * 0.35, -0.12, -1],
        wrist: { roll: -14 + 6 * f, bend: [-4 - 8 * f, 0] },
        curl: 0.26,
      };
    };
    const head: V3 = [-(turn[0] + g.chest) * 0.75 + 1 + (g.nod ?? 0), -(turn[1] + twist) * 0.9, -(list + over) * 0.7];
    return { hips: [sway, level + bob, 0], pelvis: turn, chest: [g.chest, twist, over], head, L: arm("left"), R: arm("right"), l: leg("left"), r: leg("right") };
  };
  return pose;
}
