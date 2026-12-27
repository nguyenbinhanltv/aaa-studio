// A motion by its key poses. Trunk and legs go from key to key as numbers, on curves that never swing past one. A foot that
// stands rolls on its sole and stays; one in the air leaves and lands with the speed it has on the floor. The hips are no higher
// than the standing legs reach, and fly on their own when no foot stands. An arm goes round its shoulder, not straight through
// the body, and a hand that lies on something goes with it.
import * as T from "three";
import type { Body, Frame } from "./body";
import { ease, smoothly } from "./curve";
import { SIDES, type Side } from "./human";
import { standsOn, toesOver } from "./shoe";
import { back, givesWay, soleGives } from "./sole";
import { ankleOf, armsOn, hanging, hangsFrom, headroom, reachOut, shoesOf, stand, type Standing } from "./solve";
import { held, type Grip } from "./touch";
import { FPS, type Arm, type Key, type Leg, type Part, type Pose, type V3 } from "./text";

/** From one frame to another. */
export type Span = readonly [from: number, to: number];
export interface Played {
  frames: Frame[];
  stands: Record<Side, Span[]>;
  /** The hands that hang or swing free, those that lie on something, and when it sits. */
  free: Record<Side, Span[]>;
  rests: Record<Side, { span: Span; on: Part }[]>;
  sits: Span[];
}
type Low = Omit<Pose, "L" | "R">;

/** The frame of a key. */
const frameOf = ({ t }: Key) => Math.round(t * FPS);
/** The runs of keys that say so, from the first to the last one. */
function runs(keys: readonly Key[], says: (key: Key) => unknown): [number, number][] {
  const out: [number, number][] = [];
  keys.forEach((key, i) => {
    if (!says(key)) return;
    const last = out.at(-1);
    if (last && last[1] === i - 1) last[1] = i;
    else out.push([i, i]);
  });
  return out;
}

export function play(keys: readonly Key[], body: Body): Played {
  const at = keys.map(frameOf),
    n = at[at.length - 1],
    /** A number of the poses in every frame. */
    curve = (of: (pose: Pose) => number, slopes?: ReadonlyMap<number, number>) => {
      const y = smoothly(at, keys.map(({ pose }) => of(pose)), slopes);
      return Array.from({ length: n + 1 }, (_, i) => y(i));
    },
    three = (of: (pose: Pose) => V3 | undefined): V3[] => {
      const [x, y, z] = [0, 1, 2].map((c) => curve((pose) => (of(pose) ?? [0, 0, 0])[c]));
      return x.map((_, i) => [x[i], y[i], z[i]]);
    },
    spans = (says: (key: Key) => unknown): Span[] => runs(keys, says).map(([a, b]) => [at[a], at[b]]);

  const legs = { left: legsOf(keys, at, n, body, "left", curve), right: legsOf(keys, at, n, body, "right", curve) },
    hips = three(({ hips }) => hips),
    flight = flies(keys, at, legs),
    y = smoothly(at, keys.map(({ pose }, i) => flight.y(at[i]) ?? pose.hips[1]), flight.slopes),
    [pelvis, chest, head] = [three(({ pelvis }) => pelvis), three(({ chest }) => chest), three(({ head }) => head)];
  const low = Array.from({ length: n + 1 }, (_, i): Low => ({ hips: [hips[i][0], flight.y(i) ?? y(i), hips[i][2]], pelvis: pelvis[i], chest: chest[i], head: head[i], l: legs.left.at[i], r: legs.right.at[i] }));
  // Where a standing leg is too short, all of it goes lower, and comes there and back softly.
  const deep = softly(low.map((pose) => Math.max(0, -headroom(pose, body))));
  let poses = low.map((pose, i): Low => ({ ...pose, hips: [pose.hips[0], pose.hips[1] - deep[i], pose.hips[2]] }));
  if (soleGives(body)) {
    const frames = poses.map((pose) => armless(stand(pose, body))),
      made = { left: legs.left.made(frames), right: legs.right.made(frames) },
      moved = (side: Side, i: number): Leg => {
        const leg = legs[side].at[i],
          over = overFloor(body, side, leg);
        return { ...leg, ankle: over.map((x, c) => x + made[side][i][c]) as unknown as V3, toes: leg.toes ?? toesOver(shoesOf(body).shoes[side], leg.pitch ?? 0) };
      };
    poses = poses.map((pose, i) => ({ ...pose, l: moved("left", i), r: moved("right", i) }));
  }
  const on = poses.map((pose) => stand(pose, body));
  armsOf(keys, at, on);
  return {
    frames: on.map(({ turn, at }) => ({ turn, at })),
    stands: { left: legs.left.stands, right: legs.right.stands },
    free: { left: between(keys, at, ({ pose }) => pose.L.from === "shoulder"), right: between(keys, at, ({ pose }) => pose.R.from === "shoulder") },
    rests: { left: restsOf(keys, at, "L"), right: restsOf(keys, at, "R") },
    sits: spans(({ pose }) => pose.sits),
  };
}
/** Only runs of two keys or more: on the way to a single one the hand comes from somewhere else. */
const between = (keys: readonly Key[], at: readonly number[], says: (key: Key) => unknown): Span[] => runs(keys, says).filter(([a, b]) => b > a).map(([a, b]) => [at[a], at[b]]);
const restsOf = (keys: readonly Key[], at: readonly number[], arm: "L" | "R") =>
  [...new Set(keys.flatMap(({ pose }) => pose[arm].rest ?? []))].flatMap((on) => runs(keys, ({ pose }) => pose[arm].rest === on).map(([a, b]) => ({ span: [at[a], at[b]] as const, on })));
/** Trunk and legs alone, for who asks about the soles. */
function armless(on: Standing): Frame {
  for (const bone of on.body.at.keys()) if (!on.turn.has(bone)) on.set(bone, on.turn.get(on.body.up.get(bone)!)!);
  return on;
}
/** At least as much in every frame, without a corner: 5 frames before it is needed it begins. */
function softly(need: number[]) {
  const wide = 5,
    most = need.map((_, i) => Math.max(...need.slice(Math.max(0, i - wide), i + wide + 1)));
  return most.map((_, i) => {
    let sum = 0,
      all = 0;
    for (let j = -wide; j <= wide; j++) {
      const w = 1 + Math.cos((Math.PI * j) / (wide + 1));
      sum += w * most[Math.max(0, Math.min(need.length - 1, i + j))];
      all += w;
    }
    return sum / all;
  });
}

// ---- The feet ----------------------------------------------------------------------------------------------------------
/** Where the ankle is, from the middle and from the floor, as a text says it. */
function overFloor(body: Body, side: Side, leg: Leg): V3 {
  const { k } = body,
    floor = body.at.get(`${side}Foot`)!.y - shoesOf(body).shoes[side].ankle * k,
    { x, y, z } = ankleOf(body, side, leg);
  return [x / k, (y - floor) / k, z / k];
}
interface Legs {
  at: Leg[];
  stands: Span[];
  /** What a sole of its own ways asks of the ankle in each frame. */
  made(frames: readonly Frame[]): V3[];
}
function legsOf(keys: readonly Key[], at: readonly number[], n: number, body: Body, side: Side, curve: (of: (pose: Pose) => number) => number[]): Legs {
  const own = (pose: Pose) => (side === "left" ? pose.l : pose.r),
    sg = side === "left" ? 1 : -1,
    shoe = shoesOf(body).shoes[side],
    // On a high heel the foot stands steeply already.
    pitch = curve((pose) => Math.min(own(pose).pitch ?? 0, 88 - shoe.heeled)),
    yaw = curve((pose) => own(pose).yaw ?? sg * 8),
    knee = [0, 1, 2].map((c) => curve((pose) => (own(pose).knee ?? [sg * 0.12, 0, 1])[c])),
    stands = runs(keys, ({ pose }) => !own(pose).ankle),
    out: Leg[] = [];
  const turned = (i: number) => ({ yaw: yaw[i], pitch: pitch[i], knee: knee.map((c) => c[i]) as unknown as V3 });
  for (const [a, b] of stands) {
    const run = Array.from({ length: b - a + 1 }, (_, i) => own(keys[a + i].pose).toe ?? ([body.ball[side].x / body.k, body.ball[side].z / body.k] as const)),
      [x, z] = [0, 1].map((c) => smoothly(at.slice(a, b + 1), run.map((toe) => toe[c])));
    for (let i = at[a]; i <= at[b]; i++) out[i] = { ...turned(i), toe: [x(i), z(i)] };
  }
  // In the air: from where the shoe has rolled to, with the speed it has there, to where it will come down.
  const air = runs(keys, ({ pose }) => own(pose).ankle).map(([a, b]) => ({ from: a ? at[a - 1] : null, to: b < keys.length - 1 ? at[b + 1] : null, keys: keys.slice(a, b + 1) }));
  for (const { from, to, keys: ups } of air) {
    const over = (i: number) => overFloor(body, side, out[i]),
      ends = [from, to].filter((i) => i !== null),
      places = new Map<number, V3>([...ends.map((i) => [i, over(i)] as const), ...ups.map((key) => [frameOf(key), own(key.pose).ankle!] as const)].sort(([i], [j]) => i - j)),
      slope = (i: number, j: number) => (out[i] && out[j] ? over(j).map((x, c) => x - over(i)[c]) : [0, 0, 0]),
      leaves = from === null ? null : slope(from - 1, from),
      lands = to === null ? null : slope(to, to + 1),
      way = [0, 1, 2].map((c) => smoothly([...places.keys()], [...places.values()].map((p) => p[c]), new Map([...(from !== null ? [[from, leaves![c]] as const] : []), ...(to !== null ? [[to, lands![c]] as const] : [])])));
    /** How far the toes hang back as the shoe leaves the floor and as it lands. */
    const bent = (i: number | null) => (i === null ? 0 : pitch[i] - toesOver(shoe, pitch[i])),
      first = from === null ? 0 : from + 1,
      last = to === null ? n : to - 1,
      soon = Math.min(9, Math.max(1, (last - first) / 2));
    for (let i = first; i <= last; i++) {
      const toes = pitch[i] - bent(from) * (1 - ease((i - first + 1) / soon)) - bent(to) * (1 - ease((last + 1 - i) / soon)),
        near = (frames: number) => 1 - Math.exp(-frames / 1.5),
        // Off the floor at once, and down at the last moment.
        clear = -standsOn(shoe, pitch[i], toes).y + 0.012 * (from === null ? 1 : near(i - from)) * (to === null ? 1 : near(to - i)),
        [x, y, z] = way.map((c) => c(i));
      out[i] = { ...turned(i), ankle: [x, Math.max(y, clear), z], toes };
    }
  }
  return {
    at: out,
    stands: stands.map(([a, b]) => [at[a], at[b]]),
    made(frames) {
      const out: V3[] = [],
        parts = stands.map(([a, b]) => ({ from: at[a], ways: givesWay(body, side, frames.slice(at[a], at[b] + 1)) }));
      for (const { from, ways } of parts) ways.forEach((way, i) => (out[from + i] = way));
      for (let i = 0; i <= n; i++) {
        if (out[i]) continue;
        const was = parts.filter(({ from, ways }) => from + ways.length <= i).at(-1),
          next = parts.find(({ from }) => from > i),
          left = was ? was.from + was.ways.length - 1 : 0;
        out[i] = was && next ? back(was.ways.at(-1)!, next.ways[0], ease((i - left) / (next.from - left))) : (was?.ways.at(-1) ?? next!.ways[0]);
      }
      return out;
    },
  };
}

// ---- No foot on the floor ------------------------------------------------------------------------------------------------
/** What a body falls in one frame, on a leg of the texts. A longer leg jumps higher in the same time. */
const FALL = 9.81 / FPS ** 2;
/** The hips from the moment the last foot leaves to the moment the first one lands: up and down by their weight alone. */
function flies(keys: readonly Key[], at: readonly number[], legs: Record<Side, Legs>) {
  const slopes = new Map<number, number>(),
    ways = runs(keys, ({ pose }) => pose.l.ankle && pose.r.ankle).flatMap(([a, b]) => {
      if (!a || b === keys.length - 1) return [];
      const from = Math.max(...SIDES.map((side) => legs[side].stands.filter(([, to]) => to < at[a]).at(-1)?.[1] ?? 0)),
        to = Math.min(...SIDES.map((side) => legs[side].stands.find(([lands]) => lands > at[b])?.[0] ?? Infinity)),
        high = (frame: number) => keys[at.indexOf(frame)].pose.hips[1],
        long = to - from,
        up = (high(to) - high(from)) / long + (FALL * long) / 2;
      slopes.set(from, up);
      slopes.set(to, up - FALL * long);
      return [{ from, to, y: (i: number) => high(from) + up * (i - from) - (FALL * (i - from) ** 2) / 2 }];
    });
  return { slopes, y: (i: number) => ways.find(({ from, to }) => i >= from && i <= to)?.y(i) };
}

// ---- The arms ----------------------------------------------------------------------------------------------------------
/** An arm in numbers that can go from any place to any other without a jump: how far the hand is from the shoulder, in lengths of
 *  the arm; which way, as a turn from the way to the front and outside, whose other end lies inside the back, where no hand
 *  goes; how far the elbow goes round; the wrist; and how much room it leaves the clothes. */
const NUMBERS = ["far", "out", "up", "elbow", "roll", "bendUp", "bendFront", "curl", "room"] as const;
type Numbers = Record<(typeof NUMBERS)[number], number>;
const axesOf = (side: Side) => {
  const front = new T.Vector3(side === "left" ? 0.45 : -0.45, -0.35, 0.82).normalize(),
    a = new T.Vector3(0, 1, 0).addScaledVector(front, -front.y).normalize();
  return { front, a, b: front.clone().cross(a) };
};
const AXES = { left: axesOf("left"), right: axesOf("right") };
/** The turn that brings the front way to that one. */
function wayTo(side: Side, out: number, up: number) {
  const { a, b } = AXES[side],
    much = Math.hypot(out, up);
  return new T.Quaternion().setFromAxisAngle(much ? a.clone().multiplyScalar(out / much).addScaledVector(b, up / much) : a, much);
}
function armsOf(keys: readonly Key[], at: readonly number[], on: Standing[]) {
  const { body } = on[0],
    long = (side: Side) => on[0].length(`${side}LowerArm`) + on[0].length(`${side}Hand`),
    chest = (i: number) => on[i].turn.get(on[i].chest)!,
    arm = (key: Key, side: Side): Arm => (side === "left" ? key.pose.L : key.pose.R);
  /** Reads an arm that has been put somewhere. */
  const numbers = (i: number, side: Side, hand: T.Vector3, elbow: T.Vector3, { wrist, curl = 0.28 }: { wrist: ReturnType<typeof reachOut>["wrist"]; curl?: number }, room: number): Numbers => {
    const { front, a, b } = AXES[side],
      way = hand.clone().normalize(),
      turn = new T.Quaternion().setFromUnitVectors(front, way),
      much = 2 * Math.acos(Math.min(1, turn.w)),
      axis = new T.Vector3(turn.x, turn.y, turn.z).normalize().multiplyScalar(much),
      open = elbow.clone().applyQuaternion(chest(i).clone().invert());
    return {
      far: hand.length(), out: axis.dot(a), up: axis.dot(b), elbow: Math.atan2(open.dot(b.clone().applyQuaternion(turn)), open.dot(a.clone().applyQuaternion(turn))),
      roll: wrist.roll, bendUp: wrist.bend[0], bendFront: wrist.bend[1], curl, room,
    };
  };
  const fromShoulder = (i: number, side: Side, ends: T.Vector3) => ends.clone().sub(hangsFrom(on[i], side)).applyQuaternion(chest(i).clone().invert()).divideScalar(long(side));
  const pole = (i: number, side: Side, { out, up, elbow }: Pick<Numbers, "out" | "up" | "elbow">) => {
    const { a, b } = AXES[side];
    return a.clone().multiplyScalar(Math.cos(elbow)).addScaledVector(b, Math.sin(elbow)).applyQuaternion(wayTo(side, out, up)).applyQuaternion(chest(i));
  };

  // The keys as the solver finds them, on the trunk as it stands in their frames.
  const found = keys.map(({ pose }, j) => armsOn(on[at[j]], pose));
  for (const side of SIDES) {
    const key = keys.map((k, j) => {
      const text = arm(k, side),
        is = found[j][side],
        hangs = text.from === "shoulder" && !text.rest;
      return numbers(at[j], side, hangs ? new T.Vector3(...text.at) : fromShoulder(at[j], side, on[at[j]].place(`${side}Hand`)), is.out, is, +hangs);
    });
    // Half a turn more or less is the same elbow: it goes the short way.
    for (let j = 1; j < key.length; j++) key[j].elbow -= Math.round((key[j].elbow - key[j - 1].elbow) / (2 * Math.PI)) * 2 * Math.PI;
    const elbows = smoothly(at, key.map(({ elbow }) => elbow)),
      closes = smoothly(at, key.map(({ curl }) => curl)),
      lying = runs(keys, (k) => arm(k, side).rest).filter(([a, b]) => b > a && keys.slice(a, b).every((k, i) => arm(k, side).rest === arm(keys[a + i + 1], side).rest));
    /** Puts down a hand that lies on something, between two keys before `last`. */
    const lie = (i: number, last: number) => {
      const j = Math.min(last - 1, at.filter((frame) => frame <= i).length - 1),
        w = ease((i - at[j]) / (at[j + 1] - at[j])),
        [a, b] = [found[j][side].grip!, found[j + 1][side].grip!].map((grip: Grip) => held(on[i], grip)),
        ends = a.ends.lerp(b.ends, w),
        turn = a.turn.slerp(b.turn, w),
        way = numbers(i, side, fromShoulder(i, side, ends), new T.Vector3(0, 1, 0), { wrist: { roll: 0, bend: [0, 0] } }, 0);
      return reachOut(on[i], side, ends, { elbow: pole(i, side, { ...way, elbow: elbows(i) }), hand: () => turn, curl: closes(i) }, 0);
    };
    const lies = new Map<number, Numbers>();
    for (const [a, b] of lying)
      for (let i = at[a]; i <= at[b]; i++) {
        const is = lie(i, b);
        lies.set(i, numbers(i, side, fromShoulder(i, side, on[i].place(`${side}Hand`)), is.out, { wrist: is.wrist, curl: closes(i) }, 0));
      }
    // A free hand comes to such a place with the speed it will have there, and leaves with it.
    const slopes = (name: keyof Numbers) =>
      new Map(
        lying.flatMap(([a, b]) => {
          const by = (i: number) => lies.get(i + 1)![name] - lies.get(i)![name];
          return [[at[a], by(at[a])] as const, [at[b], by(at[b] - 1)] as const];
        }),
      );
    const goes = Object.fromEntries(NUMBERS.map((name) => [name, name === "elbow" || name === "curl" || name === "room" ? smoothly(at, key.map((k) => k[name])) : smoothly(at, key.map((k) => k[name]), slopes(name))])) as Record<keyof Numbers, (i: number) => number>;
    for (const i of on.keys()) {
      if (lies.has(i)) continue;
      const now = Object.fromEntries(NUMBERS.map((name) => [name, goes[name](i)])) as Numbers,
        hand = AXES[side].front.clone().applyQuaternion(wayTo(side, now.out, now.up)).multiplyScalar(now.far);
      reachOut(on[i], side, hanging(on[i], side, hand, now.room), { elbow: pole(i, side, now), wrist: { roll: now.roll, bend: [now.bendUp, now.bendFront] }, curl: now.curl }, 0);
    }
  }
  for (const frame of on) for (const bone of body.at.keys()) frame.place(bone);
}
