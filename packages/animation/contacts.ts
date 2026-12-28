// What the hands of a recorded motion touch. A file does not say it. Where the character has a skin, the skin does; a bare
// skeleton only says how near a palm is to a bone. A hand that hangs beside the thigh touches nothing, and one that goes past
// something neither.
import * as T from "three";
import { carry, type Body, type Frame } from "./body";
import { runs } from "./curve";
import { FINGERS, JOINTS, SIDES, type Human, type Side } from "./human";
import type { Span } from "./keys";
import { nearest } from "./limb";
import { other } from "./text";
import type { Part } from "./text";
import { feels } from "./touch";

/** What both hands do: `rests`, on what each lies; `hilts`, when both hold one thing, as the hilt of a sword. */
export interface Contacts {
  rests: Record<Side, { span: Span; on: Part }[]>;
  hilts: Span[];
}
/** The bones a hand can lie on, as far as this skeleton has them. The first way is the one a bare skeleton is read by: half as
 *  thick as a person is there, metres on a leg of the texts. */
const PARTS: Record<Exclude<Part, "floor">, { thick: number; far: number; pieces: (side: Side) => (readonly [Human, Human])[] }> = {
  head: { thick: 0.1, far: 0.3, pieces: () => [["head", "neck"]] },
  trunk: { thick: 0.125, far: 0.26, pieces: () => [["hips", "chest"], ["chest", "neck"], ["leftUpperArm", "rightUpperArm"], ["leftUpperLeg", "rightUpperLeg"]] },
  leg: { thick: 0.075, far: 0.2, pieces: () => SIDES.flatMap((s) => [[`${s}UpperLeg`, `${s}LowerLeg`], [`${s}LowerLeg`, `${s}Foot`]] as const) },
  arm: { thick: 0.042, far: 0.15, pieces: (side) => [[`${other(side)}UpperArm`, `${other(side)}LowerArm`], [`${other(side)}LowerArm`, `${other(side)}Hand`]] },
  hand: { thick: 0.03, far: 0.17, pieces: () => [] },
};
/** So near, metres on such a leg, a skin lies on another. */
const LIES = 0.012;
/** So near a palm is to what a bare skeleton stands for, when it looks past it and when it looks straight at it: nobody knows
 *  how thick that person and the clothes are. */
const NEAR = [0.03, 0.115];
/** Frames from one look to the next, and the least a hand stays. */
const LOOKS = 6,
  LEAST = 12;
/** A hand that moves faster over a part than so many metres a second goes past it. */
const PAST = 0.35;
/** Frames for which it may do so between two places where it stays. */
const GLIDES = 24;

/** The middle of a palm, seen from the wrist, on a leg of the texts. */
export const palmOf = ({ turn }: Frame, side: Side) => new T.Vector3(side === "left" ? 0.055 : -0.055, 0, 0).applyQuaternion(turn.get(`${side}Hand`)!);
/** How far the fingers of a hand are closed, as the texts count it: 0 flat, 1 a fist. */
export function curlOf({ turn }: Frame, side: Side): number | null {
  const hand = turn.get(`${side}Hand`)!,
    ends = FINGERS.flatMap((finger) => {
      const joint = [...JOINTS].reverse().find((j) => turn.has(`${side}${finger}${j}`));
      if (!joint) return [];
      // Fingers close about one axis. Seen as a turn, more than half a round of it is one the other way.
      const bends = JOINTS.slice(0, JOINTS.indexOf(joint) + 1).reduce(
        ({ sum, up }, j) => {
          const now = turn.get(`${side}${finger}${j}`)!,
            q = up.clone().invert().multiply(now);
          return { sum: sum + (side === "left" ? -1 : 1) * 2 * Math.atan2(q.z, q.w) * T.MathUtils.RAD2DEG, up: now };
        },
        { sum: 0, up: hand },
      );
      return [bends.sum / { Proximal: 78, Intermediate: 176, Distal: 238 }[joint]];
    });
  return ends.length ? Math.max(0, Math.min(1, ends.reduce((a, b) => a + b) / ends.length)) : null;
}

/** The nearest place on the bones of a part, how far the palm is from it, and the bone that carries it. */
export function nearOf(frame: Frame, side: Side, part: Part, k: number): { far: number; on: T.Vector3; bone: Human | null } {
  const { at, turn } = frame,
    palmAt = (s: Side) => palmOf(frame, s).multiplyScalar(k).add(at.get(`${s}Hand`)!),
    palm = palmAt(side);
  if (part === "floor") return { far: palm.y, on: palm.clone().setY(0), bone: null };
  if (part === "hand") return { far: palm.distanceTo(palmAt(other(side))), on: palmAt(other(side)), bone: `${other(side)}Hand` };
  let best = { far: Infinity, on: palm, bone: "hips" as Human };
  for (const [a, b] of PARTS[part].pieces(side)) {
    // A head goes up from its joint. Not every skeleton has a chest or a neck.
    const from = at.get(a) ?? at.get("spine")!,
      to = part === "head" ? new T.Vector3(0, 0.17 * k, 0.02 * k).applyQuaternion(turn.get("head")!).add(from) : (at.get(b) ?? at.get(b === "neck" ? "head" : "spine")!),
      [, on] = nearest({ from: palm, to: palm.clone().addScalar(1e-6) }, { from, to }),
      far = on.distanceTo(palm);
    if (far < best.far) best = { far, on, bone: turn.has(a) ? a : "spine" };
  }
  return best;
}
/** `frames` stand on a floor at 0, in the metres of the body. */
export function contactsOf(body: Body, frames: readonly Frame[]): Contacts {
  const { k } = body,
    n = frames.length - 1,
    skin = body.hands.left.length > 0 && body.hands.right.length > 0,
    carried = new Map<number, ReturnType<typeof carry>>(),
    carriedAt = (i: number) => carried.get(i) ?? (carried.set(i, carry(body, frames[i])), carried.get(i)!),
    palms = frames.map((frame) => ({ left: palmOf(frame, "left").multiplyScalar(k).add(frame.at.get("leftHand")!), right: palmOf(frame, "right").multiplyScalar(k).add(frame.at.get("rightHand")!) }));

  const near = (i: number, side: Side, part: Part) => nearOf(frames[i], side, part, k);
  /** Does the palm look at that place? 1 straight, less than nothing away from it. */
  const looks = (i: number, side: Side, on: T.Vector3) => new T.Vector3(0, -1, 0).applyQuaternion(frames[i].turn.get(`${side}Hand`)!).dot(on.clone().sub(palms[i][side]).normalize());
  /** How far the hand is from the part, or null when it is nowhere near or does not look at it. */
  const lies = (i: number, side: Side, part: Part, most = LIES): number | null => {
    const { far, on } = near(i, side, part),
      { thick, far: wide } = part === "floor" ? { thick: 0.02, far: 0.12 } : PARTS[part];
    if (far > wide * k || (part !== "hand" && hangs(frames[i], side) && beside(frames[i], on, palms[i][side]))) return null;
    if (skin) {
      const felt = feels(body, carriedAt(i), side, part);
      return felt && felt.over < most * k ? felt.over : null;
    }
    // The joint of a hip belongs to both. A hand that is nearer to the thigh below it does not lie on the trunk.
    if (part === "trunk" && near(i, side, "leg").far < far - 0.005 * k) return null;
    const straight = (looks(i, side, on) - 0.3) / 0.7;
    return straight > 0 && far < (thick + T.MathUtils.lerp(...(NEAR as [number, number]), straight ** 2)) * k ? Math.max(0, far - thick * k) : null;
  };
  /** Metres a second of the palm against the bone that is nearest to it. */
  const slides = (i: number, side: Side, part: Part) => {
    const [a, b] = [Math.max(0, i - 2), Math.min(n, i + 2)],
      { bone } = near(i, side, part),
      seen = (j: number) => (bone ? palms[j][side].clone().sub(frames[j].at.get(bone) ?? frames[j].at.get("hips")!).applyQuaternion((frames[j].turn.get(bone) ?? frames[j].turn.get("hips")!).clone().invert()) : palms[j][side].clone());
    return seen(b).distanceTo(seen(a)) / ((b - a) / 60);
  };

  const hilts = hiltsOf(frames, palms, k),
    rests = Object.fromEntries(
      SIDES.map((side) => {
        const moments = Array.from({ length: Math.floor(n / LOOKS) + 1 }, (_, s) => s * LOOKS);
        if (moments.at(-1) !== n) moments.push(n);
        const says = (i: number, part: Part) => (part === "hand" && inside(hilts, i)) || slides(i, side, part) > PAST * k ? null : lies(i, side, part),
          found = moments.map((i) => {
            const all = (["hand", "arm", "head", "trunk", "leg", "floor"] as const).flatMap((part) => {
              const far = says(i, part);
              // Hands side by side in a lap touch each other too, but they lie where the palms look.
              return far === null ? [] : [{ part: part as Part, far: far / k - 0.03 * looks(i, side, near(i, side, part).on) }];
            });
            return all.length ? all.reduce((a, b) => (b.far < a.far ? b : a)).part : null;
          }),
          out: { span: Span; on: Part }[] = [];
        for (const part of new Set(found)) {
          if (!part) continue;
          const spans = runs(found, (is) => is === part).map(([a, b]): [number, number] => {
            // Between two looks the hand came or went.
            let [from, to] = [moments[a], moments[b]];
            while (from > (moments[a - 1] ?? 0) && says(from - 1, part) !== null) from--;
            while (to < (moments[b + 1] ?? n) && says(to + 1, part) !== null) to++;
            return [from, to];
          });
          // One that glides fast from place to place on it stays there all the same.
          const joined = spans.reduce<[number, number][]>((all, [from, to]) => {
            const last = all.at(-1);
            if (last && from - last[1] <= GLIDES && [0.25, 0.5, 0.75].every((share) => lies(Math.round(last[1] + share * (from - last[1])), side, part, 2 * LIES) !== null)) last[1] = to;
            else all.push([from, to]);
            return all;
          }, []);
          for (const span of joined) out.push({ span, on: part });
        }
        return [side, apart(out, Math.min(LEAST, n), skin)];
      }),
    ) as Contacts["rests"];
  // Of two hands that lie on each other one is laid on the other.
  rests.left = rests.left.filter(({ span, on }) => on !== "hand" || !rests.right.some((r) => r.on === "hand" && r.span[0] <= span[1] && r.span[1] >= span[0]));
  return { rests, hilts };
}
/** One place at a time for a hand: where two meet, as at the top of a thigh, the longer stay keeps its frames. The shorter one has
 *  the others, if it was `felt` on a skin and not only guessed from bones. */
function apart(rests: Contacts["rests"][Side], least: number, felt: boolean): Contacts["rests"][Side] {
  const kept: typeof rests = [];
  for (const { span, on } of rests.sort((a, b) => long(b.span) - long(a.span))) {
    let [from, to] = span;
    for (const { span: other } of kept) {
      if (other[0] > to || other[1] < from) continue;
      if (!felt) to = from - 1;
      else if (other[0] > from) to = other[0] - 1;
      else from = other[1] + 1;
    }
    if (to - from >= least) kept.push({ span: [from, to], on });
  }
  return kept.sort((a, b) => a.span[0] - b.span[0]);
}
const long = ([from, to]: Span) => to - from;
const inside = (spans: readonly Span[], i: number) => spans.some(([a, b]) => i >= a && i <= b);

/** An arm that hangs from its shoulder: it points down as the trunk does and is almost straight. */
export function hangs({ at, turn }: Frame, side: Side) {
  const [shoulder, elbow, hand] = (["UpperArm", "LowerArm", "Hand"] as const).map((limb) => at.get(`${side}${limb}`)!),
    up = elbow.clone().sub(shoulder).normalize(),
    low = hand.clone().sub(elbow).normalize(),
    down = new T.Vector3(0, -1, 0).applyQuaternion(turn.get("hips")!);
  return up.dot(down) > 0.82 && low.dot(down) > 0.7 && up.dot(low) > 0.72;
}

/** Is the palm beside that place, not before it? In a bow the hands lie on the thighs, though the arms hang. */
const beside = ({ turn }: Frame, on: T.Vector3, palm: T.Vector3) => Math.abs(palm.clone().sub(on).applyQuaternion(turn.get("hips")!.clone().invert()).normalize().x) > 0.6;
/** Two fists that stay as they are to each other hold one thing. */
function hiltsOf(frames: readonly Frame[], palms: readonly Record<Side, T.Vector3>[], k: number): Span[] {
  const closed = frames.map((frame) => SIDES.every((side) => (curlOf(frame, side) ?? 0) > 0.42)),
    seen = frames.map((frame, i) => {
      const back = frame.turn.get("rightHand")!.clone().invert();
      return { way: palms[i].left.clone().sub(palms[i].right).applyQuaternion(back), turn: back.multiply(frame.turn.get("leftHand")!) };
    }),
    still = frames.map((_, i) => {
      const a = seen[Math.max(0, i - 3)],
        b = seen[Math.min(frames.length - 1, i + 3)];
      return closed[i] && seen[i].way.length() < 0.36 * k && a.way.distanceTo(b.way) < 0.02 * k && a.turn.angleTo(b.turn) < 0.2;
    });
  return runs(still, (is) => is).filter(([a, b]) => b - a >= LEAST);
}
