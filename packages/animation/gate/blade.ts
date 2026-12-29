// What a blade must not do in a motion (docs/planning/motion-library.md, "The gate every entry passes"). It is read where the hand
// carries it as the clip plays, and between two frames too: a fast one goes half a metre from one to the next, and would be through an
// arm that no frame shows. These rules have names and limits of their own, since a body without a sword knows nothing of them.
import * as T from "three";
import type { Body, Carried } from "../body";
import type { Motion } from "../clip";
import { SIDES, type Human, type Side } from "../human";
import type { Span } from "../keys";
import { bladeOf, inHand, SWORD, type Blade, type InHand } from "../weapon";
import type { Played } from "./rules";

export const BLADE = {
  /** In a stance or a guard it points further from the front than this. */
  front: { limit: 45, unit: "°" },
  /** It is in the head, the trunk, a leg or an arm of whoever holds it. Cloth that hangs wide of them is not asked. */
  self: { limit: 0, unit: "cm" },
  /** It goes under the floor. */
  under: { limit: 0, unit: "cm" },
  /** While a cut is fast its edge looks another way than it goes, and in a thrust its point does. */
  leads: { limit: 40, unit: "°" },
} as const;
export type BladeRule = keyof typeof BLADE;
export interface BladeVerdict {
  rule: BladeRule;
  /** How bad it gets, less than nothing with room to spare. Null: it could not be read. */
  worst: number | null;
  limit: number;
  ok: boolean;
  at?: number;
  /** What it touches or comes nearest to. */
  part?: Human;
}

/** `points`: the frames in which it has to point to the front, for a motion that is no stance as a whole. */
export function judgeBlade(played: Played, { sword, hits = [], loop }: Pick<Motion, "sword" | "hits" | "loop">, points: readonly Span[] = loop ? [[0, played.carried.length - 1]] : [], held?: InHand): BladeVerdict[] {
  if (!sword) return [];
  const { body, carried, lost } = played,
    level = Math.min(...SIDES.flatMap((side) => body.soles[side].map(({ at }) => at.y))),
    list: BladeVerdict[] = [],
    says = (rule: BladeRule, worst: number | null, at?: number, part?: Human) => void list.push({ rule, worst, limit: BLADE[rule].limit, ok: worst !== null && worst <= BLADE[rule].limit, at, part });
  if (lost !== undefined) return (Object.keys(BLADE) as BladeRule[]).map((rule) => ({ rule, worst: null, limit: BLADE[rule].limit, ok: false, at: lost }));
  const blades = bladeOf(held ?? inHand(body, sword), carried),
    worst = (of: (blade: Blade) => number, frames: readonly number[]) => frames.map((i) => ({ i, much: of(blades[i]) })).reduce((a, b) => (b.much > a.much ? b : a));
  if (points.length) {
    const { i, much } = worst(({ guard, tip }) => tip.clone().sub(guard).angleTo(FRONT) * T.MathUtils.RAD2DEG, points.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, n) => from + n)));
    says("front", much, i);
  }
  const near = touches(body, carried, blades, sword);
  says("self", near && near.deep * 100, near?.at, near?.part);
  const low = worst(({ guard, tip }) => level - Math.min(guard.y, tip.y), [...blades.keys()]);
  says("under", Number.isFinite(level) ? low.much * 100 : null, low.i);
  if (hits.length) {
    const off = hits.flatMap((hit) => swingRound(blades, hit)).map((i) => ({ i, much: leads(blades, i) })).reduce((a, b) => (b.much > a.much ? b : a));
    says("leads", off.much, off.i);
  }
  return list;
}
const FRONT = new T.Vector3(0, 0, 1);

// ---- How it goes -----------------------------------------------------------------------------------------------------------
/** How far its point goes round each frame, metres a frame. */
export const speeds = (blades: readonly Blade[]) => blades.map((_, i) => goes(blades, i, 1).length());
/** The way of a place on the blade at a frame, `along` from the guard (0) to the point (1), metres a frame. */
function goes(blades: readonly Blade[], i: number, along: number) {
  const at = (n: number) => blades[n].guard.clone().lerp(blades[n].tip, along),
    [before, after] = [Math.max(0, i - 1), Math.min(blades.length - 1, i + 1)];
  return at(after).sub(at(before)).divideScalar(Math.max(1, after - before));
}
/** The frames round a hit in which the point is at least half as fast as it gets there. */
function swingRound(blades: readonly Blade[], hit: number) {
  const fast = speeds(blades),
    top = Math.max(...fast.slice(Math.max(0, hit - 3), hit + 4)),
    out = [hit];
  for (let i = hit - 1; i > 0 && fast[i] > top / 2; i--) out.push(i);
  for (let i = hit + 1; i < blades.length - 1 && fast[i] > top / 2; i++) out.push(i);
  return out;
}
/** How far its edge, or its point if it goes that way, is off the way it goes there, degrees. */
export function leads(blades: readonly Blade[], i: number) {
  const { guard, tip, edge } = blades[i],
    way = goes(blades, i, 0.75),
    along = tip.clone().sub(guard).normalize();
  return Math.min(edge.angleTo(way.clone().projectOnPlane(along)), along.angleTo(way)) * T.MathUtils.RAD2DEG;
}

// ---- What it touches -------------------------------------------------------------------------------------------------------
/** A part of the body round the line of its bone, at rest: how far its skin is from that line, by the way along it and the way round. */
interface Piece {
  bone: Human;
  from: T.Vector3;
  along: T.Vector3;
  aside: T.Vector3;
  front: T.Vector3;
  low: number;
  high: number;
  rings: number[][];
}
/** So many ways round a bone, and a ring for each so many metres of it. */
const WAYS = 16,
  RING = 0.03;
/** The bones a blade may meet, and where each ends. */
const PARTS: readonly (readonly [Human, Human | null])[] = [
  ["hips", "spine"], ["spine", "chest"], ["chest", "neck"], ["upperChest", "neck"], ["neck", "head"], ["head", null],
  ...SIDES.flatMap((side) => [["UpperLeg", "LowerLeg"], ["LowerLeg", "Foot"], ["Foot", "Toes"], ["UpperArm", "LowerArm"], ["LowerArm", "Hand"], ["Hand", "MiddleProximal"]].map(([a, b]) => [`${side}${a}`, `${side}${b}`] as [Human, Human])),
];
const kept = new WeakMap<Body, Piece[]>();
function piecesOf(body: Body): Piece[] {
  const had = kept.get(body);
  if (had) return had;
  const parts = new Map(PARTS.filter(([bone]) => body.at.has(bone))),
    spots = new Map<Human, T.Vector3[]>([...parts.keys()].map((bone) => [bone, []]));
  body.skin((main) => spots.has(main), ({ main, at }) => void spots.get(main)!.push(at));
  const pieces = [...parts].flatMap(([bone, end]): Piece[] => {
    const from = body.at.get(bone)!,
      to = (end && (body.at.get(end) ?? body.at.get("neck"))) || from.clone().add(new T.Vector3(0, 1, 0)),
      along = to.clone().sub(from).normalize(),
      aside = new T.Vector3(Math.abs(along.x) > 0.7 ? 0 : 1, Math.abs(along.x) > 0.7 ? 1 : 0, 0).projectOnPlane(along).normalize(),
      seen = spots.get(bone)!.map((p) => {
        const q = p.clone().sub(from),
          t = q.dot(along);
        return { q, t, far: q.addScaledVector(along, -t).length() };
      });
    if (seen.length < 20) return [];
    // What is worn wide, and a braid, hang further out than the skin.
    const thick = seen.map(({ far }) => far).sort((a, b) => a - b)[Math.floor(seen.length / 4)],
      own = seen.filter(({ far }) => far < Math.max(1.9 * thick, 0.05 * body.k)),
      [low, high] = [Math.min(...own.map(({ t }) => t)), Math.max(...own.map(({ t }) => t))],
      piece: Piece = { bone, from, along, aside, front: along.clone().cross(aside), low, high, rings: Array.from({ length: Math.ceil((high - low) / (RING * body.k)) + 1 }, () => []) };
    for (const { q, t, far } of own) {
      const ring = piece.rings[Math.round((t - low) / (RING * body.k))],
        way = wayRound(piece, q);
      ring[way] = Math.max(ring[way] ?? 0, far);
    }
    // Where no spot says it, the skin is as far as beside it.
    let last: number[] | undefined;
    piece.rings = piece.rings.map((ring) => {
      const known = Object.values(ring);
      if (known.length < 3) return (last ??= new Array(WAYS).fill(thick));
      const middle = known.reduce((sum, x) => sum + x, 0) / known.length;
      return (last = Array.from({ length: WAYS }, (_, way) => ring[way] ?? Math.max(ring[(way + 1) % WAYS] ?? 0, ring[(way + WAYS - 1) % WAYS] ?? 0) ?? middle).map((x) => x || middle));
    });
    return [piece];
  });
  kept.set(body, pieces);
  return pieces;
}
const wayRound = ({ aside, front }: Pick<Piece, "aside" | "front">, q: T.Vector3) => (Math.round((Math.atan2(q.dot(front), q.dot(aside)) / (2 * Math.PI)) * WAYS) + WAYS) % WAYS;
/** How deep a place is in a part, metres; less than nothing outside. */
function deepIn(piece: Piece, p: T.Vector3, k: number) {
  const { from, along, low, high, rings } = piece,
    q = p.clone().sub(from),
    t = q.dot(along),
    far = q.addScaledVector(along, -t).length(),
    ring = rings[Math.round((Math.max(low, Math.min(high, t)) - low) / (RING * k))],
    out = far - ring[wayRound(piece, q)],
    over = Math.max(low - t, t - high);
  return over > 0 ? -Math.hypot(over, Math.max(0, out)) : -out;
}
/** So far the point goes at most from one look to the next, metres, and so many places of the blade are looked at. */
const STEP = 0.05,
  PLACES = 12;
/** Where the blade is deepest in the body, or nearest to it. The arm that holds it is asked from the elbow up. */
function touches(body: Body, carried: readonly Carried[], blades: readonly Blade[], hand: Side): { deep: number; at: number; part: Human } | null {
  const pieces = piecesOf(body).filter(({ bone }) => bone !== `${hand}Hand` && bone !== `${hand}LowerArm`);
  if (pieces.length < 8) return null;
  const /** The places of a blade, along its back and its edge, seen from a part at rest. */
    places = (i: number) =>
      Array.from({ length: PLACES }, (_, n) => n / (PLACES - 1)).flatMap((along) => {
        const { guard, tip, edge } = blades[i],
          at = guard.clone().lerp(tip, along);
        // At its end it runs up to the back.
        return (along < 1 ? [-1, 1] : [-1]).map((side) => at.clone().addScaledVector(edge, side * SWORD.wide * body.k));
      }),
    all = blades.map((_, i) => places(i)),
    most = { deep: -Infinity, at: 0, part: pieces[0].bone };
  for (const piece of pieces) {
    const seen = carried.map((frame, i) => {
      const back = frame.get(piece.bone)!.clone().invert();
      return all[i].map((p) => p.clone().applyMatrix4(back));
    });
    for (let i = 0; i < seen.length; i++) {
      const next = seen[i + 1],
        steps = next ? Math.ceil(blades[i].tip.distanceTo(blades[i + 1].tip) / (STEP * body.k)) || 1 : 1;
      for (let s = 0; s < steps; s++)
        for (const [n, p] of seen[i].entries()) {
          const deep = deepIn(piece, s ? p.clone().lerp(next[n], s / steps) : p, body.k);
          if (deep > most.deep) Object.assign(most, { deep, at: i, part: piece.bone });
        }
    }
  }
  return most;
}
