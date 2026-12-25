// What the motion check measures (docs/planning/studio-next.md, MC1): two faults of the arms, read off the skeleton frame
// by frame, and which places are one fault seen in several clips. faultcheck.ts poses the clips and shows the table.
//   wrist    the hand lies back along its forearm: over 130° from it for 3 frames or more
//   inside   the hand or the forearm is in the torso: more than 1 cm under the skin for 2 frames or more
// Eight rules were tried on HIYUKI's 124 clips and judged by pictures (2026-12-25). Every place of these two that was
// looked at was a fault; fast twists, an elbow past straight and the rest gave hundreds where nothing was wrong. A new rule
// comes in the same way, with its pictures.
import * as T from "three";
import type { Arms } from "./subject";

export type What = "wrist" | "inside";
/** One place: an arm wrong from one frame of a clip to another. */
export interface Fault {
  clip: string;
  what: What;
  /** 0 the left arm, 1 the right. */
  side: 0 | 1;
  from: number;
  to: number;
  /** The frame where it is worst, and how much there: degrees (wrist) or cm (inside). */
  worst: number;
  much: number;
  /** Other clips with the same frames, a chain or a piece cut from this one. */
  also: string[];
}
/** `most`: as bad as it gets, so that places of both rules stand in one order. */
const RULES: Record<What, { over: number; least: number; most: number }> = {
  wrist: { over: 130, least: 3, most: 180 },
  inside: { over: 1, least: 2, most: 5 },
};
/** So many frames without the fault do not end a place. */
const GAP = 6;

/** What is kept of a frame: for each arm the fold of the wrist, how deep it is in the torso, the bend of the elbow. */
export const WIDE = 6;
const AT: Record<What, number> = { wrist: 0, inside: 2 },
  BEND = 4;
export interface Read {
  clip: string;
  fps: number;
  data: Float32Array;
}
const framesOf = (r: Read) => r.data.length / WIDE;

// ---- One frame ------------------------------------------------------------------------------------------------------
const DEGREES = 180 / Math.PI;
/** Under so many points a skin says nothing of how wide the body is there. */
const FEW = 20;
/** The points of a skin at rest that each of `bones` moves most. */
function ledBy(m: T.SkinnedMesh, bones: readonly T.Object3D[]) {
  const { position, skinIndex, skinWeight } = m.geometry.attributes,
    out = new Map<T.Object3D, T.Vector3[]>(bones.map((b) => [b, []]));
  for (let i = 0; i < position.count; i++) {
    let j = 0;
    for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, j)) j = k;
    out.get(m.skeleton.bones[skinIndex.getComponent(i, j)])?.push(new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(m.bindMatrix));
  }
  return out;
}

/** Reads both arms as the skeleton stands: WIDE numbers into `out` from `at`. */
export function armReader({ torso, sides, skins }: Arms) {
  const hands = sides.flatMap((s) => (s.finger ? [s.hand, s.finger] : [s.hand]));
  // The skin the hands are part of is the body; a coat over it would make the torso wider than it is.
  const led = skins
    .map((m) => ({ m, by: ledBy(m, [...torso, ...hands]) }))
    .sort((a, b) => hands.reduce((n, h) => n + b.by.get(h)!.length - a.by.get(h)!.length, 0));
  const { skeleton } = led[0].m,
    /** A bone's place at rest. */
    rest = (b: T.Object3D) => skeleton.boneInverses[skeleton.bones.indexOf(b as T.Bone)].clone().invert(),
    restAt = (b: T.Object3D) => new T.Vector3().setFromMatrixPosition(rest(b));

  // The torso at rest: from each of its bones up to the next an ellipse as wide and as deep as the skin that bone moves.
  // Which axis is up and which goes from arm to arm is read off the bones, since files differ in it.
  const axis = (v: T.Vector3) => [0, 1, 2].reduce((most, i) => (Math.abs(v.getComponent(i)) > Math.abs(v.getComponent(most)) ? i : most), 0),
    spine = restAt(torso.at(-1)!).sub(restAt(torso[0])),
    up = axis(spine),
    across = axis(restAt(sides[0].upper).sub(restAt(sides[1].upper)).setComponent(up, 0)),
    deep = 3 - up - across,
    edge = Math.abs(spine.getComponent(up)) * 0.04;
  const part = (list: number[], share: number) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * share)];
  const slabs = torso.slice(0, -1).flatMap((bone, i) => {
    const own = restAt(bone),
      [from, to] = [own.getComponent(up), restAt(torso[i + 1]).getComponent(up)].sort((a, b) => a - b),
      skin = led.filter((l) => l.m.skeleton === skeleton).map((l) => l.by.get(bone)!.filter((p) => p.getComponent(up) > from - edge && p.getComponent(up) < to + edge)).find((p) => p.length > FEW);
    if (!skin) return [];
    const x = own.getComponent(across),
      back = part(skin.map((p) => p.getComponent(deep)), 0.05),
      front = part(skin.map((p) => p.getComponent(deep)), 0.95);
    return [{ bone, rest: rest(bone), now: new T.Matrix4(), from, to, x, wide: part(skin.map((p) => Math.abs(p.getComponent(across) - x)), 0.9), z: (back + front) / 2, thick: (front - back) / 2 }];
  });
  const q = new T.Vector3();
  /** How deep a point is in the torso, cm; 0 outside. */
  function depth(p: T.Vector3) {
    let most = 0;
    for (const s of slabs) {
      q.copy(p).applyMatrix4(s.now);
      const y = q.getComponent(up);
      if (y < s.from || y > s.to) continue;
      const r = Math.hypot((q.getComponent(across) - s.x) / s.wide, (q.getComponent(deep) - s.z) / s.thick);
      // Measured in the space of the skin at rest: `size` is a metre of the stage there.
      const size = s.now.getMaxScaleOnAxis();
      if (r < 1) most = Math.max(most, ((1 - r) * Math.min(s.wide, s.thick)) / size);
    }
    return most * 100;
  }
  const arms = sides.map((a) => ({
    ...a,
    // Where the forearm points at rest, carried by the hand: a straight wrist keeps the two together.
    along: restAt(a.hand).sub(restAt(a.lower)).transformDirection(rest(a.hand).invert()),
  }));
  const shoulder = new T.Vector3(),
    elbow = new T.Vector3(),
    wrist = new T.Vector3(),
    palm = new T.Vector3(),
    fore = new T.Vector3();
  return (out: Float32Array, at: number) => {
    torso[0].updateWorldMatrix(true, true);
    for (const s of slabs) s.now.copy(s.bone.matrixWorld).invert().premultiply(s.rest);
    arms.forEach((a, side) => {
      shoulder.setFromMatrixPosition(a.upper.matrixWorld);
      elbow.setFromMatrixPosition(a.lower.matrixWorld);
      wrist.setFromMatrixPosition(a.hand.matrixWorld);
      fore.subVectors(wrist, elbow);
      out[at + AT.wrist + side] = fore.angleTo(q.copy(a.along).transformDirection(a.hand.matrixWorld)) * DEGREES;
      out[at + BEND + side] = fore.angleTo(q.subVectors(elbow, shoulder)) * DEGREES;
      // The hand is felt at the wrist and in the palm, the forearm half way along it.
      palm.copy(wrist);
      if (a.finger) palm.lerp(q.setFromMatrixPosition(a.finger.matrixWorld), 0.6);
      out[at + AT.inside + side] = Math.max(depth(palm), depth(wrist), depth(elbow.lerp(wrist, 0.5)));
    });
  };
}

// ---- The places -----------------------------------------------------------------------------------------------------
interface Place extends Fault {
  /** The clip's place in the list. */
  of: number;
}
const runs = (r: Read, of: number): Place[] =>
  (["wrist", "inside"] as const).flatMap((what) =>
    ([0, 1] as const).flatMap((side) => {
      const { over, least } = RULES[what],
        found: (Place & { frames: number })[] = [];
      for (let f = 0; f < framesOf(r); f++) {
        const much = r.data[f * WIDE + AT[what] + side],
          last = found.at(-1);
        if (much <= over) continue;
        if (last && f - last.to <= GAP) {
          last.to = f;
          last.frames++;
          if (much > last.much) (last.much = much), (last.worst = f);
        } else found.push({ of, clip: r.clip, what, side, from: f, to: f, worst: f, much, also: [], frames: 1 });
      }
      return found.filter((p) => p.frames >= least).map(({ frames, ...p }) => p);
    }),
  );

/** Frames are alike when no number of theirs differs by more. */
const SAME = 0.2;
/** Both arms stand alike in the two frames. */
function alike(a: Read, f: number, b: Read, g: number) {
  for (let i = 0; i < WIDE; i++) if (Math.abs(a.data[f * WIDE + i] - b.data[g * WIDE + i]) > SAME) return false;
  return true;
}
/** A frame's drawer in the index of faultList(): the whole degrees of both wrists and both elbows. With `by` SAME, every
 *  drawer a frame alike can lie in. */
function drawers(r: Read, f: number, by: number) {
  let keys = [0];
  for (const i of [AT.wrist, AT.wrist + 1, BEND, BEND + 1]) {
    const x = r.data[f * WIDE + i],
      lo = Math.floor(x - by),
      hi = Math.floor(x + by);
    keys = (lo === hi ? [lo] : [lo, hi]).flatMap((at) => keys.map((k) => k * 256 + at + 1));
  }
  return keys;
}

/** The faults of the clips given to add(), one clip after another. A place whose frames stand in another clip too is told
 *  once, in the clip it comes from: the frames say so, not the names. A piece cut from a clip lies in it whole, so the longer
 *  one is where it comes from. A chain has only a part of the moves it is made of, so a clip that shares frames with a
 *  shorter one and does not hold it whole is never the source. */
export function faultList() {
  const reads: Read[] = [],
    all: Place[] = [],
    chains = new Set<number>(),
    /** Two places with the same frames. */
    pairs: [Place, Place][] = [],
    // The frames of the places so far: by drawer, then by place. Each frame is held only against those near it: with each
    // against each, a character whose wrists are folded all the time would take half a minute, and that is when the check
    // is needed most.
    near = new Map<number, Map<number, number[]>>();

  /** Which of the places so far have the frames of this one, enough of them in a row to make a place, and how many frames
   *  later they stand in that one's clip. */
  function shared(p: Place) {
    const a = reads[p.of],
      { least } = RULES[p.what],
      // By the other place: the first frame here that stands there too, and its first there.
      met = new Map<number, { f: number; g: number }>();
    for (let f = p.from; f <= p.to - least + 1; f++)
      for (const key of drawers(a, f, SAME))
        for (const [j, frames] of near.get(key) ?? []) {
          const q = all[j],
            b = reads[q.of],
            was = met.get(j);
          if ((was && was.f < f) || p.of === q.of || p.what !== q.what || p.side !== q.side || a.fps !== b.fps) continue;
          const g = frames.find((g) => {
            let n = 0;
            while (n < least && g + n <= q.to && alike(a, f + n, b, g + n)) n++;
            return n === least;
          });
          if (g !== undefined && !(was && was.g <= g)) met.set(j, { f, g });
        }
    return [...met].sort(([j], [k]) => j - k).map(([j, { f, g }]) => ({ q: all[j], by: g - f }));
  }
  /** Whether the first of two clips with the same frames is where they come from. */
  const before = (a: number, b: number) => {
    if (chains.has(a) !== chains.has(b)) return chains.has(b);
    const longer = framesOf(reads[a]) - framesOf(reads[b]);
    return longer ? longer > 0 !== chains.has(a) : a < b;
  };

  return {
    add(read: Read) {
      reads.push(read);
      for (const p of runs(read, reads.length - 1)) {
        for (const { q, by } of shared(p)) {
          pairs.push([p, q]);
          const [short, long, late] = framesOf(read) < framesOf(reads[q.of]) ? [p.of, q.of, by] : [q.of, p.of, -by],
            a = reads[short],
            b = reads[long];
          // Its last frame is held a moment before the clip's end, so it is never quite the other's.
          for (let f = 0; f < framesOf(a) - 1; f++)
            if (f + late < 0 || f + late >= framesOf(b) || !alike(a, f, b, f + late)) {
              chains.add(long);
              break;
            }
        }
        all.push(p);
        for (let f = p.from; f <= p.to; f++) {
          const [key] = drawers(read, f, 0),
            places = near.get(key) ?? new Map<number, number[]>(),
            frames = places.get(all.length - 1);
          if (frames) frames.push(f);
          else near.set(key, places.set(all.length - 1, [f]));
        }
      }
    },
    /** How many clips were added. */
    get clips() {
      return reads.length;
    },
    /** The worst first. */
    places(): Fault[] {
      const copies = new Set<Place>();
      for (const [p, q] of pairs) {
        const [from, copy] = before(p.of, q.of) ? [p, q] : [q, p];
        copies.add(copy);
        if (!from.also.includes(copy.clip)) from.also.push(copy.clip);
      }
      const bad = ({ what, much }: Fault) => (much - RULES[what].over) / (RULES[what].most - RULES[what].over);
      return all
        .filter((p) => !copies.has(p))
        .sort((a, b) => bad(b) - bad(a))
        .map(({ of, ...f }) => ({ ...f, much: Math.round(f.much * 10) / 10 }));
    },
  };
}

// ---- Seeing it ------------------------------------------------------------------------------------------------------
/** From where an arm is seen best as it stands: square to the forearm and to the hand, from the side of the body the hand
 *  is on, and sooner from the front, since long hair hides much from behind. `round` and `up` (radians), and how far away
 *  for the arm to fill the picture. */
export function armView({ torso, sides }: Arms, side: 0 | 1) {
  const { upper, lower, hand, finger } = sides[side];
  const at = (b: T.Object3D) => new T.Vector3().setFromMatrixPosition(b.matrixWorld);
  torso[0].updateWorldMatrix(true, true);
  const elbow = at(lower),
    wrist = at(hand),
    palm = finger ? at(finger) : wrist,
    fore = wrist.clone().sub(elbow),
    fold = palm.clone().sub(wrist),
    long = at(upper).distanceTo(elbow) + fore.length() + fold.length(),
    out = palm.clone().sub(at(torso.at(-2)!)).setY(0).normalize(),
    front = at(sides[0].upper).sub(at(sides[1].upper)).cross(torso[0].up).setY(0).normalize(),
    up = 0.15;
  fore.normalize();
  fold.normalize();
  let round = 0,
    best = -Infinity;
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12,
      from = new T.Vector3(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)),
      good = from.dot(out) + from.dot(front) / 2 - Math.abs(from.dot(fore)) - Math.abs(from.dot(fold)) / 2;
    if (good > best) (best = good), (round = a);
  }
  return { point: elbow.lerp(wrist, 0.5), round, up, far: long * 1.7 };
}
