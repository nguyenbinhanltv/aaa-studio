// The way of an arm from one key pose to the next (keys.ts). It goes round its shoulder, not straight through the body, and a
// hand that lies on something goes with it.
import * as T from "three";
import type { breathOver } from "./breath";
import { ease, roundClosed, runs, smoothly, softly } from "./curve";
import { alike, CLOSED, type Closed } from "./fingers";
import { SIDES, type Side } from "./human";
import { wristIn } from "./limb";
import { armsOn, hanging, hangsFrom, needs, reachOut, type Standing } from "./solve";
import { held, layOn } from "./touch";
import type { Arm, Key } from "./text";

/** An arm in numbers that can go from any place to any other without a jump: how far the hand is from the shoulder, in lengths of
 *  the arm; which way, as a turn from the way to the front and outside, whose other end lies inside the back, where no hand
 *  goes; how far the elbow goes round; the wrist; and how much room it leaves the clothes. */
const NUMBERS = ["far", "out", "up", "elbow", "roll", "bendUp", "bendFront", "room", "liftUp", "liftFront", ...CLOSED] as const;
type Numbers = Record<(typeof NUMBERS)[number], number>;
/** What does not take up the speed of a hand that glides. */
const STEADY: ReadonlySet<keyof Numbers> = new Set(["elbow", "room", "liftUp", "liftFront", ...CLOSED]);
/** Frames from one look at what a hand glides over to the next, and over which the arms make room for the clothes. */
const GLIDE = 5,
  WIDE = 8;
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
const chestOf = (on: Standing) => on.turn.get(on.chest)!;
/** From the shoulder, in lengths of the arm and in the axes of the chest. */
const fromShoulder = (on: Standing, side: Side, ends: T.Vector3) =>
  ends.clone().sub(hangsFrom(on, side)).applyQuaternion(chestOf(on).clone().invert()).divideScalar(on.length(`${side}LowerArm`) + on.length(`${side}Hand`));
/** Reads an arm: where its hand is from the shoulder, where its elbow points, and what reachOut() says of its wrist. */
function read(on: Standing, side: Side, hand: T.Vector3, { out, wrist, closed = alike(0), lift: [liftUp, liftFront] = [0, 0] }: Omit<ReturnType<typeof reachOut>, "swing"> & { closed?: Closed; lift?: Arm["lift"] }, room = 0): Numbers {
  const { front, a, b } = AXES[side],
    turn = new T.Quaternion().setFromUnitVectors(front, hand.clone().normalize()),
    axis = new T.Vector3(turn.x, turn.y, turn.z).normalize().multiplyScalar(2 * Math.acos(Math.min(1, turn.w))),
    open = out.clone().applyQuaternion(chestOf(on).clone().invert());
  return {
    far: hand.length(), out: axis.dot(a), up: axis.dot(b), elbow: Math.atan2(open.dot(b.clone().applyQuaternion(turn)), open.dot(a.clone().applyQuaternion(turn))),
    roll: wrist.roll, bendUp: wrist.bend[0], bendFront: wrist.bend[1], room, liftUp, liftFront, ...closed,
  };
}
/** Where the elbow points. */
function pole(on: Standing, side: Side, { out, up, elbow }: Pick<Numbers, "out" | "up" | "elbow">) {
  const { a, b } = AXES[side];
  return a.clone().multiplyScalar(Math.cos(elbow)).addScaledVector(b, Math.sin(elbow)).applyQuaternion(wayTo(side, out, up)).applyQuaternion(chestOf(on));
}

/** An arm at a key: what the text says, and what became of it. */
interface Put {
  text: Arm;
  is: ReturnType<typeof armsOn>[Side];
}
/** What the breath of a loop does to a hanging hand. */
type Breath = ReturnType<typeof breathOver> | null;
/** Both arms in every frame, on trunks and legs that stand already. `at`: the frames of the keys. `breath`: that of a loop, which
 *  goes on over its end. */
export function armsOf(keys: readonly Key[], at: readonly number[], on: Standing[], breath: Breath) {
  const arm = (key: Key, side: Side): Arm => (side === "left" ? key.pose.L : key.pose.R),
    // The keys as the solver finds them, on the trunk as it stands in their frames.
    found = keys.map(({ pose }, j) => armsOn(on[at[j]], pose)),
    // A hand that lies on the other arm comes after it.
    last = (side: Side) => +keys.some((key) => /arm|hand/.test(arm(key, side).rest ?? "") || arm(key, side).from === "otherHand");
  for (const side of [...SIDES].sort((a, b) => last(a) - last(b))) armOf(at, on, side, keys.map((key, j) => ({ text: arm(key, side), is: found[j][side] })), breath);
  for (const frame of on) for (const bone of frame.body.at.keys()) frame.place(bone);
}
function armOf(at: readonly number[], on: Standing[], side: Side, keys: Put[], breath: Breath) {
  const own = keys.map(({ text, is }, j) => {
    const hangs = text.from === "shoulder" && !text.rest;
    return read(on[at[j]], side, hangs ? new T.Vector3(...text.at) : fromShoulder(on[at[j]], side, on[at[j]].place(`${side}Hand`)), is, +hangs);
  });
  // Half a turn more or less is the same elbow: it goes the short way.
  for (let j = 1; j < own.length; j++) own[j].elbow -= Math.round((own[j].elbow - own[j - 1].elbow) / (2 * Math.PI)) * 2 * Math.PI;
  const through = (name: keyof Numbers, slopes?: ReadonlyMap<number, number>) => smoothly(at, own.map((key) => key[name]), slopes, !!breath),
    elbows = through("elbow"),
    // The fingers of a hand that lies on something are closed alike.
    closes = through("middle"),
    [up, front] = [through("liftUp"), through("liftFront")],
    lifted = (i: number) => [up(i), front(i)] as const,
    // From key to key on the same part.
    lying = runs(keys, ({ text }, j) => text.rest && text.rest === keys[j + 1]?.text.rest).map(([a, b]) => [a, b + 1] as const),
    lies = new Map<number, Numbers>();
  for (const [first, last] of lying)
    for (let j = first; j < last; j++) {
      const glides = glide(on, side, keys[j], keys[j + 1], at[j], at[j + 1], closes);
      for (let i = at[j]; i <= at[j + 1]; i++) {
        const { ends, turn, curl } = glides(i),
          { out, up } = read(on[i], side, fromShoulder(on[i], side, ends), { out: new T.Vector3(0, 1, 0), wrist: { roll: 0, bend: [0, 0] } }),
          is = reachOut(on[i], side, ends, { elbow: pole(on[i], side, { out, up, elbow: elbows(i) }), hand: () => turn, closed: alike(curl), lift: lifted(i) }, 0);
        lies.set(i, read(on[i], side, fromShoulder(on[i], side, on[i].place(`${side}Hand`)), { ...is, closed: alike(curl), lift: lifted(i) }));
      }
    }

  // A free hand comes to such a place with the speed it will have there, and leaves with it.
  const speed = (name: keyof Numbers) =>
    new Map(
      lying.flatMap(([a, b]) => {
        const by = (i: number) => lies.get(i + 1)![name] - lies.get(i)![name];
        return [[at[a], by(at[a])] as const, [at[b], by(at[b] - 1)] as const];
      }),
    );
  const goes = Object.fromEntries(NUMBERS.map((name) => [name, through(name, STEADY.has(name) ? undefined : speed(name))])) as Record<keyof Numbers, (i: number) => number>,
    free = on.map((frame, i) => {
      const now = Object.fromEntries(NUMBERS.map((name) => [name, goes[name](i)])) as Numbers,
        hand = AXES[side].front.clone().applyQuaternion(wayTo(side, now.out, now.up)).multiplyScalar(now.far);
      if (breath) {
        const [out, up, front] = breath(i).hand;
        hand.addScaledVector(new T.Vector3(side === "left" ? out : -out, up, front), now.room);
      }
      return { now, hand, need: now.room * needs(frame, side, hand) };
    }),
    // Not beside a hand that lies on something: it leaves from its place. Of a loop that may lie on the other side of the seam.
    ends = lying.flatMap(([a, b]) => [at[a], at[b]]).flatMap((i) => (breath ? [i - on.length + 1, i, i + on.length - 1] : [i])),
    near = (i: number) => Math.min(...ends.map((end) => Math.abs(i - end)), WIDE + 4),
    room = roundClosed(free.map(({ need }) => need), !!breath, (list) => softly(list, WIDE)).map((much, i) => much * ease(near(i) / (WIDE + 4)));
  for (const [i, { now, hand }] of free.entries())
    if (!lies.has(i)) reachOut(on[i], side, hanging(on[i], side, hand, room[i]), { elbow: pole(on[i], side, now), wrist: { roll: now.roll, bend: [now.bendUp, now.bendFront] }, closed: now, lift: [now.liftUp, now.liftFront] }, 0);
}
/** A hand that lies on a part at two keys, from frame `from` to frame `to`: it goes from one place to the other on the skin. */
function glide(on: Standing[], side: Side, one: Put, two: Put, from: number, to: number, closes: (i: number) => number) {
  const between = (i: number) => {
    const w = ease((i - from) / (to - from)),
      [a, b] = [one, two].map(({ is }) => held(on[i], is.grip!)),
      turn = a.turn.slerp(b.turn, w);
    return { ends: a.ends.lerp(b.ends, w), turn, palm: new T.Vector3(0, -1, 0).applyQuaternion(turn) };
  };
  // What it glides over is round: how much further down it has to be on the way, and how much further its fingers close.
  const parts = Math.ceil((to - from) / GLIDE),
    frames = Array.from({ length: parts + 1 }, (_, s) => Math.round(from + ((to - from) * s) / parts)),
    seen = frames.map((i, s) => {
      if (!s || s === parts) return { down: 0, more: 0 };
      const { ends, turn, palm } = between(i),
        grip = layOn(on[i].body, on[i], side, one.text.rest!, ends, turn, closes(i), false);
      return { down: held(on[i], grip).ends.sub(ends).dot(palm), more: grip.curl - closes(i) };
    }),
    down = smoothly(frames, seen.map(({ down }) => down)),
    more = smoothly(frames, seen.map(({ more }) => more));
  return (i: number) => {
    const { ends, turn, palm } = between(i);
    return { ends: ends.addScaledVector(palm, down(i)), turn, curl: closes(i) + more(i) };
  };
}

// ---- Out of one motion into another (blend.ts) ------------------------------------------------------------------------------
/** An arm as it is in some moment of a motion, in the same numbers. The shoulder lies as it lies against the trunk, and the forearm
 *  is turned so far about itself. */
export interface ArmIn extends Pick<Numbers, "far" | "out" | "up" | "elbow" | "roll" | "bendUp" | "bendFront"> {
  shoulder?: T.Quaternion;
}
export function armIn(on: Standing, side: Side): ArmIn {
  const [shoulder, elbow, hand] = (["UpperArm", "LowerArm", "Hand"] as const).map((limb) => on.place(`${side}${limb}`)),
    line = hand.clone().sub(shoulder).normalize(),
    out = elbow.clone().sub(shoulder).projectOnPlane(line).normalize(),
    { wrist } = wristIn(side, [shoulder, elbow, hand], (bone) => on.turn.get(bone)!),
    { far, out: aside, up, elbow: round, roll, bendUp, bendFront } = read(on, side, fromShoulder(on, side, hand), { out, wrist }),
    lies = on.turn.get(`${side}Shoulder`);
  return { far, out: aside, up, elbow: round, roll, bendUp, bendFront, shoulder: lies && on.turn.get(on.top)!.clone().invert().multiply(lies) };
}
export function putArm(on: Standing, side: Side, arm: ArmIn) {
  const hand = AXES[side].front.clone().applyQuaternion(wayTo(side, arm.out, arm.up)).multiplyScalar(arm.far);
  reachOut(on, side, hanging(on, side, hand, 0), { elbow: pole(on, side, arm), wrist: { roll: arm.roll, bend: [arm.bendUp, arm.bendFront] }, shoulder: arm.shoulder }, 0);
}
