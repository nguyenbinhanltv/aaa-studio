// Solves a written pose on a body: from where the hips, hands and feet are to the turn of every bone. The body's own lengths
// count, so a hand that is told to lie on the knee lies on this knee, and a foot stands on the floor whatever the leg is.
import * as T from "three";
import type { Body, Frame } from "./body";
import { alike, closedAs, fingersOf, type Closed } from "./fingers";
import { HUMANS, SIDES, type Human, type Side } from "./human";
import { rollOf, shoeOf, toesOver, type Shoe } from "./shoe";
import { held, layOn, type Grip } from "./touch";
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
/** From one wrist towards another. */
const partWay = (a: Wrist, b: Wrist, share: number): Wrist => {
  const to = (x: number, y: number) => x + (y - x) * share;
  return { roll: to(a.roll, b.roll), bend: [to(a.bend[0], b.bend[0]), to(a.bend[1], b.bend[1])] };
};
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

/** A body as it is put together. A bone is turned after the one it hangs on, so its joint is where it will be. */
export class Standing implements Frame {
  readonly turn = new Map<Human, T.Quaternion>();
  readonly at = new Map<Human, T.Vector3>();
  /** The bone that carries the shoulders, and the one the texts call the chest. */
  readonly top: Human;
  readonly chest: Human;
  constructor(readonly body: Body) {
    this.top = body.up.get("neck") ?? body.up.get("head")!;
    this.chest = body.at.has("chest") ? "chest" : this.top;
  }
  set(bone: Human, q: T.Quaternion) {
    if (this.body.at.has(bone)) (this.place(bone), this.turn.set(bone, q));
  }
  place(bone: Human): T.Vector3 {
    let is = this.at.get(bone);
    if (!is) {
      const up = this.body.up.get(bone)!;
      this.at.set(bone, (is = this.body.offset.get(bone)!.clone().applyQuaternion(this.turn.get(up)!).add(this.at.get(up)!)));
    }
    return is;
  }
  /** From the joint before it. */
  length(bone: Human) {
    return this.body.offset.get(bone)!.length();
  }
}

/** Trunk and legs. The arms come after them, since a hand may rest on a knee. */
export function stand(pose: Omit<Pose, "L" | "R">, body: Body): Standing {
  const on = new Standing(body),
    { turn } = on;
  on.at.set("hips", v(pose.hips).multiplyScalar(body.k).add(new T.Vector3(0, body.at.get("hips")!.y, 0)));
  turn.set("hips", turned(pose.pelvis));
  // What the text says of the chest and the head goes over all the bones there are between.
  const along = (bones: Human[], shares: number[], whole: T.Quaternion, from: Human) => {
    const own = bones.map((b, i) => ({ b, s: shares[i] })).filter(({ b }) => body.at.has(b)),
      sum = own.reduce((n, { s }) => n + s, 0);
    let last = from;
    for (const { b, s } of own) (on.set(b, turn.get(last)!.clone().multiply(part(whole, s / sum))), (last = b));
  };
  along(["spine", "chest", "upperChest"], [0.3, 0.35, 0.35], turned(pose.chest), "hips");
  along(["neck", "head"], [0.4, 0.6], turned(pose.head), on.top);

  for (const [side, leg] of [["left", pose.l], ["right", pose.r]] as const) {
    const sg = side === "left" ? 1 : -1,
      hip = on.place(`${side}UpperLeg`),
      goal = ankleOf(body, side, leg);
    const { mid, end, out } = reach(hip, goal, on.length(`${side}LowerLeg`), on.length(`${side}Foot`), v(leg.knee ?? [sg * 0.12, 0, 1]), 0.9995);
    const thigh = mid.clone().sub(hip),
      shin = end.clone().sub(mid),
      behind = out.clone().negate(),
      DOWN = new T.Vector3(0, -1, 0),
      BACK = new T.Vector3(0, 0, -1);
    on.set(`${side}UpperLeg`, turnTo(DOWN, BACK, thigh, behind));
    on.set(`${side}LowerLeg`, turnTo(DOWN, BACK, shin, thigh.clone().cross(behind).cross(shin)));
    const [foot, toes] = shoeTurns(body, side, leg);
    on.set(`${side}Foot`, foot);
    on.set(`${side}Toes`, toes);
  }
  return on;
}

// ---- The arms --------------------------------------------------------------------------------------------------------
/** The shoulder's joint as it is before the arm lifts it: a free hand hangs from there. */
export function hangsFrom(on: Standing, side: Side) {
  const { at } = on.body;
  return at.get(`${side}UpperArm`)!.clone().sub(at.get(on.top)!).applyQuaternion(on.turn.get(on.top)!).add(on.place(on.top));
}
/** Where a hand is that hangs or swings, by its place in lengths of the arm. `free`: how much of the room for the clothes it
 *  takes, 0 to 1; by itself as much as it needs there. */
export function hanging(on: Standing, side: Side, at: T.Vector3, free = needs(on, side, at)) {
  return swings(on, side, at).add(new T.Vector3((side === "left" ? 1 : -1) * on.body.room * free, 0, 0).applyQuaternion(on.turn.get(on.chest)!));
}
const swings = (on: Standing, side: Side, at: T.Vector3) =>
  at.clone().multiplyScalar(on.length(`${side}LowerArm`) + on.length(`${side}Hand`)).applyQuaternion(on.turn.get(on.chest)!).add(hangsFrom(on, side));
/** How much of the room for the clothes a hand needs there. */
export function needs(on: Standing, side: Side, at: T.Vector3) {
  const seen = swings(on, side, at).sub(on.place("hips")).applyQuaternion(on.turn.get("hips")!.clone().invert()).divideScalar(on.body.k);
  return share(seen.y, seen.z);
}
/** What a hand is held by that does not hang: where that is, and its turn. The trunk and the head take the hand along as they
 *  turn; a knee and the other hand only as they move. */
export function holder(on: Standing, side: Side, from: Arm["from"] = "floor") {
  const bone = from === "leftKnee" ? "leftLowerLeg" : from === "rightKnee" ? "rightLowerLeg" : from === "otherHand" ? (`${other(side)}Hand` as const) : from === "chest" || from === "shoulder" ? on.chest : from;
  if (bone === "floor") return { place: new T.Vector3(), turn: new T.Quaternion() };
  return { place: on.place(bone), turn: bone === "hips" || bone === "head" || bone === on.chest ? on.turn.get(bone)! : new T.Quaternion() };
}
/** Where a text puts the wrist. */
export function wristAt(on: Standing, side: Side, arm: Arm) {
  if (arm.from === "shoulder") return hanging(on, side, v(arm.at));
  const { place, turn } = holder(on, side, arm.from),
    at = v(arm.at).multiplyScalar(on.body.k);
  if (arm.behind === "near") at.z -= behindHips(on.body, at);
  return at.applyQuaternion(turn).add(place);
}
/** How far the back and the clothes reach behind the hips where a hand is laid on them, whose fingers point down a little: metres. */
function behindHips(body: Body, { x, y }: T.Vector3) {
  const hips = body.at.get("hips")!,
    near = body.clothes.filter(({ at }) => at.z < hips.z && Math.abs(at.x - hips.x - x / 2) < 0.09 * body.k && Math.abs(at.y - hips.y - y + 0.03 * body.k) < 0.07 * body.k);
  return Math.max(0, ...near.map(({ at }) => hips.z - at.z));
}

/** How an arm goes to its place. */
export interface Bent {
  elbow: T.Vector3;
  /** How the hand is held against its forearm, or how it lies in space when the forearm lies along `low`. With both, `much` of
   *  the second. */
  wrist?: Wrist;
  hand?(low: T.Vector3): T.Quaternion;
  much?: number;
  closed?: Closed;
  /** The shoulder, over what the arm asks of it: up and to the front, degrees. */
  lift?: Arm["lift"];
  /** How the shoulder lies against the trunk, where that is known already. */
  shoulder?: T.Quaternion;
}
/** What a text says of that. */
export function bentAs(side: Side, arm: Arm): Bent {
  const sg = side === "left" ? 1 : -1,
    elbow = v(arm.elbow ?? [sg * 0.4, -0.6, -0.7]);
  const also = { closed: closedAs(arm), lift: arm.lift };
  if (arm.wrist) return { elbow, wrist: arm.wrist, ...also };
  const hand = (low: T.Vector3) => turnTo(new T.Vector3(sg, 0, 0), new T.Vector3(0, -1, 0), arm.fingers ? v(arm.fingers) : low, v(arm.palm ?? [-sg, 0, 0]));
  return { elbow, hand, ...also };
}

const OF_ARM = Object.fromEntries(SIDES.map((side) => [side, HUMANS.filter((bone) => bone.startsWith(side) && !/Leg|Foot|Toes/.test(bone))])) as Record<Side, Human[]>;
/** Puts an arm to its place `ends`. `swing`: how far the elbow goes round the line from the shoulder to the wrist, away from
 *  where it is pointed, degrees; without it the arm looks for the first place that is easy on the wrist. Gives back what
 *  became of elbow and wrist. */
export function reachOut(on: Standing, side: Side, ends: T.Vector3, bent: Bent, swing?: number) {
  const { body, turn } = on,
    sg = side === "left" ? 1 : -1,
    upper: Human = `${side}UpperArm`,
    lower: Human = `${side}LowerArm`,
    hand: Human = `${side}Hand`;
  // It may have been somewhere else before.
  for (const bone of OF_ARM[side]) on.at.delete(bone);
  // An arm that goes up takes its shoulder along.
  if (bent.shoulder) on.set(`${side}Shoulder`, turn.get(on.top)!.clone().multiply(bent.shoulder));
  else if (body.at.has(`${side}Shoulder`)) {
    const rests = turn.get(on.top)!,
      level = body.offset.get(upper)!.clone().applyQuaternion(rests).add(on.place(`${side}Shoulder`)).y;
    const [up, front] = bent.lift ?? [0, 0];
    on.set(`${side}Shoulder`, rests.clone().multiply(turned([0, -sg * front, sg * (up + 22 * between((ends.y - level) / (0.45 * body.k), 0, 1))])));
  }
  const shoulder = on.place(upper),
    line = ends.clone().sub(shoulder).normalize();
  /** The arm with its elbow `deg` further round, and what that asks of the wrist. */
  const at = (deg: number) => {
    const { mid, end, out } = reach(shoulder, ends, on.length(lower), on.length(hand), bent.elbow.clone().applyAxisAngle(line, deg * RAD), STRETCH),
      up = mid.clone().sub(shoulder),
      low = end.clone().sub(mid),
      open = out.clone().negate(),
      fore = forearm(side, low, up, open),
      lies = bent.hand && wristOf(fore.clone().invert().multiply(bent.hand(low)), side);
    return { up, open, out, fore, wrist: lies && bent.wrist ? partWay(bent.wrist, lies, bent.much ?? 1) : (lies ?? bent.wrist!) };
  };
  let best = at(swing ?? 0),
    found = swing ?? 0;
  if (swing === undefined && bent.hand && strain(best.wrist) > 0) {
    // The elbow gives way before the hand does.
    let least = strain(best.wrist);
    for (let deg = 5; deg <= 90; deg += 5)
      for (const way of [deg, -deg]) {
        const now = at(way),
          cost = strain(now.wrist) + deg * 0.12;
        if (cost < least) (least = cost), (best = now), (found = way);
      }
  }
  const wrist = possible(best.wrist);
  on.set(upper, turnTo(new T.Vector3(sg, 0, 0), new T.Vector3(0, 0, 1), best.up, best.open));
  on.set(lower, best.fore.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), wrist.roll * FOREARM * RAD)));
  on.set(hand, best.fore.clone().multiply(wristTurn(wrist, side)));
  const holds = turn.get(hand)!;
  for (const [bone, closes] of fingersOf(side, bent.closed ?? closedAs({}))) on.set(bone, holds.clone().multiply(closes));
  return { swing: found, out: best.out, wrist };
}
/** What the solver found for an arm: how far its elbow goes round, by reachOut(), and how its hand lies on what it touches. */
export interface Found {
  swing: number;
  grip?: Grip;
}
interface Armed extends Found, ReturnType<typeof reachOut> {
  closed: Closed;
  lift?: Arm["lift"];
}
/** Both arms of a pose on a trunk and legs that stand. `found`: from a moment solved before, so that the elbows of one motion do
 *  not look for their place anew in every frame, and a hand stays on its spot. */
export function armsOn(on: Standing, pose: Pick<Pose, "L" | "R">, found?: Record<Side, Found>): Record<Side, Armed> {
  const out = {} as Record<Side, Armed>;
  // A hand that holds on to the other one, or lies on that arm, comes after it.
  const after = ({ from, rest }: Arm) => +(from === "otherHand" || rest === "arm" || rest === "hand");
  const arms = ([["left", pose.L], ["right", pose.R]] as [Side, Arm][]).sort(([, a], [, b]) => after(a) - after(b));
  for (const [side, arm] of arms) {
    const was = found?.[side],
      bent = bentAs(side, arm);
    out[side] = was?.grip ? holds(on, side, bent, was.grip, was.swing) : { ...reachOut(on, side, wristAt(on, side, arm), bent, was?.swing), closed: closedAs(arm), lift: arm.lift };
  }
  whole(on);
  for (const [side, arm] of arms) if (arm.rest && !found?.[side].grip) out[side] = lays(on, side, arm, arm.rest);
  return out;
}
/** The arm of a hand that stays where it lies. */
export function holds(on: Standing, side: Side, { elbow, lift }: Pick<Bent, "elbow" | "lift">, grip: Grip, swing?: number): Armed {
  const { ends, turn } = held(on, grip),
    closed = alike(grip.curl);
  return { ...reachOut(on, side, ends, { elbow, hand: () => turn, closed, lift }, swing), closed, lift, grip };
}
/** Lays a hand down: about where the text says, then as the wrist lets it. */
function lays(on: Standing, side: Side, arm: Arm, part: NonNullable<Arm["rest"]>): Armed {
  const bent = bentAs(side, arm),
    hand: Human = `${side}Hand`,
    lay = (curl: number, leans: boolean) => layOn(on.body, whole(on), side, part, on.place(hand), on.turn.get(hand)!, curl, leans);
  let is = holds(on, side, bent, lay(arm.curl ?? 0.28, true));
  is = holds(on, side, bent, lay(is.grip!.curl, false), is.swing);
  whole(on);
  return is;
}
/** Every joint that nothing hangs on has its place too. */
function whole(on: Standing): Standing {
  for (const bone of HUMANS) if (on.body.at.has(bone)) on.place(bone);
  return on;
}

export function solve(pose: Pose, body: Body, found?: Record<Side, Found>): Frame & { found: Record<Side, Found> } {
  const on = stand(pose, body),
    is = armsOn(on, pose, found),
    { turn, at } = whole(on);
  return { turn, at, found: is };
}

/** How far the hips may still go up before a leg that stands is pulled off its spot, in the metres of the texts; less than
 *  nothing when they are too high already. `stands`: which one does, where the pose has both by their ankles. */
export function headroom(pose: Omit<Pose, "L" | "R">, body: Body, stands?: Record<Side, boolean>) {
  const about = turned(pose.pelvis),
    hips = v(pose.hips).multiplyScalar(body.k);
  let least = Infinity;
  for (const [side, leg] of [["left", pose.l], ["right", pose.r]] as const) {
    if (stands ? !stands[side] : leg.ankle) continue;
    const joint = body.offset.get(`${side}UpperLeg`)!.clone().applyQuaternion(about).add(hips),
      ankle = ankleOf(body, side, leg).sub(new T.Vector3(0, body.at.get("hips")!.y, 0)),
      // A leg that stands is not quite straight.
      long = (body.offset.get(`${side}LowerLeg`)!.length() + body.offset.get(`${side}Foot`)!.length()) * 0.996;
    least = Math.min(least, ankle.y + Math.sqrt(Math.max(0, long ** 2 - (ankle.x - joint.x) ** 2 - (ankle.z - joint.z) ** 2)) - joint.y);
  }
  return least / body.k;
}

/** How foot and toes are turned. Toes of a foot that lies are straight. */
export function shoeTurns(body: Body, side: Side, { yaw = side === "left" ? 8 : -8, pitch = 0, tip = 0, toes, lies }: Leg) {
  const over = side === "left" ? -tip : tip;
  return [pitch, toes ?? (lies ? pitch : toesOver(shoesOf(body).shoes[side], pitch))].map((is) => turned([is, yaw, over]));
}
/** Where the ankle has to be for what the text says of the foot. */
export function ankleOf(body: Body, side: Side, leg: Leg) {
  const { k } = body,
    { shoes, roll } = shoesOf(body),
    shoe = shoes[side],
    yaw = leg.yaw ?? (side === "left" ? 8 : -8),
    floor = body.at.get(`${side}Foot`)!.y - shoe.ankle * k,
    way = new T.Vector3();
  if (leg.ankle) return v(leg.ankle).multiplyScalar(k).add(new T.Vector3(0, floor, 0));
  // The toe joint is where the foot stands flat; with the heel up the shoe has rolled from there.
  const { y, z } = roll[side](leg.pitch ?? 0),
    [x0, z0] = leg.toe ?? [body.ball[side].x / k, body.ball[side].z / k];
  way.set(-shoe.ball.x, 0, z - shoe.ball.z).applyAxisAngle(new T.Vector3(0, 1, 0), yaw * RAD);
  return new T.Vector3(x0, y, z0).add(way).multiplyScalar(k).add(new T.Vector3(0, floor, 0));
}
