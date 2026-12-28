// When the feet of a recorded motion stand. A file does not say it, and its feet slide, float and sink a little. A heel, a ball
// or a tip that is near the floor and nearly still stands there.
import * as T from "three";
import { carry, placeOf, type Body, type Carried, type Frame, type Spot } from "./body";
import { runs } from "./curve";
import { overFloor } from "./floor";
import { SIDES, type Side } from "./human";
import type { Span } from "./keys";
import { FPS } from "./text";

/** So near the floor and so slow a part of the shoe begins to stand, and so far and so fast it no longer does: metres on a leg of
 *  the texts, and metres a second. */
const COMES = { high: 0.03, fast: 0.3 },
  GOES = { high: 0.045, fast: 0.55 };
/** So fast it may be anyway at the ends of a stance. */
const EDGE = 0.12;
/** Frames a foot stands at least, and frames for which it may seem to move in between. */
const LEAST = 5,
  GAP = 4;

/** Heel, ball and tip of a sole as it lies on the floor. */
function zonesOf(body: Body, side: Side): Spot[][] {
  const low = Math.min(...body.soles[side].map(({ at }) => at.y)),
    flat = body.soles[side].filter(({ at }) => at.y < low + 0.012 * body.k),
    along = flat.map(({ at }) => at.z),
    [heel, tip] = [Math.min(...along), Math.max(...along)],
    ball = body.ball[side].z,
    long = tip - heel,
    zones = [flat.filter(({ at }) => at.z < heel + 0.25 * long), flat.filter(({ at }) => Math.abs(at.z - ball) < 0.12 * long), flat.filter(({ at }) => at.z > tip - 0.15 * long)];
  return zones.filter((zone) => zone.length).map((zone) => zone.filter((_, i) => i % Math.ceil(zone.length / 8) === 0));
}
/** Where the zones of both feet are in every frame. */
function feetOf(body: Body, frames: readonly Frame[]) {
  const zones = { left: zonesOf(body, "left"), right: zonesOf(body, "right") },
    p = new T.Vector3();
  return frames.map((frame) => {
    const carried = carry(body, frame),
      middle = (zone: Spot[]) => zone.reduce((sum, spot) => sum.add(placeOf(spot, carried, p)), new T.Vector3()).divideScalar(zone.length);
    return { left: zones.left.map(middle), right: zones.right.map(middle), lies: { left: lies(carried, "left"), right: lies(carried, "right") } };
  });
}
/** A foot on its edge or on its instep lies there, as when somebody sits on the floor. Nobody stands on it. */
function lies(carried: Carried, side: Side) {
  const [, aside, , , , up] = carried.get(`${side}Foot`)!.elements;
  return Math.abs(aside) > Math.sin(40 * T.MathUtils.DEG2RAD) || up < -0.3;
}
type Feet = ReturnType<typeof feetOf>;

/** Metres a second that somebody goes who stays over one spot, while the floor goes by the other way. */
export interface Belt {
  ahead: number;
  left: number;
}
/** How a recorded motion stands: `floor` is its height in the axes of the body. */
export interface Stood {
  floor: number;
  belt: Belt;
  stands: Record<Side, Span[]>;
}
/** `goes`: how a loop travelled, where its file says so. `step`: the frames from one key of the file to the
 *  next. In between a foot that stands creeps a little. */
export function stoodOf(body: Body, frames: readonly Frame[], loop: boolean, goes: Belt | null = null, step = 1): Stood {
  const { k } = body,
    feet = feetOf(body, frames),
    n = frames.length - 1,
    // A loop goes on over its end.
    at = (i: number) => feet[loop ? ((i % n) + n) % n : Math.max(0, Math.min(n, i))],
    speed = (side: Side, zone: number, i: number, before = 1, after = 1) => {
      const [a, b] = loop ? [i - before, i + after] : [Math.max(0, i - before), Math.min(n, i + after)];
      return at(b)[side][zone].clone().sub(at(a)[side][zone]).multiplyScalar(FPS / Math.max(1, b - a));
    },
    belt = goes ?? (loop ? beltOf(feet, speed, k) : { ahead: 0, left: 0 }),
    floor = floorOf(body, frames, feet, (side, zone, i) => Math.hypot(speed(side, zone, i).x + belt.left, speed(side, zone, i).z + belt.ahead), k);
  /** Metres a second against the floor. In the first and the last frame that it stands a foot is still on one side only. */
  const creeps = (side: Side, zone: number, i: number) =>
    Math.min(
      ...([[1, 0], [0, 1]] as const).map(([before, after]) => {
        const v = speed(side, zone, i, before, after);
        return !loop && (i - before < 0 || i + after > n) ? Infinity : Math.hypot(v.x + belt.left, v.y, v.z + belt.ahead);
      }),
    );
  const spans = (side: Side): Span[] => {
    let stands = false;
    const zones = at(0)[side].map((_, zone) => zone),
      down = (i: number) => {
        const { high, fast } = stands ? GOES : COMES;
        return (stands = !at(i).lies[side] && zones.some((zone) => at(i)[side][zone].y - floor < high * k && creeps(side, zone, i) < fast * k));
      };
    // Of a loop three rounds: in the second one all begins as it goes on.
    const says = Array.from({ length: (loop ? 3 : 1) * n + 1 }, (_, i) => down(i)),
      found = runs(says, (is) => is).reduce<[number, number][]>((all, [a, b]) => {
        const last = all.at(-1);
        if (last && a - last[1] <= GAP) last[1] = b;
        else all.push([a, b]);
        return all;
      }, []);
    // At its ends a foot is still coming down or already leaving, if it is much faster there than it is while it stands.
    const fast = (i: number) => Math.min(...zones.filter((zone) => at(i)[side][zone].y - floor < GOES.high * k).map((zone) => creeps(side, zone, i)));
    for (const span of found) {
      const all = Array.from({ length: span[1] - span[0] + 1 }, (_, u) => fast(span[0] + u)),
        still = Math.max(EDGE * step * k, 2 * middleOf([...all]));
      while (span[1] > span[0] && all[0] > still) all.shift(), span[0]++;
      while (span[1] > span[0] && all[all.length - 1] > still) all.pop(), span[1]--;
    }
    const long = found.filter(([a, b]) => b - a >= LEAST);
    if (!loop) return long;
    if (long.some(([a, b]) => b - a >= n)) return [[0, n]];
    return long.filter(([a]) => a >= n && a < 2 * n).map(([a, b]): Span => [a - n, b - n]);
  };
  return { floor, belt, stands: { left: spans("left"), right: spans("right") } };
}

const middleOf = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1];
/** A walk that stays over one spot has its feet drawn back under it, or to one side, all at one speed. A shoe that lies flat says it
 *  best. */
function beltOf(feet: Feet, speed: (side: Side, zone: number, i: number) => T.Vector3, k: number): Belt {
  const low = feet.reduce((least, frame) => Math.min(least, ...frame.left.map(({ y }) => y), ...frame.right.map(({ y }) => y)), Infinity),
    flat = feet.slice(0, -1).flatMap((frame, i) =>
      SIDES.filter((side) => frame[side].every(({ y }) => y < low + 0.035 * k)).map((side) => frame[side].reduce((sum, _, zone) => sum.add(speed(side, zone, i)), new T.Vector3()).divideScalar(frame[side].length)),
    ),
    ways: Belt[] = [{ ahead: -middleOf(flat.map(({ z }) => z)), left: 0 }, { ahead: 0, left: -middleOf(flat.map(({ x }) => x)) }];
  return (
    ways.find(({ ahead, left }) => {
      const fast = Math.abs(ahead + left),
        alike = flat.filter(({ x, z }) => Math.hypot(x + left, z + ahead) < 0.25 * fast);
      return fast > 0.3 * k && alike.length > 0.6 * flat.length;
    }) ?? { ahead: 0, left: 0 }
  );
}
/** The height at which feet stand still. A file may count from the hips, or float a little; but feet that hang over the floor of
 *  their file, as when somebody sits on something, do not stand. */
function floorOf(body: Body, frames: readonly Frame[], feet: Feet, speed: (side: Side, zone: number, i: number) => number, k: number) {
  const still = feet.flatMap((frame, i) => {
    const all = SIDES.flatMap((side) => (frame.lies[side] ? [] : frame[side].map((at, zone) => ({ side, zone, y: at.y }))));
    if (!all.length) return [];
    const low = all.reduce((a, b) => (b.y < a.y ? b : a));
    return speed(low.side, low.zone, i) < COMES.fast * k ? [low.y] : [];
  });
  // With both feet laid down it is knees and thighs that say where the floor is.
  if (!still.length) {
    const under = overFloor(body, carry(body, frames[0]));
    return under !== null && Math.abs(under) < 0.08 * k ? under : 0;
  }
  const floor = middleOf(still);
  return floor > 0.08 * k ? 0 : floor;
}
