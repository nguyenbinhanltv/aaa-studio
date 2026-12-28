// Steps between a stand and something else, as a formula: into a way of going, out of it, and round on the spot. Each foot has the
// places where it stands and goes through the air from one to the next (swing.ts); the hips come over the foot that stands before
// the other one leaves; trunk and arms go over from the stand to the way of going, or turn after the head.
import type { Body, Frame } from "./body";
import { ease, smoothly, softly } from "./curve";
import { gaitOf, stepOf, turnOut } from "./gait";
import { SIDES, type Side } from "./human";
import { overFloor, type Span } from "./keys";
import { spotAt, standsOn, toesOver } from "./shoe";
import { givesAll, soleGives } from "./sole";
import { headroom, shoesOf, solve } from "./solve";
import { swingOf, type Step } from "./swing";
import { FPS, type Arm, type Gait, type Leg, type Paces, type Pose, type V3 } from "./text";

const RAD = Math.PI / 180;
/** Where the body has gone inside the clip, metres to its left and ahead of where it stood. */
export type Way = readonly [left: number, ahead: number];
interface Foot extends Step {
  yaw: number;
}
/** A foot on the floor, from one frame to another. */
interface Stance {
  span: Span;
  at(i: number): Foot;
}
type Feet = Record<Side, readonly Stance[]>;
interface Plan {
  feet: Feet;
  /** How high a foot is carried, and how far its toes are up on the way, degrees. */
  lift: number;
  /** Hips, trunk and arms, and which way the knees point. */
  pose(i: number): Omit<Pose, "l" | "r"> & { knees: Record<Side, V3> };
  way: readonly Way[];
}

// ---- When the feet stand, which is alike on every body ---------------------------------------------------------------------
/** The first step: after how many frames the foot leaves, and how many it is in the air. */
const FIRST = { waits: 17, flies: 21 },
  /** The last one, from where the loop begins: when the other foot lands beside the one that stands, and when all is still. */
  LAST = { lands: 32, still: 66 },
  /** Round on the spot: when the first foot leaves, how long each is in the air, how long both stand, and what is left at the
   *  end. */
  ROUND = { waits: 9, flies: 17, both: 3, settles: 20 };
const halfTurns = (turn: number) => 2 * Math.ceil(Math.abs(turn) / 100);

export function timesOfPaces(text: Paces): { frames: number; stands: Record<Side, Span[]> } {
  if ("start" in text) {
    const { frames: n, stance } = text.start,
      lands = FIRST.waits + FIRST.flies,
      end = lands + n / 2;
    return { frames: end, stands: { left: [[0, end - n + Math.floor(stance * n)], [end, end]], right: [[0, FIRST.waits], [lands, end]] } };
  }
  if ("stop" in text) {
    const { frames: n, stance } = text.stop;
    return { frames: LAST.still, stands: { left: [[0, LAST.still]], right: [[0, Math.floor(stance * n) - n / 2], [LAST.lands, LAST.still]] } };
  }
  const { waits, flies, both, settles } = ROUND,
    count = halfTurns(text.turn),
    end = waits + count * (flies + both) + settles,
    /** The foot on the side of the turn goes first. */
    stands = (first: boolean): Span[] => {
      const leaves = Array.from({ length: count / 2 }, (_, i) => waits + (2 * i + +!first) * (flies + both));
      return [...leaves, end].map((to, i) => [i ? leaves[i - 1] + flies : 0, to]);
    };
  return { frames: end, stands: { left: stands(text.turn > 0), right: stands(text.turn < 0) } };
}

// ---- The body in every frame ------------------------------------------------------------------------------------------------
/** `stood`: the first frame of the stand, as it is on this body. */
export function paces(text: Paces, stood: Pose, body: Body): { frames: Frame[]; way: readonly Way[] } {
  const { frames: n, stands } = timesOfPaces(text),
    plan = "start" in text ? starting(text.start, stood, body, n, stands) : "stop" in text ? stopping(text.stop, stood, body, n, stands) : turning(text.turn, stood, body, n, stands),
    feet = { left: along(plan, body, "left", n), right: along(plan, body, "right", n) },
    down = (i: number) => ({ left: on(stands.left, i), right: on(stands.right, i) }),
    poses = Array.from({ length: n + 1 }, (_, i): Pose => {
      const { knees, ...pose } = plan.pose(i),
        leg = (side: Side): Leg => {
          const { x, y, z, ...foot } = feet[side][i];
          return { ankle: [x, y, z], knee: knees[side], ...foot };
        };
      return { ...pose, l: leg("left"), r: leg("right") };
    }),
    // Where a leg that stands is too short all of it goes lower, and comes there and back softly.
    deep = softly(poses.map((pose, i) => Math.max(0, -headroom(pose, body, down(i)))));
  const low = poses.map((pose, i): Pose => ({ ...pose, hips: [pose.hips[0], pose.hips[1] - deep[i], pose.hips[2]] }));
  let frames = low.map((pose) => solve(pose, body));
  if (soleGives(body)) {
    const [left, right] = SIDES.map((side) => givesAll(body, side, stands[side], frames)),
      moved = (leg: Leg, by: V3): Leg => ({ ...leg, ankle: leg.ankle!.map((x, c) => x + by[c]) as unknown as V3 });
    frames = low.map((pose, i) => solve({ ...pose, l: moved(pose.l, left[i]), r: moved(pose.r, right[i]) }, body));
  }
  return { frames: frames.map(({ turn, at }) => ({ turn, at })), way: plan.way.map(([left, ahead]) => [left * body.k, ahead * body.k]) };
}
const on = (spans: readonly Span[], i: number) => spans.some(([from, to]) => i >= from && i <= to);

/** One foot in every frame. */
function along({ feet, lift }: Plan, body: Body, side: Side, n: number): Foot[] {
  const shoe = shoesOf(body).shoes[side],
    stances = feet[side],
    out: Foot[] = [];
  for (const [s, { span: [from, to], at }] of stances.entries()) {
    for (let i = from; i <= to; i++) out[i] = at(i);
    const next = stances[s + 1];
    if (!next) continue;
    const frames = next.span[0] - to,
      a = out[to],
      b = next.at(next.span[0]),
      rate = to > from ? (a.pitch - at(to - 1).pitch) * frames : 0,
      // It turns on for a moment, comes over and is ready to land.
      pitch = smoothly([0, 0.14, 0.84, 1], [a.pitch, a.pitch + rate * 0.06, b.pitch - 2, b.pitch], new Map([[0, rate]])),
      air = swingOf(shoe, a, b, { frames, yaw: [a.yaw, b.yaw], pitch, lift: (w) => lift * Math.sin(Math.PI * w) ** 2, up: 10 });
    for (let i = to + 1; i < next.span[0]; i++) {
      const w = (i - to) / frames;
      out[i] = { ...air(w), yaw: a.yaw + (b.yaw - a.yaw) * ease(w) };
    }
  }
  return out.slice(0, n + 1);
}
/** How far the weight is over to the left foot: 1 all of it, -1 on the right one. It is there before the other foot leaves. */
function weight({ left, right }: Record<Side, readonly Span[]>, n: number) {
  const EARLY = 5,
    WIDE = 9,
    says = Array.from({ length: n + 1 }, (_, i) => +on(left, i) - +on(right, i)),
    at = (i: number) => says[Math.max(0, Math.min(n, i))];
  return (i: number) => {
    let sum = 0,
      all = 0;
    for (let j = -WIDE; j <= WIDE; j++) {
      const w = 1 + Math.cos((Math.PI * j) / (WIDE + 1));
      sum += w * at(i + EARLY + j);
      all += w;
    }
    return (sum / all) * ease(i / 6) * ease((n - i) / 10);
  };
}
/** A foot of the stand with its heel up, moved and turned about the middle with all of it. */
function placed(body: Body, side: Side, leg: Leg, { pitch = 0, yaw = 0, turn = 0, to = [0, 0] as Way } = {}): Foot {
  const [x, z] = about([leg.toe![0], leg.toe![1]], turn),
    is = { ...leg, toe: [x + to[0], z + to[1]] as const, yaw: leg.yaw! + turn + yaw, pitch },
    [ax, ay, az] = overFloor(body, side, is);
  return { x: ax, y: ay, z: az, yaw: is.yaw, pitch, toes: toesOver(shoesOf(body).shoes[side], pitch) };
}
/** Turned about the upright. */
const about = ([x, z]: Way, deg: number): Way => {
  const [sin, cos] = [Math.sin(deg * RAD), Math.cos(deg * RAD)];
  return [x * cos + z * sin, z * cos - x * sin];
};
const turned = ([x, y, z]: V3, deg: number): V3 => {
  const [left, ahead] = about([x, z], deg);
  return [left, y, ahead];
};
const mix = (a: number, b: number, w: number) => a + (b - a) * w;
const mixed = (a: V3 = [0, 0, 0], b: V3 = [0, 0, 0], w: number): V3 => [mix(a[0], b[0], w), mix(a[1], b[1], w), mix(a[2], b[2], w)];
const plus = (a: V3 = [0, 0, 0], b: V3): V3 => mixed(a, [a[0] + b[0], a[1] + b[1], a[2] + b[2]], 1);
/** Both hang or swing from the shoulder. */
const armBetween = (a: Arm, b: Arm, w: number): Arm => ({
  from: "shoulder",
  at: mixed(a.at, b.at, w),
  elbow: mixed(a.elbow, b.elbow, w),
  wrist: { roll: mix(a.wrist!.roll, b.wrist!.roll, w), bend: [mix(a.wrist!.bend[0], b.wrist!.bend[0], w), mix(a.wrist!.bend[1], b.wrist!.bend[1], w)] },
  curl: mix(a.curl!, b.curl!, w),
});
/** From one pose to the other, but for the feet. */
const between = (a: Pose, b: Pose, w: number) => ({
  hips: mixed(a.hips, b.hips, w),
  pelvis: mixed(a.pelvis, b.pelvis, w),
  chest: mixed(a.chest, b.chest, w),
  head: mixed(a.head, b.head, w),
  L: armBetween(a.L, b.L, w),
  R: armBetween(a.R, b.R, w),
  knees: { left: mixed(a.l.knee ?? [0.12, 0, 1], b.l.knee ?? [0.12, 0, 1], w), right: mixed(a.r.knee ?? [-0.12, 0, 1], b.r.knee ?? [-0.12, 0, 1], w) },
});
/** Through numbers at their frames. */
const bump = (...points: readonly (readonly [i: number, much: number])[]) => smoothly(points.map(([i]) => i), points.map(([, much]) => much));

function starting(g: Gait, stood: Pose, body: Body, n: number, stands: Record<Side, Span[]>): Plan {
  const goes = gaitOf(g, body),
    step = { left: stepOf(g, body, "left"), right: stepOf(g, body, "right") },
    // The speed comes evenly, and is all there some frames before the end.
    [begins, full] = [4, n - 6],
    run = Array.from({ length: n + 1 }, (_, i) => (g.speed * ease((i - begins) / (full - begins))) / FPS),
    way = run.map((_, i): Way => [0, run.slice(0, i + 1).reduce((sum, x) => sum + x, 0) - run[i] / 2]),
    [, gone] = way[n],
    lands = stands.right[1][0],
    /** The feet of the loop, where the floor has been going at its speed all the time. */
    ofLoop = (side: Side, u: number, i: number): Foot => {
      const is = step[side](u);
      return { ...is, z: is.z + gone - (g.speed * (n - i)) / FPS, yaw: turnOut(g, side) };
    },
    rises = (to: number, from: number, much: number) => (i: number) => much * Math.max(0, (i - from) / (to - from)) ** 2,
    [first, second] = [rises(stands.right[0][1], 5, 34), rises(stands.left[0][1], stands.left[0][1] - 20, 46)],
    over = weight(stands, n),
    // It bends into the first step, and rises out of it.
    [leans, dips] = [bump([0, 0], [14, 4], [34, 3], [n, 0]), bump([0, 0], [15, -0.016], [lands + 4, -0.012], [n, 0])];
  return {
    feet: {
      left: [
        { span: stands.left[0], at: (i) => placed(body, "left", stood.l, { pitch: second(i) }) },
        { span: stands.left[1], at: (i) => ofLoop("left", 0, i) },
      ],
      right: [
        { span: stands.right[0], at: (i) => placed(body, "right", stood.r, { pitch: first(i) }) },
        { span: stands.right[1], at: (i) => ofLoop("right", (i - lands) / g.frames, i) },
      ],
    },
    lift: g.lift + 0.015,
    way,
    pose(i) {
      const w = ease((i - 6) / (n - 16)),
        is = between(stood, goes((((i - n) / g.frames) % 1) + (i < n ? 1 : 0)), w),
        lean = leans(i);
      return { ...is, hips: plus(is.hips, [0.05 * over(i) * (1 - w), dips(i), way[i][1]]), pelvis: plus(is.pelvis, [0.5 * lean, 0, 0]), chest: plus(is.chest, [0.6 * lean, 0, 2 * over(i) * (1 - w)]), head: plus(is.head, [-0.8 * lean, 0, 0]) };
    },
  };
}

function stopping(g: Gait, stood: Pose, body: Body, n: number, stands: Record<Side, Span[]>): Plan {
  const goes = gaitOf(g, body),
    { shoes, roll } = shoesOf(body),
    step = { left: stepOf(g, body, "left"), right: stepOf(g, body, "right") },
    landed = step.left(0),
    heel = standsOn(shoes.left, landed.pitch, landed.toes).spot,
    /** The left foot comes down flat and turns out on its heel meanwhile, into its place in the stand. */
    left = (i: number): Foot => {
      const pitch = landed.pitch * (1 - ease(i / 9)),
        toes = toesOver(shoes.left, pitch),
        [from, to] = [turnOut(g, "left"), stood.l.yaw!],
        yaw = mix(from, to, ease(i / 7)),
        { y, z } = roll.left(pitch),
        [x0, z0] = about([0, z - roll.left(landed.pitch).z], from),
        spot = [heel.x, spotAt(shoes.left, heel, pitch, toes).z] as const,
        [ax, az] = about(spot, from),
        [bx, bz] = about(spot, yaw);
      return { x: landed.x + x0 + ax - bx, y, z: landed.z + z0 + az - bz, pitch, toes, yaw };
    },
    ends = left(n),
    place = placed(body, "left", stood.l),
    to: Way = [ends.x - place.x, ends.z - place.z],
    speed = g.speed / FPS,
    // Slowing down evenly, over the foot that has landed.
    slows = Math.min(36, (2.7 * to[1]) / speed),
    ahead = smoothly([0, slows, Math.max(n, slows + 1)], [0, to[1], to[1]], new Map([[0, speed], [slows, 0]])),
    way = Array.from({ length: n + 1 }, (_, i): Way => [to[0] * ease(i / slows), ahead(i)]),
    [lands] = stands.right[1],
    over = weight(stands, n),
    // The body goes on for a moment after the feet have stopped it, and comes back.
    [leans, dips] = [bump([0, 0], [9, -2.5], [24, 5], [42, -1], [n, 0]), bump([0, 0], [13, -0.03], [lands + 3, -0.02], [50, 0], [n, 0])];
  return {
    feet: {
      left: [{ span: stands.left[0], at: left }],
      right: [
        {
          span: stands.right[0],
          at(i) {
            const is = step.right(0.5 + i / g.frames);
            return { ...is, z: is.z + speed * i, yaw: turnOut(g, "right") };
          },
        },
        { span: stands.right[1], at: (i) => placed(body, "right", stood.r, { pitch: -7 * (1 - ease((i - lands) / 6)), to }) },
      ],
    },
    lift: g.lift,
    way,
    pose(i) {
      const w = ease((i - 1) / 38),
        is = between(goes((i / g.frames) % 1), stood, w),
        lean = leans(i),
        [x, z] = way[i];
      return { ...is, hips: plus(is.hips, [x + 0.045 * over(i) * w, dips(i), z]), pelvis: plus(is.pelvis, [0.4 * lean, 0, 0]), chest: plus(is.chest, [0.7 * lean, 0, 0]), head: plus(is.head, [-0.6 * lean, 0, 0]) };
    },
  };
}

function turning(turn: number, stood: Pose, body: Body, n: number, stands: Record<Side, Span[]>): Plan {
  const count = halfTurns(turn) / 2,
    way = Math.sign(turn),
    last = Math.max(...SIDES.map((side) => stands[side].at(-1)![0])),
    /** How far the trunk has come round. */
    round = (i: number) => turn * ease((i - 3) / (last + 2)),
    /** Each foot goes round by equal parts; while the other one is in the air it turns a little on its ball. */
    foot = (side: Side): Stance[] => {
      const leg = side === "left" ? stood.l : stood.r;
      return stands[side].map((span, s) => {
        const at = (turn * s) / count,
          rests = s === count,
          ball = (i: number) => (rests ? 0 : ease((i - span[1] + 16) / 16));
        return { span, at: (i) => placed(body, side, leg, { turn: at, pitch: rests ? 0 : 24 * ball(i) ** 2, yaw: way * 22 * ball(i) }) };
      });
    },
    over = weight(stands, n),
    // The head goes first, the chest after it, and the arms stay behind.
    [looks, chest, dips] = [bump([0, 0], [13, 34], [last - 8, 20], [last + 6, 0], [n, 0]), bump([0, 0], [16, 13], [last - 6, 9], [last + 8, -2], [n, 0]), bump([0, 0], [12, -0.022], [last, -0.018], [n, 0])],
    drags = (i: number) => (round(i + 1) - round(i - 5)) / 6,
    feet = { left: foot("left"), right: foot("right") };
  return {
    feet,
    lift: 0.035,
    way: Array.from({ length: n + 1 }, (): Way => [0, 0]),
    pose(i) {
      const yaw = round(i),
        [pelvis, breast, head] = [stood.pelvis, stood.chest, stood.head].map((x) => x ?? ([0, 0, 0] as const)),
        // Towards the foot that stands, wherever that is by now.
        much = over(i),
        [px, pz] = about([stood.l.toe![0] - stood.r.toe![0], 0], yaw),
        hips = turned(stood.hips, yaw),
        drag = drags(i),
        arm = (is: Arm, sg: number): Arm => ({ ...is, at: plus(is.at, [sg * 0.012 * Math.abs(drag), 0.006 * Math.abs(drag), -sg * 0.03 * drag]), elbow: turned(is.elbow!, yaw) });
      return {
        hips: plus(hips, [0.22 * much * px, dips(i), 0.22 * much * pz]),
        pelvis: plus(pelvis, [1.5 * Math.sin(Math.PI * Math.min(1, i / n)), yaw, -1.5 * much]),
        chest: plus(breast, [0, way * chest(i), 2 * much]),
        head: plus(head, [0, way * looks(i), 0]),
        L: arm(stood.L, 1),
        R: arm(stood.R, -1),
        knees: { left: turned([0.12, 0, 1], yaw), right: turned([-0.12, 0, 1], yaw) },
      };
    },
  };
}
