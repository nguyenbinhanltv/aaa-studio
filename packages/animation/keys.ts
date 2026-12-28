// A motion by its key poses. Trunk and legs go from key to key as numbers, on curves that never swing past one. A foot that
// stands rolls on its sole and stays; one in the air leaves and lands with the speed it has on the floor. The hips are no higher
// than the standing legs reach, and fly on their own when no foot stands. The arms are in armway.ts.
import { armsOf } from "./armway";
import type { Body, Frame } from "./body";
import { breathOver } from "./breath";
import { ease, roundClosed, runs, smoothly, softly } from "./curve";
import { armless, lowOn, lying } from "./floor";
import { SIDES, type Side } from "./human";
import { standsOn, toesOver } from "./shoe";
import { givesAll, soleGives } from "./sole";
import { ankleOf, headroom, shoesOf, stand } from "./solve";
import { FPS, onItsFeet, type Key, type Leg, type Pose, type V3 } from "./text";

/** From one frame to another. */
export type Span = readonly [from: number, to: number];
type Low = Omit<Pose, "L" | "R">;

/** The frame of a key. */
export const frameOf = ({ t }: Key) => Math.round(t * FPS);
/** When its feet stand, its hands swing or lie on something, and it sits. */
export function timesOfKeys(keys: readonly Key[], loop = false) {
  const n = frameOf(keys[keys.length - 1]),
    spans = (says: (key: Key) => unknown) => runs(keys, says).map(([a, b]): Span => [frameOf(keys[a]), frameOf(keys[b])]),
    // On the way to a single key the hand comes from somewhere else.
    free = (arm: "L" | "R") => spans(({ pose }) => pose[arm].from === "shoulder").filter(([a, b]) => b > a),
    /** Whoever stands on a foot at the end of a loop stands on it again as it begins. */
    over = (stands: Span[]): Span[] => {
      const [first, last] = [stands[0], stands[stands.length - 1]];
      return loop && stands.length > 1 && first[0] === 0 && last[1] === n ? [...stands.slice(1, -1), [last[0], n + first[1]]] : stands;
    },
    rests = (arm: "L" | "R") => [...new Set(keys.flatMap(({ pose }) => pose[arm].rest ?? []))].flatMap((on) => spans(({ pose }) => pose[arm].rest === on).map((span) => ({ span, on })));
  return {
    frames: n,
    loop,
    stands: { left: over(spans(({ pose }) => !pose.l.ankle)), right: over(spans(({ pose }) => !pose.r.ankle)) },
    free: { left: free("L"), right: free("R") },
    rests: { left: rests("L"), right: rests("R") },
    sits: spans(({ pose }) => pose.sits),
    down: spans(({ pose }) => pose.down),
    leans: spans(({ pose }) => pose.wall),
    hits: keys.filter(({ hit }) => hit).map(frameOf),
  };
}

/** The body in every frame. The last pose of a `loop` is its first one, everything goes on over it, and the body breathes. */
export function play(keys: readonly Key[], body: Body, loop = false): Frame[] {
  const at = keys.map(frameOf),
    n = at[at.length - 1],
    /** A number of the poses in every frame. */
    curve = (of: (pose: Pose) => number, slopes?: ReadonlyMap<number, number>) => {
      const y = smoothly(at, keys.map(({ pose }) => of(pose)), slopes, loop);
      return Array.from({ length: n + 1 }, (_, i) => y(i));
    },
    three = (of: (pose: Pose) => V3 | undefined): V3[] => {
      const [x, y, z] = [0, 1, 2].map((c) => curve((pose) => (of(pose) ?? [0, 0, 0])[c]));
      return x.map((_, i) => [x[i], y[i], z[i]]);
    };

  const breath = loop ? breathOver(n) : null,
    // Whoever sits or leans breathes with the chest alone.
    free = +keys.every(({ pose }) => onItsFeet(pose)),
    legs = { left: legsOf(keys, at, body, "left", curve, loop), right: legsOf(keys, at, body, "right", curve, loop) },
    hips = three(({ hips }) => hips),
    flight = flies(keys, at, legs),
    y = smoothly(at, keys.map(({ pose }, i) => flight.y(at[i]) ?? pose.hips[1]), flight.slopes, loop),
    [pelvis, chest, head] = [three(({ pelvis }) => pelvis), three(({ chest }) => chest), three(({ head }) => head)];
  const low = Array.from({ length: n + 1 }, (_, i): Low => {
    const by = breath?.(i),
      also = (is: V3, more: V3 = [0, 0, 0]): V3 => [is[0] + more[0], is[1] + more[1], is[2] + more[2]];
    return { hips: also([hips[i][0], flight.y(i) ?? y(i), hips[i][2]], by && [0, by.hips * free, 0]), pelvis: pelvis[i], chest: also(chest[i], by?.chest), head: also(head[i], by?.head), l: legs.left.at[i], r: legs.right.at[i] };
  });
  // Where a standing leg is too short, all of it goes lower, and comes there and back softly.
  const deep = roundClosed(low.map((pose) => Math.max(0, -headroom(pose, body))), loop, (list) => softly(list));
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
  for (const span of runs(keys, ({ pose }) => pose.down)) poses = keepsDown(poses, at[span[0]], at[span[1]], body);
  const on = poses.map((pose) => armless(stand(pose, body)));
  armsOf(keys, at, on, breath);
  const frames = on.map(({ turn, at }) => ({ turn, at }));
  return loop ? [...frames.slice(0, -1), frames[0]] : frames;
}
/** Frames from one look at how the body lies on the floor to the next. */
const LOOK = 6;
/** Between two poses on the floor, from one frame to another, knees and thighs stay down, however the body turns over them. */
function keepsDown(poses: Low[], from: number, to: number, body: Body): Low[] {
  const parts = Math.ceil((to - from) / LOOK);
  if (!parts) return poses;
  const frames = Array.from({ length: parts + 1 }, (_, s) => Math.round(from + ((to - from) * s) / parts)),
    by = smoothly(frames, frames.map((i) => lowOn(poses[i], body) - poses[i].hips[1]));
  return poses.map((pose, i) => (i < from || i > to ? pose : { ...pose, hips: [pose.hips[0], pose.hips[1] + by(i), pose.hips[2]] }));
}
// ---- The feet ----------------------------------------------------------------------------------------------------------
/** Where the ankle is, from the middle and from the floor, as a text says it. */
export function overFloor(body: Body, side: Side, leg: Leg): V3 {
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
function legsOf(keys: readonly Key[], at: readonly number[], body: Body, side: Side, curve: (of: (pose: Pose) => number) => number[], loop: boolean): Legs {
  const n = at[at.length - 1],
    own = (pose: Pose) => (side === "left" ? pose.l : pose.r),
    sg = side === "left" ? 1 : -1,
    shoe = shoesOf(body).shoes[side],
    // On a high heel the foot stands steeply already. One that lies may point straight back.
    pitch = curve((pose) => Math.min(own(pose).pitch ?? 0, own(pose).lies ? Infinity : 88 - shoe.heeled)),
    yaw = curve((pose) => own(pose).yaw ?? sg * 8),
    tip = keys.some(({ pose }) => own(pose).tip) ? curve((pose) => own(pose).tip ?? 0) : null,
    knee = [0, 1, 2].map((c) => curve((pose) => (own(pose).knee ?? [sg * 0.12, 0, 1])[c])),
    stands = runs(keys, ({ pose }) => !own(pose).ankle),
    out: Leg[] = [];
  const turned = (i: number) => ({ yaw: yaw[i], pitch: pitch[i], ...(tip && { tip: tip[i] }), knee: knee.map((c) => c[i]) as unknown as V3 });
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
      way = [0, 1, 2].map((c) => smoothly([...places.keys()], [...places.values()].map((p) => p[c]), new Map([...(from !== null ? [[from, leaves![c]] as const] : []), ...(to !== null ? [[to, lands![c]] as const] : [])]), loop && !ends.length));
    /** How far the toes hang back as the shoe leaves the floor and as it lands. */
    const bent = (i: number | null) => (i === null ? 0 : pitch[i] - toesOver(shoe, pitch[i])),
      first = from === null ? 0 : from + 1,
      last = to === null ? n : to - 1,
      soon = Math.min(9, Math.max(1, (last - first) / 2)),
      // From one pose to the next that has the foot lie on the floor it stays there. One against a wall is as high as the pose says.
      lies = runs(ups, ({ pose }) => own(pose).lies && !pose.wall).map(([a, b]): Span => [frameOf(ups[a]), frameOf(ups[b])]);
    for (let i = first; i <= last; i++) {
      const toes = pitch[i] - bent(from) * (1 - ease((i - first + 1) / soon)) - bent(to) * (1 - ease((last + 1 - i) / soon)),
        near = (frames: number) => 1 - Math.exp(-frames / 1.5),
        // Off the floor at once, and down at the last moment.
        off = 0.012 * (from === null ? 1 : near(i - from)) * (to === null ? 1 : near(to - i)),
        [x, y, z] = way.map((c) => c(i));
      if (lies.length) {
        const on = lying(body, side, { ...turned(i), toes }),
          far = Math.min(...lies.map(([a, b]) => Math.max(a - i, i - b, 0)));
        out[i] = { ...turned(i), ankle: [x, far ? Math.max(y, on + off * near(far)) : on, z], toes };
      } else out[i] = { ...turned(i), ankle: [x, Math.max(y, -standsOn(shoe, pitch[i], toes).y + off), z], toes };
    }
  }
  return {
    at: out,
    stands: stands.map(([a, b]) => [at[a], at[b]]),
    made: (frames) => givesAll(body, side, timesOfKeys(keys, loop).stands[side], frames, loop),
  };
}

// ---- No foot on the floor ------------------------------------------------------------------------------------------------
/** What a body falls in one frame, on a leg of the texts. A longer leg jumps higher in the same time. */
const FALL = 9.81 / FPS ** 2;
/** The hips from the moment the last foot leaves to the moment the first one lands: up and down by their weight alone. */
function flies(keys: readonly Key[], at: readonly number[], legs: Record<Side, Legs>) {
  const slopes = new Map<number, number>(),
    ways = runs(keys, ({ pose }) => pose.l.ankle && pose.r.ankle).flatMap(([a, b]) => {
      if (!a || b === keys.length - 1 || !keys.slice(a, b + 1).every(({ pose }) => onItsFeet(pose))) return [];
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
