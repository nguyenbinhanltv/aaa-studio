// Out of any moment of one motion into any moment of another, and the arms of one over the legs of another. A body that stands is
// read as numbers that can go over into those of any other: trunk and head by their turns, an arm round its shoulder and never
// through the trunk (armway.ts), a foot by the spot it stands on and how it rolls there. Whoever has one body in these numbers and
// another one has all between them. The machine that plays a set (playset.ts) and the chain (chain.ts) are made of this.
import * as T from "three";
import { armIn, putArm, type ArmIn } from "./armway";
import type { Body, Frame } from "./body";
import type { Motion } from "./clip";
import { ease, larger } from "./curve";
import { leaning } from "./footing";
import { HUMANS, SIDES, type Human, type Side } from "./human";
import { bringTo, legOf } from "./limb";
import { standsOn, toesOver } from "./shoe";
import { ankleOf, shoesOf, Standing } from "./solve";

const { DEG2RAD: RAD, smoothstep } = T.MathUtils,
  UP = new T.Vector3(0, 1, 0),
  TURN = Math.PI * 2;

interface Spot {
  x: number;
  z: number;
}
/** A place on the floor, metres, and the way somebody looks there: radians from +z, + to his left. */
export interface Place extends Spot {
  yaw: number;
}
export const HERE: Place = { x: 0, z: 0, yaw: 0 };

/** Radians, and metres for the place where the toe joint would be if the shoe stood flat. */
interface Foot {
  x: number;
  z: number;
  /** How high the lowest spot of the shoe is over the floor. */
  high: number;
  yaw: number;
  pitch: number;
  tip: number;
  /** How far the toes are bent over what the floor does to them. */
  toes: number;
  /** It stands: the spot it stands on does not move. */
  stands: boolean;
}
/** A body in numbers. */
export interface Posture {
  /** The way the hips look. It counts on, since whoever turns round is half way for a moment, where a turn has no shorter way. */
  yaw: number;
  hips: T.Vector3;
  /** The hips against that, trunk and legs against the bone they hang on, the fingers against the hand. */
  turns: ReadonlyMap<Human, T.Quaternion>;
  feet: Record<Side, Foot>;
  arms: Record<Side, ArmIn>;
}

const TRUNK = ["spine", "chest", "upperChest", "neck", "head"] as const;
const LEGS = SIDES.flatMap((side) => [`${side}UpperLeg`, `${side}LowerLeg`] as const);
const HANDS = Object.fromEntries(SIDES.map((side) => [side, HUMANS.filter((bone) => new RegExp(`^${side}(Thumb|Index|Middle|Ring|Little)`).test(bone))])) as Record<Side, Human[]>;
const both = <Of>(of: (side: Side) => Of): Record<Side, Of> => ({ left: of("left"), right: of("right") });
/** A spot on the floor, turned to the left round another one. */
export const turnedBy = ({ x, z }: Spot, by: number, round: Spot = { x: 0, z: 0 }): Spot => ({
  x: round.x + (x - round.x) * Math.cos(by) + (z - round.z) * Math.sin(by),
  z: round.z + (z - round.z) * Math.cos(by) - (x - round.x) * Math.sin(by),
});
const about = (yaw: number) => new T.Quaternion().setFromAxisAngle(UP, yaw);

// ---- Reading a body ----------------------------------------------------------------------------------------------------------
/** The ankle over the floor when a shoe that is pitched so just touches it, and where the floor is: metres. */
function touches(body: Body, side: Side, pitch: number, toes: number) {
  const { k } = body,
    shoe = shoesOf(body).shoes[side];
  return body.at.get(`${side}Foot`)!.y - (shoe.ankle + standsOn(shoe, pitch / RAD, toes / RAD).y) * k;
}
/** What the floor does to the toes. */
const lies = (body: Body, side: Side, pitch: number) => toesOver(shoesOf(body).shoes[side], pitch / RAD) * RAD;

function footIn(on: Standing, side: Side, stands: boolean): Foot {
  const { body } = on,
    { x: pitch, y: yaw, z: tip } = leaning(on.turn.get(`${side}Foot`)!),
    toe = on.turn.get(`${side}Toes`),
    toes = toe ? leaning(toe).x : pitch,
    ankle = on.place(`${side}Foot`),
    flat = ankleOf(body, side, { toe: [0, 0], yaw: yaw / RAD, pitch: pitch / RAD });
  return { x: ankle.x - flat.x, z: ankle.z - flat.z, high: ankle.y - touches(body, side, pitch, toes), yaw, pitch, tip, toes: toes - lies(body, side, pitch), stands };
}
function postureOf(body: Body, frame: Frame, stands: (side: Side) => boolean): Posture {
  const on = new Standing(body),
    against = (bone: Human) => on.turn.get(body.up.get(bone)!)!.clone().invert().multiply(on.turn.get(bone)!);
  for (const [bone, turn] of frame.turn) on.turn.set(bone, turn);
  for (const [bone, at] of frame.at) on.at.set(bone, at);
  const hips = frame.turn.get("hips")!,
    front = new T.Vector3(0, 0, 1).applyQuaternion(hips),
    yaw = Math.atan2(front.x, front.z),
    own = [...TRUNK, ...LEGS, ...SIDES.flatMap((side) => HANDS[side])].filter((bone) => body.at.has(bone));
  return {
    yaw,
    hips: frame.at.get("hips")!.clone(),
    turns: new Map<Human, T.Quaternion>([["hips", about(-yaw).multiply(hips)], ...own.map((bone) => [bone, against(bone)] as const)]),
    feet: both((side) => footIn(on, side, stands(side))),
    arms: both((side) => armIn(on, side)),
  };
}
const read = new WeakMap<Motion, Posture[]>();
/** Every frame of a motion in numbers. Angles go on over half a turn, so whoever turns once round ends at 360 degrees. */
function posturesOf(body: Body, motion: Motion): Posture[] {
  const had = read.get(motion);
  if (had) return had;
  const n = motion.frames.length - 1,
    stands = (side: Side, i: number) => motion.stands[side].some(([from, to]) => (i >= from && i <= to) || (motion.loop && i + n >= from && i + n <= to)),
    all = motion.frames.map((frame, i) => postureOf(body, frame, (side) => stands(side, i)));
  for (let i = 1; i <= n; i++) {
    all[i].yaw = beside(all[i].yaw, all[i - 1].yaw);
    for (const side of SIDES) {
      all[i].feet[side].yaw = beside(all[i].feet[side].yaw, all[i - 1].feet[side].yaw);
      all[i].arms[side].elbow = beside(all[i].arms[side].elbow, all[i - 1].arms[side].elbow);
    }
  }
  read.set(motion, all);
  return all;
}
/** The same angle, by whole turns the nearest one to another. */
const beside = (angle: number, to: number) => angle - Math.round((angle - to) / TURN) * TURN;

/** The body at a moment of a motion, in its frames, which may lie between two of them. A loop goes round, any other motion stays in
 *  its last frame. */
export function postureAt(body: Body, motion: Motion, frame: number): Posture {
  const all = posturesOf(body, motion),
    at = momentOf(motion, frame),
    i = Math.min(Math.floor(at + 1e-6), all.length - 1),
    share = at - i;
  return share < 1e-6 ? all[i] : between(all[i], all[i + 1], share);
}
/** Which frame of a motion that is, however long it has gone on. */
export function momentOf({ frames, loop }: Pick<Motion, "frames" | "loop">, frame: number) {
  const n = frames.length - 1;
  return loop ? ((frame % n) + n) % n : Math.max(0, Math.min(n, frame));
}

// ---- Between two --------------------------------------------------------------------------------------------------------------
const line = (a: number, b: number, w: number) => a + (b - a) * w;
function turnsBetween(a: Posture["turns"], b: Posture["turns"], w: number) {
  return new Map(Array.from(a, ([bone, turn]) => [bone, turn.clone().slerp(b.get(bone)!, w)]));
}
const armBetween = (a: ArmIn, b: ArmIn, w: number): ArmIn => ({
  far: line(a.far, b.far, w), out: line(a.out, b.out, w), up: line(a.up, b.up, w), elbow: line(a.elbow, b.elbow, w),
  roll: line(a.roll, b.roll, w), bendUp: line(a.bendUp, b.bendUp, w), bendFront: line(a.bendFront, b.bendFront, w), shoulder: a.shoulder?.clone().slerp(b.shoulder!, w),
});
const footBetween = (a: Foot, b: Foot, w: number): Foot => ({
  x: line(a.x, b.x, w), z: line(a.z, b.z, w), high: line(a.high, b.high, w), yaw: line(a.yaw, b.yaw, w), pitch: line(a.pitch, b.pitch, w), tip: line(a.tip, b.tip, w), toes: line(a.toes, b.toes, w),
  stands: a.stands && b.stands,
});
/** Straight from one to the other, as between two frames. */
const between = (a: Posture, b: Posture, w: number): Posture => ({
  yaw: line(a.yaw, b.yaw, w), hips: a.hips.clone().lerp(b.hips, w), turns: turnsBetween(a.turns, b.turns, w),
  feet: both((side) => footBetween(a.feet[side], b.feet[side], w)), arms: both((side) => armBetween(a.arms[side], b.arms[side], w)),
});

/** One motion going over into another: how many frames ago that began and how many it still takes. */
export interface Going {
  since: number;
  left: number;
  stays: Stays;
  /** The hand that holds a sword. */
  sword?: Side;
}
/** The feet that stood in both on one spot when that began: how far the old one was off the new one then, metres. */
export type Stays = Record<Side, { x: number; z: number; high: number } | null>;
/** A foot with another place in the new motion goes there through the air: so high at least, metres on a leg of the texts, and by so
 *  much more on a step of half a metre. Places nearer to each other than `SAME` are one. */
const CLEAR = 0.012,
  STEP = 0.07,
  SAME = [0.001, 0.005] as const;
/** On its way it keeps so much room to its own side beside the other shoe or shin, metres on a leg of the texts. */
const BESIDE = 0.06;
/** Whoever turns fast draws his arms in: all of it from so many radians on, and by so much of what an arm is stretched out further than
 *  that, in lengths of the arm. The one with a sword comes in less, or its blade would meet the head. */
const FAST = [0.6, 2] as const,
  DRAWN = { free: { much: 0.9, over: 0.3 }, sword: { much: 0.5, over: 0.6 } },
  /** Who does not turn carries his sword over the knee that comes up, and not through it: radians, half way. */
  LIFTED = 0.23;
/** Up at once, and down at the last moment. */
const near = (frames: number) => 1 - Math.exp(-frames / 1.5);

/** Both motions go on, and the weight goes from the old one to the new one. */
export function goingOver(body: Body, a: Posture, b: Posture, { since, left, stays, sword }: Going): Posture {
  const { k } = body,
    share = since / (since + left),
    w = ease(share),
    now = between(a, b, w),
    turns = smoothstep(Math.abs(b.yaw - a.yaw), ...FAST),
    half = Math.sin(Math.PI * share);
  for (const side of SIDES) {
    const { much, over } = DRAWN[side === sword ? "sword" : "free"],
      arm = now.arms[side];
    arm.far -= much * turns * half * larger(arm.far - over, 0, 0.1);
    if (side === sword) arm.up += LIFTED * (1 - turns) * half ** 2;
  }
  for (const side of SIDES) {
    const [was, will, foot] = [a.feet[side], b.feet[side], now.feet[side]],
      off = stays[side];
    // It goes with the new motion from the beginning: in the old one it may leave the floor in the meantime.
    if (off) {
      Object.assign(foot, { x: will.x + off.x * (1 - w), z: will.z + off.z * (1 - w), high: will.high + off.high * (1 - w), stands: will.stands });
      continue;
    }
    // It goes round the hips by as much as it turns: straight ahead the feet of somebody who turns about would meet half way.
    const [one, two] = [a, b].map(({ hips, feet: { [side]: { x, z, yaw } } }) => turnedBy({ x: x - hips.x, z: z - hips.z }, -yaw)),
      round = turnedBy({ x: line(one.x, two.x, w), z: line(one.z, two.z, w) }, foot.yaw);
    Object.assign(foot, { x: now.hips.x + round.x, z: now.hips.z + round.z });
    const far = Math.hypot(will.x - was.x, will.z - was.z) / k,
      up = CLEAR * near(since) * near(left) + STEP * Math.min(1, far / 0.5) * Math.sin(Math.PI * share) ** 2;
    // One that lay a little under the floor comes up from there.
    foot.high = Math.max(foot.high, up * k * smoothstep(far, ...SAME) + Math.min(0, foot.high));
    foot.stands = false;
  }
  const [cos, sin] = [Math.cos(now.yaw), Math.sin(now.yaw)],
    { left: one, right: other } = now.feet,
    lacks = 2 * Math.max(body.thick.shin, body.thick.shoe) + BESIDE * k - (one.x - other.x) * cos + (one.z - other.z) * sin,
    // Without a corner where it begins to lack: the foot would jerk there.
    aside = larger(lacks, 0, 0.12 * k) * Math.sin(Math.PI * share) ** 2,
    goes = SIDES.filter((side) => !stays[side]);
  for (const side of goes) {
    // A foot that only lifts and comes down again has no way round.
    const far = Math.hypot(b.feet[side].x - a.feet[side].x, b.feet[side].z - a.feet[side].z) / k,
      by = ((side === "left" ? 1 : -1) * aside * Math.min(1, far / 0.3)) / goes.length;
    now.feet[side].x += by * cos;
    now.feet[side].z -= by * sin;
  }
  return now;
}
export const staying = (body: Body, a: Posture, b: Posture): Stays =>
  both((side) => {
    const [was, will] = [a.feet[side], b.feet[side]],
      off = { x: was.x - will.x, z: was.z - will.z, high: was.high - will.high };
    return was.stands && will.stands && Math.hypot(off.x, off.z) < SAME[0] * body.k ? off : null;
  });

/** By how many whole turns the angles of a motion have to be counted on. The elbows go the short way round, the feet with the hips. */
export interface Rounds {
  yaw: number;
  feet: Record<Side, number>;
  elbows: Record<Side, number>;
}
const rounds = (angle: number, to: number) => beside(angle, to) - angle;
/** From so many radians on the other way round is about as long: the hips may go either. */
const ABOUT = 2.7;
export const roundsTo = (from: Posture, to: Posture): Rounds[] => {
  const short = rounds(to.yaw, from.yaw),
    turn = to.yaw + short - from.yaw;
  return [short, ...(Math.abs(turn) > ABOUT ? [short - Math.sign(turn) * TURN] : [])].map((yaw) => ({
    yaw,
    feet: both((side) => rounds(to.feet[side].yaw, from.feet[side].yaw - from.yaw + to.yaw + yaw)),
    elbows: both((side) => rounds(to.arms[side].elbow, from.arms[side].elbow)),
  }));
};
export const counted = (p: Posture, by: Rounds): Posture => ({
  ...p, yaw: p.yaw + by.yaw,
  feet: both((side) => ({ ...p.feet[side], yaw: p.feet[side].yaw + by.feet[side] })),
  arms: both((side) => ({ ...p.arms[side], elbow: p.arms[side].elbow + by.elbows[side] })),
});

/** The same body at another place on the floor, looking another way. */
export function placed(p: Posture, { x, z, yaw }: Place): Posture {
  const at = (is: Spot) => {
    const way = turnedBy(is, yaw);
    return { x: x + way.x, z: z + way.z };
  };
  return { ...p, yaw: p.yaw + yaw, hips: p.hips.clone().setX(at(p.hips).x).setZ(at(p.hips).z), feet: both((side) => ({ ...p.feet[side], ...at(p.feet[side]), yaw: p.feet[side].yaw + yaw })) };
}
/** A frame the same way. */
export function placedFrame({ at, turn }: Frame, { x, z, yaw }: Place): Frame {
  const by = about(yaw),
    to = new T.Vector3(x, 0, z);
  return {
    at: new Map(Array.from(at, ([bone, is]) => [bone, is.clone().applyQuaternion(by).add(to)])),
    turn: new Map(Array.from(turn, ([bone, is]) => [bone, by.clone().multiply(is)])),
  };
}

// ---- Out of numbers a body again ------------------------------------------------------------------------------------------------
/** A leg is never quite straight, and the hips go down for a step by so much at most. */
const LONG = 0.9995,
  DEEP = 0.25;
export function standing(body: Body, { yaw, hips, turns, feet, arms }: Posture): Frame {
  const on = new Standing(body),
    set = (bone: Human) => {
      const turn = turns.get(bone);
      if (turn) on.set(bone, on.turn.get(body.up.get(bone)!)!.clone().multiply(turn));
    };
  on.turn.set("hips", about(yaw).multiply(turns.get("hips")!));
  const steps = SIDES.map((side) => {
      const { x, z, high, yaw, pitch, tip, toes } = feet[side],
        bent = toes + lies(body, side, pitch),
        flat = ankleOf(body, side, { toe: [0, 0], yaw: yaw / RAD, pitch: pitch / RAD }),
        turned = (is: number) => new T.Quaternion().setFromEuler(new T.Euler(is, yaw, tip, "YXZ"));
      return { side, foot: turned(pitch), toes: turned(bent), ankle: new T.Vector3(x + flat.x, touches(body, side, pitch, bent) + high, z + flat.z) };
    }),
    // Where a leg is too short for its step, all of it goes lower.
    low = steps.map(({ side, ankle }) => {
      const joint = body.offset.get(`${side}UpperLeg`)!.clone().applyQuaternion(on.turn.get("hips")!).add(hips),
        long = (on.length(`${side}LowerLeg`) + on.length(`${side}Foot`)) * LONG,
        aside = (ankle.x - joint.x) ** 2 + (ankle.z - joint.z) ** 2;
      return joint.y - ankle.y - Math.sqrt(Math.max(0, long ** 2 - aside));
    });
  on.at.set("hips", hips.clone().addScaledVector(UP, -Math.min(DEEP * body.k, Math.max(0, ...low))));
  for (const bone of [...TRUNK, ...LEGS]) set(bone);
  for (const { side, foot, toes, ankle } of steps) {
    on.set(`${side}Foot`, foot);
    bringTo(on, legOf(side), ankle, LONG);
    on.set(`${side}Toes`, toes);
  }
  for (const side of SIDES) {
    putArm(on, side, arms[side]);
    for (const bone of HANDS[side]) (on.at.delete(bone), set(bone));
  }
  for (const bone of body.at.keys()) on.place(bone);
  return { turn: on.turn, at: on.at };
}

// ---- The arms of one over the legs of another -----------------------------------------------------------------------------------
/** Goes as `legs` does and holds its arms and its trunk as the first frame of `arms` does: with a sword in the hand somebody walks
 *  with a calm trunk. `sways`: how much of the turns of the walk's trunk stay. `free`: the arm that goes on swinging. */
export function armsOver(body: Body, legs: Motion, arms: Motion, { sways = 0.35, free }: { sways?: number; free?: Side } = {}): Motion {
  const holds = postureAt(body, arms, 0),
    top = [...TRUNK].filter((bone) => body.at.has(bone)),
    trunk = top.filter((bone) => bone !== "neck" && bone !== "head"),
    neck = top.filter((bone) => bone === "neck" || bone === "head"),
    whole = (p: Posture, bones: readonly Human[]) => bones.reduce((sum, bone) => sum.multiply(p.turns.get(bone)!), about(p.yaw).multiply(p.turns.get("hips")!)),
    frames = posturesOf(body, legs).map((goes): Frame => {
      const turns = new Map(goes.turns),
        /** Shares what a run of bones has to turn among them. */
        share = (bones: readonly Human[], from: T.Quaternion, to: T.Quaternion) => {
          const part = new T.Quaternion().slerp(from.clone().invert().multiply(to), 1 / bones.length);
          for (const bone of bones) turns.set(bone, part.clone());
        },
        calm = (bones: readonly Human[]) => whole(holds, bones).slerp(whole(goes, bones), sways),
        chest = calm(trunk);
      share(trunk, whole(goes, []), chest);
      share(neck, chest, calm(top));
      const own = both((side) => (side === free ? goes : holds));
      for (const side of SIDES) for (const bone of HANDS[side]) if (body.at.has(bone)) turns.set(bone, own[side].turns.get(bone)!);
      return standing(body, { ...goes, turns, arms: both((side) => own[side].arms[side]) });
    });
  return { ...legs, frames: [...frames.slice(0, -1), frames[0]], free: both((side) => (side === free ? legs.free[side] : [])), sword: arms.sword };
}
