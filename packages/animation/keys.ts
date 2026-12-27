// A motion by its key poses. Trunk and legs go from key to key as numbers, on curves that never swing past one. A foot that
// stands rolls on its sole and stays; one in the air leaves and lands with the speed it has on the floor. The hips are no higher
// than the standing legs reach, and fly on their own when no foot stands. The arms are in armway.ts.
import { armsOf } from "./armway";
import type { Body, Frame } from "./body";
import { ease, runs, smoothly, softly } from "./curve";
import { SIDES, type Side } from "./human";
import { standsOn, toesOver } from "./shoe";
import { back, givesWay, soleGives } from "./sole";
import { ankleOf, headroom, shoesOf, stand, type Standing } from "./solve";
import { FPS, type Key, type Leg, type Part, type Pose, type V3 } from "./text";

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
  const on = poses.map((pose) => armless(stand(pose, body)));
  armsOf(keys, at, on);
  return {
    frames: on.map(({ turn, at }) => ({ turn, at })),
    stands: { left: legs.left.stands, right: legs.right.stands },
    free: { left: together(keys, at, ({ pose }) => pose.L.from === "shoulder"), right: together(keys, at, ({ pose }) => pose.R.from === "shoulder") },
    rests: { left: restsOf(keys, at, "L"), right: restsOf(keys, at, "R") },
    sits: spans(({ pose }) => pose.sits),
  };
}
/** Only runs of two keys or more: on the way to a single one the hand comes from somewhere else. */
const together = (keys: readonly Key[], at: readonly number[], says: (key: Key) => unknown): Span[] => runs(keys, says).filter(([a, b]) => b > a).map(([a, b]) => [at[a], at[b]]);
const restsOf = (keys: readonly Key[], at: readonly number[], arm: "L" | "R") =>
  [...new Set(keys.flatMap(({ pose }) => pose[arm].rest ?? []))].flatMap((on) => runs(keys, ({ pose }) => pose[arm].rest === on).map(([a, b]) => ({ span: [at[a], at[b]] as const, on })));
/** Trunk and legs alone, the arms wherever that takes them. */
function armless(on: Standing) {
  for (const bone of on.body.at.keys()) if (!on.turn.has(bone)) on.set(bone, on.turn.get(on.body.up.get(bone)!)!);
  return on;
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
