// How a motion of the library is written: words and numbers, solved on the body it plays on (docs/planning/motion-library.md,
// "Two kinds of motion"). Metres are those of a leg of 0.767 m from hip to ankle and grow with the leg; angles are degrees.
// +x is the character's left, +y up, +z its front. A turn is [pitch, yaw, roll]: + pitch bows forward, + yaw turns to the
// left, + roll leans to the right (the left side goes up).
import type { Side } from "./human.ts";

/** Frames a second of every written motion. */
export const FPS = 60;
export type V3 = readonly [x: number, y: number, z: number];
/** A way over the floor. */
export type Way = readonly [left: number, ahead: number];

/** How a hand is held against its forearm, so that no phase of a loop can fold or wring it: `roll` about the forearm (+ turns
 *  the palm back), `bend` of the wrist: [up, to the front]. */
export interface Wrist {
  roll: number;
  bend: readonly [up: number, front: number];
}
/** One finger points, two make a V, the thumb is up, all five stand apart, or the hand is closed round a hilt. */
export type HandShape = "point" | "two" | "thumb" | "spread" | "grip";
/** What a hand can lie on: either leg, the other arm, the other hand. */
export type Part = "head" | "trunk" | "leg" | "arm" | "hand" | "floor";
export interface Arm {
  /** Where the wrist is, from `from`: a joint, whose own turn counts for the trunk and the head, or the floor under the body.
   *  From the `shoulder` a hand hangs or swings free. Its place is then in lengths of the arm, seen as the chest is turned, so
   *  that every body bends its elbow alike, and it goes further out where the clothes are wide. */
  at: V3;
  from?: "floor" | "hips" | "chest" | "shoulder" | "head" | "leftKnee" | "rightKnee" | "otherHand";
  /** The palm lies on this part of the body. `at` then says about where: the hand goes on the way its palm looks until it
   *  touches, leans on the skin it finds, and stays there while the part moves. */
  rest?: Part;
  /** Which way the elbow points. */
  elbow?: V3;
  /** Which way the fingers point and which way the palm looks, or in their place how the wrist is held. */
  fingers?: V3;
  palm?: V3;
  wrist?: Wrist;
  /** How far the fingers are closed: 0 flat, 1 a fist. */
  curl?: number;
  /** In place of that, for a hand that says something. */
  shape?: HandShape;
  /** The shoulder, degrees over what the arm asks of it. */
  lift?: readonly [up: number, front: number];
  /** The hand belongs behind the back here. `near`: `at` is from the hips and says how far its wrist is behind whatever the body
   *  wears there, so that on a wide coat the hand is not in the cloth and on a narrow back not in the air. */
  behind?: true | "near";
}
export interface Leg {
  /** Where the toe joint stands on the floor, or where the ankle is, with its height over the floor. */
  toe?: readonly [x: number, z: number];
  ankle?: V3;
  /** The foot does not stand but lies on the floor, on the side that its turn brings down: the height of the ankle follows.
   *  In a pose against a wall it is set against that, and the ankle comes forward for it. */
  lies?: true;
  /** Which way the foot points, + to the left, how far its heel is up, and how far it tips over its outer edge. */
  yaw?: number;
  pitch?: number;
  tip?: number;
  /** The pitch of the toes; without it they do what the shoe does on the floor. */
  toes?: number;
  /** Which way the knee points. */
  knee?: V3;
}
export interface Pose {
  /** How far the hips are from where they stand at rest. */
  hips: V3;
  pelvis?: V3;
  chest?: V3;
  head?: V3;
  L: Arm;
  R: Arm;
  l: Leg;
  r: Leg;
  /** It sits. The seat stands wherever this body needs it (seat.ts). */
  sits?: true;
  /** It kneels, sits or lies on the floor (floor.ts): the hips go down until the skin of trunk or legs meets it, whatever `hips` says of
   *  their height. */
  down?: true;
  /** Its back leans on a wall, which stands where this body needs it. */
  wall?: true;
}

/** A way of going: one cycle of two steps by some twenty numbers. */
export interface Gait {
  /** Frames of a cycle, 60 a second, an even number. The same on every body, so that an effect on frame 20 meets the same moment; a longer leg
   *  makes longer steps. */
  frames: number;
  /** Metres a second. */
  speed: number;
  /** The part of the cycle a foot stands on the floor: half of it or more, and less in a run. */
  stance: number;
  /** How far before the hips a foot lands, and how far beside the middle it stands. */
  front: number;
  wide: number;
  /** The pitch of the foot as it lands (- toes up, + on the toes, with the heel let down after them) and as it leaves the floor. */
  strike: number;
  off: number;
  /** How high the shoe is carried over the floor at most. */
  lift: number;
  /** The hips: up and down, how much lower than at rest, when they are lowest, to the side. */
  bob: number;
  low: number;
  mid: number;
  sway: number;
  /** How far the hips wait behind a foot that comes down, and go on over it once it stands. Sideways: how far they run ahead of
   *  an even way as the other leg pushes, and fall back behind it as the feet close. */
  surge?: number;
  /** The turns of the hips, degrees: about the upright, to the side, and the lean forward. */
  yaw: number;
  list: number;
  lean: number;
  /** The chest: its lean and its turn against the hips. */
  chest: number;
  twist: number;
  /** How far the arms swing: 1 is a walk's. */
  swing: number;
  /** Both feet leave the floor; the arms are bent. */
  run?: true;
  /** The head's pitch, + down. */
  nod?: number;
  /** Backwards, and not to a side then. */
  back?: true;
  /** The arms hang before a bowed trunk. */
  hang?: true;
  /** Sideways: the foot on that side steps out and the other one closes up, and neither crosses. `front` is then how far before
   *  the hips the feet are, and `wide` half of what is left between them when they are nearest. */
  aside?: Side;
  /** How far the elbows are bent: 0 the arms hang, 1 the hands are held before the waist, and higher with more. */
  bent?: number;
  /** How far the hands trail behind the swing of a loose wrist, degrees. */
  loose?: number;
  /** How the hands are held, over the way they hang by themselves. */
  hands?: Wrist;
}

/** A pose held as a loop that breathes. `sway`: how much the weight goes over from one leg to the other, 1 as in standing. */
export interface Held {
  pose: Pose;
  sway?: number;
  /** The hand that holds a sword (weapon.ts). */
  sword?: Side;
}
/** A motion by its key poses, `t` seconds from its beginning. Between two of them everything goes over evenly. A foot with a
 *  `toe` stands there from the first pose that says so to the last one, and rolls as its pitch changes; one with an `ankle` is
 *  in the air. While neither foot stands the body flies: how high the hips are follows from where they leave and land. With
 *  `loop` the last pose is the first one again: all goes on over the seam, and the body breathes on top of it. The first key is
 *  at 0, and each of the others at least a frame after the one before it. */
export interface Key {
  t: number;
  pose: Pose;
  /** Here a blow lands. */
  hit?: true;
}
export interface Keyed {
  keys: readonly Key[];
  loop?: true;
  /** It ends somewhere else than it began, as after a hop: so far to its left and ahead, and the last pose stands there. **In
   *  place** takes that way out again. */
  goes?: Way;
  /** The hand that holds a sword (weapon.ts). */
  sword?: Side;
}
/** Steps between a stand and something else, as a formula (paces.ts): out of the stand into a way of going, so that its loop goes
 *  on from its first frame; out of that loop, where it begins again, into the stand; or round on the spot by so many degrees, + to
 *  the left and 200 at most, into the same stand turned so. The stand has both feet flat on the floor, with `toe` and `yaw`, and both
 *  arms hang from the shoulder with `elbow`, `wrist` and `curl`; the gait is a walk straight on. */
export type Paces = { stand: Held } & ({ start: Gait } | { stop: Gait } | { turn: number });
export type Text = Held | { gait: Gait } | Keyed | Paces;

/** Who made it and under which licence, by the names the record of a saved model has (apps/api/rights.ts): `source` is the
 *  page. `seen` names the picture or film a text was written after, and keeps it out of the library. */
export interface Source {
  author: string;
  source: string;
  licence: string;
  seen?: string;
}
/** What a character uses a motion for. */
export type Use = "stand" | "walk" | "run" | "jump";
/** One motion on the library's shelf. The id is for ever: effects, sounds and notes hang on it. */
export interface Entry {
  id: string;
  name: { en: string; vi: string };
  order: number;
  is: Text;
  from: Source;
  /** The entry this one is a better version of. */
  follows?: string;
  /** What every character uses it for until the user chooses another. */
  as?: Use;
}

/** Nothing but its feet carries the body. */
export const onItsFeet = ({ sits, down, wall }: Pose) => !sits && !down && !wall;
export const other = (side: Side): Side => (side === "left" ? "right" : "left");
