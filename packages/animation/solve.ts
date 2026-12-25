// Solves a written pose on a body: from where the hips, hands and feet are to the turn of every bone. The body's own lengths
// count, so a hand that is told to lie on the knee lies on this knee, and a foot stands on the floor whatever the leg is.
import * as T from "three";
import type { Body, Frame } from "./body";
import { FINGERS, HUMANS, JOINTS, THUMB, type Human, type Side } from "./human";
import { rollOf, shoeOf, toesOver, type Shoe } from "./shoe";
import { other, type Arm, type Leg, type Pose, type V3, type Wrist } from "./text";

const RAD = Math.PI / 180;
/** How far a hand can be turned against its forearm, degrees: about it, up and down, and to the side. */
export const WRIST = { roll: 80, bend: 80, side: 40 };
/** The share of the hand's roll that the forearm takes over, as the two bones of a real one do. */
const FOREARM = 0.55;

const v = ([x, y, z]: V3) => new T.Vector3(x, y, z);
/** A turn as the texts give it: forward, to the left, to the right side. */
const turned = ([pitch, yaw, roll]: V3 = [0, 0, 0]) => new T.Quaternion().setFromEuler(new T.Euler(pitch * RAD, yaw * RAD, roll * RAD, "YXZ"));
const part = (q: T.Quaternion, share: number) => new T.Quaternion().slerp(q, share);
const between = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** The turn that takes a limb from lying along `a0` with its side `f0` to lying along `a1` with that side towards `f1`. */
function turnTo(a0: T.Vector3, f0: T.Vector3, a1: T.Vector3, f1: T.Vector3) {
  const axes = (a: T.Vector3, f: T.Vector3) => {
    const x = a.clone().normalize(),
      z = f.clone().addScaledVector(x, -f.dot(x)).normalize();
    return new T.Matrix4().makeBasis(x, z.clone().cross(x), z);
  };
  return new T.Quaternion().setFromRotationMatrix(axes(a1, f1).multiply(axes(a0, f0).transpose()));
}
/** Two bones of the lengths `a` and `b` from `from` towards `to`, bent towards `pole`: where the middle joint is, where the end
 *  is, and the way the middle one stands out. `most`: the share of their length they may be stretched to. */
function reach(from: T.Vector3, to: T.Vector3, a: number, b: number, pole: T.Vector3, most: number) {
  const line = to.clone().sub(from),
    far = between(line.length(), Math.abs(a - b) + 0.01, (a + b) * most);
  line.normalize();
  const out = pole.clone().addScaledVector(line, -pole.dot(line));
  if (out.lengthSq() < 1e-6) out.set(0, 0, -1).addScaledVector(line, line.z);
  out.normalize();
  const cos = (a * a + far * far - b * b) / (2 * a * far),
    mid = from.clone().addScaledVector(line, a * cos).addScaledVector(out, a * Math.sqrt(Math.max(0, 1 - cos * cos)));
  return { mid, end: from.clone().addScaledVector(line, far), out };
}

// ---- The hand against its forearm ------------------------------------------------------------------------------------
/** A wrist as the turn of the hand against a forearm that lies along x: first about x, then bent. */
export function wristTurn({ roll, bend: [up, front] }: Wrist, side: Side) {
  const s = side === "left" ? 1 : -1,
    much = Math.hypot(up, front),
    about = much ? new T.Vector3(0, (-s * front) / much, (s * up) / much) : new T.Vector3(0, 0, 1);
  return new T.Quaternion().setFromAxisAngle(about, much * RAD).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), roll * RAD));
}
/** The other way round: what a turn against the forearm says as roll and bend. */
export function wristOf(turn: T.Quaternion, side: Side): Wrist {
  const s = side === "left" ? 1 : -1,
    twist = new T.Quaternion(turn.x, 0, 0, turn.w);
  if (twist.lengthSq() < 1e-12) twist.identity();
  twist.normalize();
  if (twist.w < 0) twist.set(-twist.x, 0, 0, -twist.w);
  const swing = turn.clone().multiply(twist.clone().invert());
  if (swing.w < 0) swing.set(-swing.x, -swing.y, -swing.z, -swing.w);
  const much = (2 * Math.acos(Math.min(1, swing.w))) / RAD,
    n = Math.hypot(swing.y, swing.z) || 1;
  return { roll: (2 * Math.atan2(twist.x, twist.w)) / RAD, bend: [((s * swing.z) / n) * much, ((-s * swing.y) / n) * much] };
}
/** The nearest wrist a person has. */
const possible = ({ roll, bend: [up, front] }: Wrist): Wrist => {
  const much = Math.hypot(up, front),
    less = much > WRIST.bend ? WRIST.bend / much : 1;
  return { roll: between(roll, -WRIST.roll, WRIST.roll), bend: [up * less, between(front * less, -WRIST.side, WRIST.side)] };
};
/** How much a wrist is over what a person has, in degrees. */
const strain = ({ roll, bend: [up, front] }: Wrist) =>
  Math.max(0, Math.hypot(up, front) - WRIST.bend) + Math.max(0, Math.abs(roll) - WRIST.roll) + Math.max(0, Math.abs(front) - WRIST.side);
/** The forearm's own axes in space: x along it (the right one lies along -x), z where the elbow's bend is open. */
export const forearm = (side: Side, along: T.Vector3, upper: T.Vector3, open: T.Vector3) =>
  turnTo(new T.Vector3(side === "left" ? 1 : -1, 0, 0), new T.Vector3(0, 0, 1), along, upper.clone().cross(open).cross(along));

// ---- The body --------------------------------------------------------------------------------------------------------
const smooth = (x: number) => {
  const t = between(x, 0, 1);
  return t * t * (3 - 2 * t);
};
/** How much of the room for the clothes a free hand takes, by where it is from the hips: all of it beside them, less before
 *  and behind, none above the waist. */
const share = (y: number, z: number) => smooth((0.2 - y) / 0.1) * (1 - 0.3 * smooth((Math.abs(z) - 0.08) / 0.16));
/** An arm is never quite straight. */
const STRETCH = 0.985;

/** What the solver keeps of a body between two poses. */
interface Kept {
  shoes: Record<Side, Shoe>;
  roll: Record<Side, ReturnType<typeof rollOf>>;
}
const kept = new WeakMap<Body, Kept>();
export function shoesOf(body: Body): Kept {
  let is = kept.get(body);
  if (!is) {
    const shoes = { left: shoeOf(body, "left"), right: shoeOf(body, "right") };
    kept.set(body, (is = { shoes, roll: { left: rollOf(shoes.left, -45, 90), right: rollOf(shoes.right, -45, 90) } }));
  }
  return is;
}

/** Degrees that each elbow goes round the line from the shoulder to the wrist, away from where the text points it. */
export type Swing = Record<Side, number>;

/** `swing`: from a moment solved before, so that the elbows of one motion do not look for their place anew in every frame. */
export function solve(pose: Pose, body: Body, swing?: Swing): Frame & { swing: Swing } {
  const { k } = body,
    turn = new Map<Human, T.Quaternion>(),
    at = new Map<Human, T.Vector3>(),
    found: Swing = { left: 0, right: 0 };
  /** Turns a bone. The bones it hangs on have theirs by then, so its joint is where it will be. */
  const set = (bone: Human, q: T.Quaternion) => {
    if (body.at.has(bone)) (place(bone), turn.set(bone, q));
  };
  const place = (bone: Human) => {
    let is = at.get(bone);
    if (!is) {
      const up = body.up.get(bone)!;
      at.set(bone, (is = body.offset.get(bone)!.clone().applyQuaternion(turn.get(up)!).add(at.get(up)!)));
    }
    return is;
  };
  /** From the joint before it. */
  const length = (bone: Human) => body.offset.get(bone)!.length();

  // The trunk: what the text says of the chest and the head goes over all the bones there are between.
  at.set("hips", v(pose.hips).multiplyScalar(k).add(new T.Vector3(0, body.at.get("hips")!.y, 0)));
  turn.set("hips", turned(pose.pelvis));
  const along = (bones: Human[], shares: number[], whole: T.Quaternion, from: Human) => {
    const own = bones.map((b, i) => ({ b, s: shares[i] })).filter(({ b }) => body.at.has(b)),
      sum = own.reduce((n, { s }) => n + s, 0);
    let last = from;
    for (const { b, s } of own) (set(b, turn.get(last)!.clone().multiply(part(whole, s / sum))), (last = b));
    return last;
  };
  const top = along(["spine", "chest", "upperChest"], [0.3, 0.35, 0.35], turned(pose.chest), "hips"),
    chest: Human = body.at.has("chest") ? "chest" : top;
  along(["neck", "head"], [0.4, 0.6], turned(pose.head), top);

  // The legs before the arms: a hand may rest on a knee.
  for (const [side, leg] of [["left", pose.l], ["right", pose.r]] as const) {
    const sg = side === "left" ? 1 : -1,
      hip = place(`${side}UpperLeg`),
      yaw = leg.yaw ?? sg * 8,
      pitch = leg.pitch ?? 0,
      foot = turned([pitch, yaw, 0]),
      { shoes, roll } = shoesOf(body),
      goal = ankleOf(body, side, leg, yaw, pitch, shoes[side], roll[side]);
    const { mid, end, out } = reach(hip, goal, length(`${side}LowerLeg`), length(`${side}Foot`), v(leg.knee ?? [sg * 0.12, 0, 1]), 0.9995);
    const thigh = mid.clone().sub(hip),
      shin = end.clone().sub(mid),
      behind = out.clone().negate(),
      DOWN = new T.Vector3(0, -1, 0),
      BACK = new T.Vector3(0, 0, -1);
    set(`${side}UpperLeg`, turnTo(DOWN, BACK, thigh, behind));
    set(`${side}LowerLeg`, turnTo(DOWN, BACK, shin, thigh.clone().cross(behind).cross(shin)));
    set(`${side}Foot`, foot);
    set(`${side}Toes`, turned([leg.toes ?? toesOver(shoes[side], pitch), yaw, 0]));
  }

  const arms = ([["left", pose.L], ["right", pose.R]] as [Side, Arm][]).sort(([, a], [, b]) => +(a.from === "otherHand") - +(b.from === "otherHand"));
  for (const [side, arm] of arms) {
    const sg = side === "left" ? 1 : -1,
      upper: Human = `${side}UpperArm`,
      lower: Human = `${side}LowerArm`,
      hand: Human = `${side}Hand`,
      X = new T.Vector3(sg, 0, 0),
      Z = new T.Vector3(0, 0, 1),
      ends = v(arm.at).multiplyScalar(k),
      from = arm.from ?? "floor";
    // Where the wrist goes. The trunk and the head take the hand along as they turn; a knee and the other hand only as they move.
    if (from === "hips" || from === "chest" || from === "head") {
      const bone = from === "chest" ? chest : from;
      ends.applyQuaternion(turn.get(bone)!).add(place(bone));
    } else if (from === "leftKnee") ends.add(place("leftLowerLeg"));
    else if (from === "rightKnee") ends.add(place("rightLowerLeg"));
    else if (from === "otherHand") ends.add(place(`${other(side)}Hand`));
    else if (from === "shoulder") {
      const holds = turn.get(chest)!,
        // The joint as it is before the arm lifts it.
        joint = body.at.get(upper)!.clone().sub(body.at.get(top)!).applyQuaternion(turn.get(top)!).add(place(top));
      ends.copy(v(arm.at).multiplyScalar(length(lower) + length(hand)).applyQuaternion(holds)).add(joint);
      const seen = ends.clone().sub(place("hips")).applyQuaternion(turn.get("hips")!.clone().invert()).divideScalar(k);
      ends.add(new T.Vector3(sg * body.room * share(seen.y, seen.z), 0, 0).applyQuaternion(holds));
    }
    // An arm that goes up takes its shoulder along.
    if (body.at.has(`${side}Shoulder`)) {
      const rests = turn.get(top)!,
        level = body.offset.get(upper)!.clone().applyQuaternion(rests).add(place(`${side}Shoulder`)).y;
      set(`${side}Shoulder`, rests.clone().multiply(turned([0, 0, sg * 22 * between((ends.y - level) / (0.45 * k), 0, 1)])));
    }
    const shoulder = place(upper),
      pole = v(arm.elbow ?? [sg * 0.4, -0.6, -0.7]),
      line = ends.clone().sub(shoulder).normalize();
    /** The arm with its elbow `deg` further round, and what that asks of the wrist. */
    const bent = (deg: number) => {
      const { mid, end, out } = reach(shoulder, ends, length(lower), length(hand), pole.clone().applyAxisAngle(line, deg * RAD), STRETCH),
        up = mid.clone().sub(shoulder),
        low = end.clone().sub(mid),
        open = out.clone().negate(),
        fore = forearm(side, low, up, open);
      const wrist =
        arm.wrist ??
        wristOf(
          fore
            .clone()
            .invert()
            .multiply(turnTo(X, new T.Vector3(0, -1, 0), arm.fingers ? v(arm.fingers) : low, v(arm.palm ?? [-sg, 0, 0]))),
          side,
        );
      return { up, open, fore, wrist };
    };
    let best = bent(swing?.[side] ?? 0);
    if (swing) found[side] = swing[side];
    else if (!arm.wrist && strain(best.wrist) > 0) {
      // The elbow gives way before the hand does.
      let least = strain(best.wrist);
      for (let deg = 5; deg <= 90; deg += 5)
        for (const way of [deg, -deg]) {
          const now = bent(way),
            cost = strain(now.wrist) + deg * 0.12;
          if (cost < least) (least = cost), (best = now), (found[side] = way);
        }
    }
    const wrist = possible(best.wrist);
    set(upper, turnTo(X, Z, best.up, best.open));
    set(lower, best.fore.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), wrist.roll * FOREARM * RAD)));
    set(hand, best.fore.clone().multiply(wristTurn(wrist, side)));
    const curl = arm.curl ?? 0.28,
      holds = turn.get(hand)!;
    for (const finger of FINGERS) {
      let sum = 0;
      for (const [i, joint] of JOINTS.entries()) {
        sum += [78, 98, 62][i] * curl;
        set(`${side}${finger}${joint}`, holds.clone().multiply(turned([0, 0, -sg * sum])));
      }
    }
    // At rest the thumb stands off to the side; it comes to the fingers and under the palm as they close.
    for (const [i, joint] of THUMB.entries())
      set(`${side}Thumb${joint}`, holds.clone().multiply(turned([0, sg * [6 + 10 * curl, 12 + 30 * curl, 18 + 52 * curl][i], -sg * [10 + 10 * curl, 14 + 22 * curl, 18 + 30 * curl][i]])));
  }
  for (const bone of HUMANS) if (body.at.has(bone)) place(bone);
  return { turn, at, swing: found };
}

/** How far the hips may still go up before a leg that stands is pulled off its spot, in the metres of the texts; less than
 *  nothing when they are too high already. */
export function headroom(pose: Pose, body: Body) {
  const { shoes, roll } = shoesOf(body),
    about = turned(pose.pelvis),
    hips = v(pose.hips).multiplyScalar(body.k);
  let least = Infinity;
  for (const [side, leg] of [["left", pose.l], ["right", pose.r]] as const) {
    if (leg.ankle) continue;
    const joint = body.offset.get(`${side}UpperLeg`)!.clone().applyQuaternion(about).add(hips),
      ankle = ankleOf(body, side, leg, leg.yaw ?? (side === "left" ? 8 : -8), leg.pitch ?? 0, shoes[side], roll[side]).sub(new T.Vector3(0, body.at.get("hips")!.y, 0)),
      // A leg that stands is not quite straight.
      long = (body.offset.get(`${side}LowerLeg`)!.length() + body.offset.get(`${side}Foot`)!.length()) * 0.996;
    least = Math.min(least, ankle.y + Math.sqrt(Math.max(0, long ** 2 - (ankle.x - joint.x) ** 2 - (ankle.z - joint.z) ** 2)) - joint.y);
  }
  return least / body.k;
}

/** Where the ankle has to be for what the text says of the foot. */
function ankleOf(body: Body, side: Side, leg: Leg, yaw: number, pitch: number, shoe: Shoe, roll: Kept["roll"]["left"]) {
  const { k } = body,
    floor = body.at.get(`${side}Foot`)!.y - shoe.ankle * k,
    way = new T.Vector3();
  if (leg.ankle) return v(leg.ankle).multiplyScalar(k).add(new T.Vector3(0, floor, 0));
  // The toe joint is where the foot stands flat; with the heel up the shoe has rolled from there.
  const { y, z } = roll(pitch),
    [x0, z0] = leg.toe ?? [body.ball[side].x / k, body.ball[side].z / k];
  way.set(-shoe.ball.x, 0, z - shoe.ball.z).applyAxisAngle(new T.Vector3(0, 1, 0), yaw * RAD);
  return new T.Vector3(x0, y, z0).add(way).multiplyScalar(k).add(new T.Vector3(0, floor, 0));
}
