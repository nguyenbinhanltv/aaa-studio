// The places the motion check found (docs/planning/studio-next.md, MC1), and which of them are one fault seen in several
// clips. What is measured and why is in packages/animation/arms.ts; faultcheck.ts poses the clips and shows the table.
import * as T from "three";
import { AT, armFaults, BEND, RULES, WIDE, type Arms, type Place } from "../../packages/animation/arms";

/** A place in a clip. */
export interface Fault extends Place {
  clip: string;
  /** Other clips with the same frames, a chain or a piece cut from this one. */
  also: string[];
}
export interface Read {
  clip: string;
  fps: number;
  /** What armReader gives of each frame. */
  data: Float32Array;
}
const framesOf = (r: Read) => r.data.length / WIDE;
interface Found extends Fault {
  /** The clip's place in the list. */
  of: number;
}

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
    all: Found[] = [],
    chains = new Set<number>(),
    /** Two places with the same frames. */
    pairs: [Found, Found][] = [],
    // The frames of the places so far: by drawer, then by place. Each frame is held only against those near it: with each
    // against each, a character whose wrists are folded all the time would take half a minute, and that is when the check
    // is needed most.
    near = new Map<number, Map<number, number[]>>();

  /** Which of the places so far have the frames of this one, enough of them in a row to make a place, and how many frames
   *  later they stand in that one's clip. */
  function shared(p: Found) {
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
      for (const place of armFaults(read.data)) {
        const p: Found = { ...place, of: reads.length - 1, clip: read.clip, also: [] };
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
      const copies = new Set<Found>();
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
