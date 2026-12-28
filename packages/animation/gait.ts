// A way of going as a formula: at each moment of its cycle a pose, worked out for the body that goes. The shoe comes first: on
// the floor it rolls and does not slide (shoe.ts), and in the air it leaves on its tip and lands on its heel. The hips are
// then no higher than the standing legs reach, and trunk and arms swing against the legs.
import * as T from "three";
import type { Body, Frame } from "./body";
import { ease, through } from "./curve";
import { SIDES, type Side } from "./human";
import { toesOver } from "./shoe";
import { back, givesWay, soleGives } from "./sole";
import { shoesOf, solve } from "./solve";
import { swingOf, type Step } from "./swing";
import type { Arm, Gait, Leg, Pose, V3 } from "./text";

const TAU = Math.PI * 2,
  RAD = Math.PI / 180;

/** One foot at the part `u` of its own cycle; at 0 it lands. */
export function stepOf(g: Gait, body: Body, side: Side): (u: number) => Step {
  const { shoes, roll } = shoesOf(body),
    shoe = shoes[side],
    ankle = roll[side],
    sg = side === "left" ? 1 : -1,
    // Wide shoes on short legs stand further apart.
    wide = Math.max(g.wide, body.thick.shoe / body.k + 0.012),
    yaw = turnOut(g, side) * RAD,
    stride = (g.speed * g.frames) / 60,
    // How far the floor goes by in a cycle, to the side and ahead.
    beside = g.aside ? (g.aside === "left" ? stride : -stride) : 0,
    ahead = g.aside ? 0 : stride,
    lands = sg * wide + (g.aside === side ? beside / 2 : 0),
    { stance } = g,
    // Who lands on the toes lets the heel down slowly.
    flat = g.run ? 0.03 : g.strike > 0 ? 0.24 : 0.075,
    rise = g.run ? stance * 0.42 : 0.3,
    // On a high heel the foot stands steeply already, and has less of its turn left.
    off = Math.min(g.off, 88 - shoe.heeled),
    // The heel comes up slowly and then fast; a runner's sooner.
    late = g.run ? 0 : 0.35;
  const planted = (u: number): Step => {
    const w = (u - rise) / (stance - rise),
      pitch = u < flat ? g.strike * (1 - ease(u / flat)) : w > 0 ? off * ((1 - late) * w ** 2 + late * w ** 4) : 0,
      { y, z } = ankle(pitch);
    return { x: lands - beside * u + z * Math.sin(yaw), y, z: g.front - ahead * u + z * Math.cos(yaw), pitch, toes: toesOver(shoe, pitch) };
  };

  // In the air. The foot turns on with the speed it left the floor with, comes over and points its toes up for the landing.
  const span = 1 - stance,
    from = planted(stance),
    to = planted(0),
    rate = (off * (2 + 2 * late) * span) / (stance - rise),
    air = swingOf(shoe, from, { ...to, x: to.x + beside * span, z: to.z + ahead * span }, {
      frames: span * g.frames,
      yaw: [turnOut(g, side), turnOut(g, side)],
      pitch: through(
        g.run
          ? [[0, off, rate], [0.36, 98 - shoe.heeled, 0], [0.93, g.strike, 0], [1, g.strike, 0]]
          : [[0, off, rate], [0.12, off + rate * 0.054, 0], [0.86, g.strike - 2, 0], [1, g.strike, 0]],
      ),
      lift: (w) => g.lift * (g.run ? Math.sin(Math.PI * w ** 0.78) ** 1.4 : Math.sin(Math.PI * w) ** 2),
      up: g.run ? 0 : 12,
    });
  return (u) => {
    if (u < stance) return planted(u);
    const w = (u - stance) / span,
      { x, z, ...step } = air(w);
    return { ...step, x: x - beside * span * w, z: z - ahead * span * w };
  };
}
/** How far a foot points outwards, + to the left. */
export const turnOut = (g: Gait, side: Side) => (side === "left" ? 1 : -1) * (g.run ? 3 : 6);

/** One cycle, frame by frame. The left foot lands in the first one and the right foot in the middle; backwards it is the same
 *  cycle from its end. */
export function goes(g: Gait, body: Body): Frame[] {
  const n = g.frames,
    pose = gaitOf(g, body),
    poses = Array.from({ length: n }, (_, i) => pose(i / n));
  let frames = poses.map((p) => solve(p, body));
  if (soleGives(body)) {
    const left = made(g, body, "left", frames),
      right = made(g, body, "right", frames),
      moved = (leg: Leg, by: V3): Leg => ({ ...leg, ankle: [leg.ankle![0] + by[0], leg.ankle![1] + by[1], leg.ankle![2] + by[2]] });
    frames = poses.map((p, i) => solve({ ...p, l: moved(p.l, left[i]), r: moved(p.r, right[(i + n / 2) % n]) }, body));
  }
  return g.back ? frames.map((_, i) => frames[(n - i) % n]) : frames;
}
/** What the soles of a careless file need in each frame of the foot's own cycle (sole.ts). */
function made(g: Gait, body: Body, side: Side, frames: Frame[]): V3[] {
  const n = g.frames,
    lands = side === "left" ? 0 : n / 2,
    last = Math.floor(g.stance * n),
    out = givesWay(body, side, Array.from({ length: last + 1 }, (_, u) => frames[(lands + u) % n]));
  for (let u = last + 1; u < n; u++) out.push(back(out[last], out[0], ease((u - last) / (n - last))));
  return out;
}

/** The pose at each part of the cycle, 0 to 1, forwards. */
export function gaitOf(g: Gait, body: Body): (phase: number) => Pose {
  const step = { left: stepOf(g, body, "left"), right: stepOf(g, body, "right") },
    own = (side: Side, ph: number) => (side === "left" ? ph : (ph + 0.5) % 1),
    wave = (ph: number, at: number) => Math.cos(TAU * (ph - at)),
    // Whoever goes sideways leans and looks a little that way.
    way = g.aside ? (g.aside === "left" ? 1 : -1) : 0,
    /** Sideways the legs are together once in a cycle, not twice: how far apart they are, 1 at most and -1 at least. The foot that
     *  steps out to the right lands half a cycle later than the one to the left. */
    apart = (ph: number, at: number) => wave(way < 0 ? ph + 0.5 : ph, at),
    /** The other leg pushes it that way as the first one steps out, and it is slower as they close. */
    pushed = (ph: number) => way * (g.surge ?? 0) * apart(ph, 0.27);
  const hips = (ph: number) => ({
    sway: g.sway * Math.sin(TAU * (ph - 0.05)) + pushed(ph),
    turn: [g.lean + (g.run ? 1.5 * wave(2 * ph, 0.2) : 0.8 * wave(2 * ph, 0.1)), -g.yaw * wave(ph, 0), g.list * Math.sin(TAU * (ph + 0.02))] as const,
    bob: -g.bob * (way ? apart(ph, g.mid) : wave(2 * ph, 2 * g.mid)),
    // Furthest behind as a foot comes down.
    surge: way ? 0 : -(g.surge ?? 0) * wave(2 * ph, 0.04),
  });

  /** How high over their place at rest the hips may be at a moment, so that no leg that stands is pulled off its spot, and none
   *  is so straight as it leaves the floor that its knee snaps. */
  const ceiling = (ph: number) => {
    const { sway, surge, turn } = hips(ph),
      about = new T.Quaternion().setFromEuler(new T.Euler(turn[0] * RAD, turn[1] * RAD, turn[2] * RAD, "YXZ"));
    let top = Infinity;
    for (const side of SIDES) {
      const { x, y, z } = step[side](own(side, ph)),
        joint = body.offset.get(`${side}UpperLeg`)!.clone().applyQuaternion(about).divideScalar(body.k),
        long = ((body.offset.get(`${side}LowerLeg`)!.length() + body.offset.get(`${side}Foot`)!.length()) / body.k) * (g.run ? 0.982 : 0.99),
        floor = (body.at.get(`${side}Foot`)!.y - body.at.get("hips")!.y) / body.k - shoesOf(body).shoes[side].ankle,
        up = Math.sqrt(Math.max(0.01, long ** 2 - (x - sway - joint.x) ** 2 - (z - surge - joint.z) ** 2));
      top = Math.min(top, floor + y + up - joint.y);
    }
    return top;
  };
  let level = g.low;
  for (let i = 0; i < 120; i++) level = Math.min(level, ceiling(i / 120) - hips(i / 120).bob);

  const pose = (ph: number): Pose => {
    const { sway, surge, turn, bob } = hips(ph),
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
      const hangs = g.hang ? 1 : 0,
        { bent = 0, loose = 0, hands: { roll, bend } = { roll: 0, bend: [0, 0] } } = g,
        // Out of the way of a leg that goes to the side, and hanging back as it is pushed.
        open = way ? sg * 0.065 * (1.15 + apart(ph, 0.07)) + 1.6 * pushed(ph) : 0,
        // The hand comes after its arm.
        late = -sg * wave(ph, 0.295) * loose,
        to = (a: number, b: number) => a + (b - a) * bent;
      return {
        from: "shoulder",
        at: [sg * to(0.224 - 0.046 * f, 0.2 - 0.05 * f) + open, to(-0.94 + 0.03 * f * f, -0.6 + 0.08 * f), to(0.09 + 0.236 * swing + 0.03 * f + 0.15 * hangs, 0.4 + 0.2 * swing)],
        elbow: [sg * to(0.35, 0.5), to(-0.12, -0.7), to(-1, -0.75)],
        wrist: { roll: to(-14 + 6 * f, -6) + roll, bend: [to(-4 - 8 * f, 6) + bend[0], late + bend[1]] },
        curl: to(0.26, 0.22),
      };
    };
    const head: V3 = [-(turn[0] + g.chest) * 0.75 + 1 + (g.nod ?? 0), -(turn[1] + twist) * 0.9 + 22 * way, -(list + over) * 0.7 + 1.5 * way];
    return { hips: [sway, level + bob, surge], pelvis: turn, chest: [g.chest, twist, over - 2.5 * way], head, L: arm("left"), R: arm("right"), l: leg("left"), r: leg("right") };
  };
  return pose;
}
