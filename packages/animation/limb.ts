// Two bones brought to a place with the least turn that does it. So a leg or an arm that needs no correction stays exactly as it
// was recorded, and one that needs some keeps its own twist and the side its joint bends to.
import * as T from "three";
import type { Human, Side } from "./human";
import { forearm, wristOf, type Standing } from "./solve";

/** Which limb it is, the way it lies in the T-pose, and where its middle joint goes when it bends there. */
export interface Limb {
  bones: readonly [upper: Human, lower: Human, end: Human];
  opens: T.Vector3;
}
const FRONT = new T.Vector3(0, 0, 1);
export const legOf = (side: Side): Limb => ({ bones: [`${side}UpperLeg`, `${side}LowerLeg`, `${side}Foot`], opens: FRONT });
/** An elbow goes to the back: with the palms down a forearm bends to the front. */
export const armOf = (side: Side): Limb => ({ bones: [`${side}UpperArm`, `${side}LowerArm`, `${side}Hand`], opens: FRONT.clone().negate() });

/** Under this share of its length a middle joint stands out too little to say to which side; from the second on it does. */
const [STRAIGHT, BENT] = [0.03, 0.12];
/** How a limb is bent as it stands: where its joints are, and to which side the middle one goes, seen from the line between the
 *  ends. A limb that is almost straight says it by its twist, so the side never comes by chance. */
export function bentOf(on: Standing, { bones: [upper, lower, end], opens }: Limb) {
  const from = on.place(upper).clone(),
    mid = on.place(lower).clone(),
    to = on.place(end).clone(),
    line = to.clone().sub(from).normalize(),
    out = mid.clone().sub(from).projectOnPlane(line),
    sure = T.MathUtils.smoothstep(out.length() / from.distanceTo(mid), STRAIGHT, BENT),
    twist = opens.clone().applyQuaternion(on.turn.get(upper)!).projectOnPlane(line).normalize();
  return { from, mid, to, side: out.normalize().multiplyScalar(sure).addScaledVector(twist, 1 - sure).normalize() };
}
/** Brings the end of the limb to `goal`, or as near as it reaches. `most`: the share of its length that it may be stretched to.
 *  What hangs on its end keeps its turn. */
export function bringTo(on: Standing, limb: Limb, goal: T.Vector3, most: number, pin?: { pole?: T.Vector3 }) {
  const {
      bones: [upper, lower, end],
    } = limb,
    { from, mid, to, side } = bentOf(on, limb),
    a = on.length(lower),
    b = on.length(end),
    line = goal.clone().sub(from),
    far = T.MathUtils.clamp(line.length(), Math.abs(a - b) + (pin ? 1e-7 : 0.02 * a), (a + b) * most);
  if (pin && line.lengthSq() < 1e-16) {
    line.copy(to).sub(from);
    if (line.lengthSq() < 1e-16) line.copy(mid).sub(from);
  }
  line.normalize();
  // The side goes along as the line turns.
  const out = side.applyQuaternion(new T.Quaternion().setFromUnitVectors(to.clone().sub(from).normalize(), line)).projectOnPlane(line).normalize();
  if (pin) {
    const aim = pin.pole?.clone().sub(from).projectOnPlane(line);
    if (aim && aim.lengthSq() > 1e-12) out.copy(aim).normalize();
    else if (out.lengthSq() < 1e-12) out.set(Math.abs(line.x) < 0.9 ? 1 : 0, 0, Math.abs(line.x) < 0.9 ? 0 : 1).projectOnPlane(line).normalize();
  }
  const cos = (a * a + far * far - b * b) / (2 * a * far),
    knee = from.clone().addScaledVector(line, a * cos).addScaledVector(out, a * Math.sqrt(Math.max(0, 1 - cos * cos))),
    ends = from.clone().addScaledVector(line, far),
    way = (x: T.Vector3, y: T.Vector3) => y.clone().sub(x).normalize(),
    by = (was: T.Vector3, is: T.Vector3) => new T.Quaternion().setFromUnitVectors(was, is);
  on.turn.set(upper, by(way(from, mid), way(from, knee)).multiply(on.turn.get(upper)!));
  on.turn.set(lower, by(way(mid, to), way(knee, ends)).multiply(on.turn.get(lower)!));
  on.at.set(lower, knee);
  on.at.set(end, ends);
}

/** How a hand is turned against its forearm, and the forearm against the way its elbow bends. A straight arm has no side where it
 *  is open but the one its upper arm is turned to. */
export function wristIn(side: Side, [shoulder, elbow, hand]: readonly T.Vector3[], turn: (bone: Human) => T.Quaternion) {
  const up = elbow.clone().sub(shoulder),
    low = hand.clone().sub(elbow),
    open = up.angleTo(low) > 0.06 ? low.clone().normalize().sub(up.clone().normalize()) : FRONT.clone().applyQuaternion(turn(`${side}UpperArm`)),
    fore = forearm(side, low, up, open),
    back = fore.clone().invert();
  return { fore, wrist: wristOf(back.clone().multiply(turn(`${side}Hand`)), side), own: wristOf(back.multiply(turn(`${side}LowerArm`)), side) };
}

/** Where two straight pieces are nearest to each other: a place on each. */
export function nearest(a: { from: T.Vector3; to: T.Vector3 }, b: { from: T.Vector3; to: T.Vector3 }): [T.Vector3, T.Vector3] {
  const A = a.to.clone().sub(a.from),
    B = b.to.clone().sub(b.from),
    between = a.from.clone().sub(b.from),
    aa = A.lengthSq(),
    bb = B.lengthSq(),
    ab = A.dot(B),
    f = B.dot(between),
    c = A.dot(between),
    whole = aa * bb - ab * ab,
    clamp = (x: number) => Math.max(0, Math.min(1, x));
  let s = whole > 1e-12 ? clamp((ab * f - c * bb) / whole) : 0,
    t = (ab * s + f) / bb;
  if (t < 0 || t > 1) (t = clamp(t)), (s = clamp((ab * t - c) / aa));
  return [a.from.clone().addScaledVector(A, s), b.from.clone().addScaledVector(B, t)];
}
/** Shin and shoe of a leg, and where they are in each other. `place`: where a joint is, `ball`: the toe joint, which not every
 *  skeleton has. */
export function piecesOf(thick: { shin: number; shoe: number }, knee: T.Vector3, ankle: T.Vector3, ball: T.Vector3) {
  return [
    { from: knee.clone().lerp(ankle, 0.1), to: ankle, thick: thick.shin },
    { from: ankle, to: ball, thick: thick.shoe },
  ];
}
/** How deep the one leg is in the other, metres, and the way from the right one to the left one there. */
export function tangled(left: ReturnType<typeof piecesOf>, right: ReturnType<typeof piecesOf>) {
  let deep = -Infinity;
  const way = new T.Vector3();
  for (const a of left)
    for (const b of right) {
      const [p, q] = nearest(a, b),
        now = a.thick + b.thick - p.distanceTo(q);
      if (now > deep) (deep = now), way.copy(p).sub(q);
    }
  return { deep, way };
}
