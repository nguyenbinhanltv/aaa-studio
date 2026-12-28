// Steps between a stand and something else, as a formula: into a way of going, out of it, and round on the spot. Each foot has the
// places where it stands and goes through the air from one to the next (swing.ts); the hips come over the foot that stands before
// the other one leaves; trunk and arms go over from the stand to the way of going, or turn after the head.
import type { Body, Frame } from "./body";
import { ease, smoothly, softly } from "./curve";
import { gaitOf, stepOf, turnOut } from "./gait";
import { SIDES, type Side } from "./human";
import { overFloor, type Span } from "./keys";
import { spotAt, standsOn, toesOver, type Shoe } from "./shoe";
import { givesAll, soleGives } from "./sole";
import { headroom, shoesOf, solve } from "./solve";
import { swingOf, type Step } from "./swing";
import { FPS, other, type Arm, type Gait, type Leg, type Paces, type Pose, type V3, type Way } from "./text";

const RAD = Math.PI / 180;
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
  /** How high a foot is carried. */
  lift: number;
  /** How far it goes round the other one on its way, metres. */
  round?: number;
  /** Hips, trunk and arms, and which way the knees point. */
  pose(i: number): Omit<Pose, "l" | "r"> & { knees: Record<Side, V3> };
  way: readonly Way[];
}

// ---- When the feet stand, which is alike on every body ---------------------------------------------------------------------
/** The first step: after how many frames the foot leaves, and how many it is in the air. */
const FIRST = { waits: 17, flies: 21 },
  /** The last one, from where the loop begins: when the other foot lands beside the one that stands, later where a slow walk leaves the
   *  floor so late that it would be in the air for less than it `flies`, and after how many more frames all is still. */
  LAST = { lands: 32, flies: 17, settles: 26 },
  /** Round on the spot: when the first foot leaves, how long each is in the air, how long both stand, and what is left at the
   *  end. */
  ROUND = { waits: 11, flies: 17, both: 3, settles: 18 },
  /** A foot that comes round lands on its ball, and its heel is down after so many frames. */
  DOWN = 4;
const halfTurns = (turn: number) => 2 * Math.ceil(Math.abs(turn) / 100);
/** How far round the foot that goes first and the other one have come with each of their steps. The first step is a short one: a
 *  leg turns outwards in its hip only so far before the body follows. */
const SHARES = { 2: [[0, 1], [0, 1]], 4: [[0, 0.42, 1], [0, 0.72, 1]] } as const;

export function timesOfPaces(text: Paces): { frames: number; stands: Record<Side, Span[]> } {
  if ("start" in text) {
    const { frames: n, stance } = text.start,
      lands = FIRST.waits + FIRST.flies,
      end = lands + n / 2;
    return { frames: end, stands: { left: [[0, end - n + Math.floor(stance * n)], [end, end]], right: [[0, FIRST.waits], [lands, end]] } };
  }
  if ("stop" in text) {
    const { frames: n, stance } = text.stop,
      leaves = Math.floor(stance * n) - n / 2,
      lands = Math.max(LAST.lands, leaves + LAST.flies),
      end = lands + LAST.settles;
    return { frames: end, stands: { left: [[0, end]], right: [[0, leaves], [lands, end]] } };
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
function along({ feet, lift, round = 0 }: Plan, body: Body, side: Side, n: number): Foot[] {
  const shoe = shoesOf(body).shoes[side],
    stances = feet[side],
    out: Foot[] = [];
  /** Away from the foot that stands in that frame. */
  const away = (i: number, x: number, z: number) => {
    const stance = round && feet[other(side)].find(({ span: [from, to] }) => i >= from && i <= to);
    if (!stance) return [0, 0];
    const by = stance.at(i),
      far = Math.hypot(x - by.x, z - by.z) || 1;
    return [((x - by.x) / far) * round, ((z - by.z) / far) * round];
  };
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
    const [left, ahead] = away(to + Math.round(frames / 2), (a.x + b.x) / 2, (a.z + b.z) / 2);
    for (let i = to + 1; i < next.span[0]; i++) {
      const w = (i - to) / frames,
        step = air(w),
        arc = Math.sin(Math.PI * w) ** 2;
      out[i] = { ...step, x: step.x + left * arc, z: step.z + ahead * arc, yaw: a.yaw + (b.yaw - a.yaw) * ease(w) };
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
function placed(body: Body, side: Side, leg: Leg, { pitch = 0, turn = 0, to = [0, 0] as Way } = {}): Foot {
  const [x, z] = about([leg.toe![0], leg.toe![1]], turn),
    is = { ...leg, toe: [x + to[0], z + to[1]] as const, yaw: leg.yaw! + turn, pitch },
    [ax, ay, az] = overFloor(body, side, is);
  return { x: ax, y: ay, z: az, yaw: is.yaw, pitch, toes: toesOver(shoesOf(body).shoes[side], pitch) };
}
/** A foot that turns on its ball while its heel comes up: whatever spot of the shoe is on the floor stays there. `turns` and
 *  `pitches` by the frame of the stance. */
function onItsBall(shoe: Shoe, from: Foot, long: number, turns: (u: number) => number, pitches: (u: number) => number): Foot[] {
  const out = [from];
  for (let u = 1; u <= long; u++) {
    const was = out[u - 1],
      pitch = pitches(u),
      toes = toesOver(shoe, pitch),
      yaw = from.yaw + turns(u),
      low = standsOn(shoe, pitch, toes).y,
      // Of a sole that lies flat the spot nearest to the ball.
      spot = shoe.spots.reduce((best, s) => {
        const far = Math.hypot(s.x - shoe.ball.x, s.z - shoe.ball.z) + 100 * Math.max(0, spotAt(shoe, s, pitch, toes).y - low - 0.001);
        return far < best.far ? { s, far } : best;
      }, { s: shoe.spots[0], far: Infinity }).s,
      [ax, az] = about([spot.x, spotAt(shoe, spot, was.pitch, was.toes).z], was.yaw),
      [bx, bz] = about([spot.x, spotAt(shoe, spot, pitch, toes).z], yaw);
    out.push({ x: was.x + ax - bx, y: -low, z: was.z + az - bz, pitch, toes, yaw });
  }
  return out;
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
const partWay = (a: Pose, b: Pose, w: number) => ({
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
    lands = stands.right[1][0],
    // The body leans into it and has begun to fall before the first foot leaves; when that one lands most of the speed is there.
    speeds = smoothly([0, FIRST.waits, lands, n - 14, n], [0, 0.27, 0.86, 1, 1]),
    run = Array.from({ length: n + 1 }, (_, i) => (g.speed * speeds(i)) / FPS),
    way = run.map((_, i): Way => [0, run.slice(0, i + 1).reduce((sum, x) => sum + x, 0) - run[i] / 2]),
    [, gone] = way[n],
    /** The feet of the loop, where the floor has been going at its speed all the time. */
    ofLoop = (side: Side, u: number, i: number): Foot => {
      const is = step[side](u);
      return { ...is, z: is.z + gone - (g.speed * (n - i)) / FPS, yaw: turnOut(g, side) };
    },
    rises = (to: number, from: number, much: number) => (i: number) => much * Math.max(0, (i - from) / (to - from)) ** 2,
    [first, second] = [rises(stands.right[0][1], 8, 34), rises(stands.left[0][1], stands.left[0][1] - 20, 46)],
    over = weight(stands, n),
    // The arm on the side of the first step goes back with it and out of the way of the thigh, the other one to the front.
    swings = bump([1, 0], [18, 1], [lands + 6, 0]),
    swung = (is: Arm, out: number, by: number): Arm => ({ ...is, at: plus(is.at, [out, 0, by]) }),
    // It bends into the first step, and rises out of it.
    [leans, dips] = [bump([0, 0], [16, 8], [34, 5], [n, 0]), bump([0, 0], [15, -0.012], [lands + 4, -0.006], [n, 0])];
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
    lift: g.lift,
    way,
    pose(i) {
      const w = ease((i - 6) / (n - 16)),
        is = partWay(stood, goes((((i - n) / g.frames) % 1) + (i < n ? 1 : 0)), w),
        lean = leans(i);
      return {
        ...is,
        L: swung(is.L, 0, 0.17 * swings(i)),
        R: swung(is.R, -0.035 * swings(i), -0.27 * swings(i)),
        hips: plus(is.hips, [0.05 * over(i) * (1 - w), dips(i), way[i][1]]),
        pelvis: plus(is.pelvis, [0.8 * lean, 0, 0]),
        chest: plus(is.chest, [0.4 * lean, 0, 2 * over(i) * (1 - w)]),
        head: plus(is.head, [-0.9 * lean, 0, 0]),
      };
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
    // The body goes on for a moment after the feet have stopped it, and comes back; and so do the arms, each on its own way.
    [leans, dips] = [bump([0, 0], [9, -4], [24, 7], [42, -1.5], [n, 0]), bump([0, 0], [11, -0.014], [lands, -0.009], [lands + 14, 0], [n, 0])],
    [runsOn, swingsOn] = [bump([12, 0], [lands, 0.018], [n - 4, 0]), bump([6, 0], [25, 0.13], [40, -0.02], [n - 4, 0])],
    swung = (is: Arm, by: number): Arm => ({ ...is, at: plus(is.at, [0, 0, by]) });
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
        is = partWay(goes((i / g.frames) % 1), stood, w),
        lean = leans(i),
        [x, z] = way[i];
      return {
        ...is,
        L: swung(is.L, swingsOn(i)),
        R: swung(is.R, -swingsOn(i)),
        hips: plus(is.hips, [x + 0.045 * over(i) * w, dips(i), z + runsOn(i)]),
        pelvis: plus(is.pelvis, [0.4 * lean, 0, 0]),
        chest: plus(is.chest, [0.7 * lean, 0, 0]),
        head: plus(is.head, [-0.6 * lean, 0, 0]),
      };
    },
  };
}

function turning(turn: number, stood: Pose, body: Body, n: number, stands: Record<Side, Span[]>): Plan {
  const way = Math.sign(turn),
    last = Math.max(...SIDES.map((side) => stands[side].at(-1)![0])),
    [first, second] = SHARES[halfTurns(turn) as 2 | 4],
    shares = turn > 0 ? { left: first, right: second } : { left: second, right: first },
    /** Which of its places a foot stands on, or stood on last, and how far round that is. */
    place = (side: Side, i: number) => stands[side].filter(([from]) => from <= i).length - 1,
    share = (side: Side, i: number) => shares[side][place(side, i)],
    lands = SIDES.flatMap((side) => stands[side].slice(1).map(([from]) => from)).sort((a, b) => a - b),
    /** How far the trunk has come round: between the feet whenever one of them lands. */
    comes = bump([2, 0], ...lands.slice(0, -1).map((i) => [i, (share("left", i) + share("right", i)) / 2] as const), [last + 4, 1]),
    round = (i: number) => turn * comes(i),
    /** Half way round the feet stand a little further apart. */
    between = (leg: Leg, side: Side, s: number): Leg => (s && s < stands[side].length - 1 ? { ...leg, toe: [leg.toe![0] + (side === "left" ? 0.025 : -0.025), leg.toe![1]] } : leg),
    /** A foot that will leave turns on its ball while the other one is in the air, so that its hip has less to do. */
    foot = (side: Side): Stance[] => {
      const leg = side === "left" ? stood.l : stood.r;
      return stands[side].map((span, s) => {
        const [from, to] = span,
          shoe = shoesOf(body).shoes[side],
          flat = placed(body, side, between(leg, side, s), { turn: turn * shares[side][s] }),
          landing = s ? onItsBall(shoe, flat, DOWN, () => 0, (u) => 6 * ease(u / DOWN)).reverse() : [flat],
          leaves = s < stands[side].length - 1,
          begins = Math.max(DOWN, to - from - ROUND.flies - ROUND.both),
          long = to - from - begins,
          much = leaves ? 28 * Math.min(1, long / ROUND.flies) : 0,
          track = leaves ? onItsBall(shoe, flat, to - from, (u) => way * much * ease((u - begins) / (long - 2)), (u) => 24 * ease((u - begins) / long) ** 3) : [];
        return { span, at: (i) => landing[i - from] ?? track[i - from] ?? flat };
      });
    },
    /** Where the toes are over the floor, between two places while the foot is in the air. */
    toes = (side: Side, i: number): Way => {
      const leg = side === "left" ? stood.l : stood.r,
        s = place(side, i),
        [, leaves] = stands[side][s],
        next = stands[side][s + 1];
      const [a, b] = [s, next ? s + 1 : s].map((s) => about([leg.toe![0], leg.toe![1]], turn * shares[side][s])),
        w = next ? ease((i - leaves) / (next[0] - leaves)) : 0;
      return [mix(a[0], b[0], w), mix(a[1], b[1], w)];
    },
    over = weight(stands, n),
    // The head goes first and waits where it looks, the chest comes after it, and the arms stay behind and swing on.
    [looks, chest, dips] = [bump([0, 0], [16, 32], [last - 26, 29], [last - 8, 7], [last + 6, 0], [n, 0]), bump([0, 0], [16, 13], [last - 6, 9], [last + 8, -2], [n, 0]), bump([0, 0], [12, -0.018], [last, -0.014], [n - 3, 0])],
    swingsOn = bump([last - 4, 0], [last + 7, 1.8 * way], [n - 1, 0]),
    drags = (i: number) => (round(i + 1) - round(i - 5)) / 6 - swingsOn(i),
    // Off the thighs; and while a foot is in the air its arm goes back a little and the other one ahead, as in a walk.
    open = bump([0, 0], [9, 0.02], [last - 4, 0.02], [last + 10, 0]),
    swings = (side: Side) => bump([0, 0], ...stands[side].slice(1).flatMap(([from], s) => [[stands[side][s][1] - 10, 0], [stands[side][s][1] + 3, 1], [from + 6, 0]] as const), [n, 0]),
    back = { left: swings("left"), right: swings("right") },
    feet = { left: foot("left"), right: foot("right") };
  return {
    feet,
    lift: 0.035,
    round: 0.045,
    way: Array.from({ length: n + 1 }, (): Way => [0, 0]),
    pose(i) {
      const yaw = round(i),
        [pelvis, breast, head] = [stood.pelvis, stood.chest, stood.head].map((x) => x ?? ([0, 0, 0] as const)),
        // Towards the foot that stands, wherever that is by now.
        much = over(i),
        [left, right] = [toes("left", i), toes("right", i)],
        hips = turned(stood.hips, yaw),
        drag = drags(i),
        arm = (is: Arm, side: Side): Arm => {
          const sg = side === "left" ? 1 : -1,
            steps = back[side](i);
          return { ...is, at: plus(is.at, [sg * (open(i) + 0.035 * steps + 0.017 * Math.abs(drag)), 0.006 * Math.abs(drag), sg * 0.036 * drag - 0.19 * steps + 0.13 * back[other(side)](i)]), elbow: turned(is.elbow!, yaw) };
        };
      return {
        hips: plus(hips, [0.28 * much * (left[0] - right[0]), dips(i), 0.28 * much * (left[1] - right[1])]),
        pelvis: plus(pelvis, [3 * Math.sin(Math.PI * Math.min(1, i / n)), yaw, -2.5 * much]),
        chest: plus(breast, [2.5 * Math.sin(Math.PI * Math.min(1, i / n)), way * chest(i), 3.5 * much]),
        head: plus(head, [0, way * looks(i), 0]),
        L: arm(stood.L, "left"),
        R: arm(stood.R, "right"),
        knees: { left: turned([0.12, 0, 1], yaw), right: turned([-0.12, 0, 1], yaw) },
      };
    },
  };
}
