// Close to a part of the figure on stage: where the arms, the hands and the feet are as it stands, and from how far away each
// fills the picture. "Close to" in the camera's list and Ctrl+K (camera.closeTo, set up by mount/lab.ts) goes there from the
// side the picture is seen from; the motion check (faultcheck.ts) and an agent also ask from where an arm or a hand is seen
// best.
import * as T from "three";
import type { Arms } from "../../packages/animation/arms";
import { t } from "./lang";
import type { Feet } from "./subject";

export type Part = "left_arm" | "right_arm" | "left_hand" | "right_hand" | "feet";
export const PARTS: readonly { id: Part; label: string }[] = [
  { id: "left_arm", label: t("Left arm") },
  { id: "right_arm", label: t("Right arm") },
  { id: "left_hand", label: t("Left hand") },
  { id: "right_hand", label: t("Right hand") },
  { id: "feet", label: t("Feet") },
];

/** Half of the 30° the camera's lens shows. */
const HALF = Math.PI / 12;
/** How far down a direction may point for the camera to stand there (its -0.35 rad). */
const LOWEST = -0.34;
const at = (b: T.Object3D) => new T.Vector3().setFromMatrixPosition(b.matrixWorld);

/** Where a part is, how far from it the camera stands, and from where it is seen best: `round` from +z and `up` (radians). */
export interface PartView {
  point: T.Vector3;
  far: number;
  round?: number;
  up?: number;
}
const SEEN: Partial<Record<Part, [typeof armView, 0 | 1]>> = { left_arm: [armView, 0], right_arm: [armView, 1], left_hand: [handView, 0], right_hand: [handView, 1] };
/** That part of a figure with these arms and feet; null: it has none, or there is no such part (a command is given any
 *  word). The feet are seen as well from every side. */
export function partView(part: Part, of: { arms(): Arms | null; feet(): Feet | null }): PartView | null {
  if (part === "feet") {
    const feet = of.feet();
    return feet && feetView(feet);
  }
  const [view, side] = (Object.hasOwn(SEEN, part) && SEEN[part]) || [];
  const arms = view && of.arms();
  return arms ? view!(arms, side!) : null;
}

/** Both feet with the room a step takes under the hips, so that a walk on the spot stays in the picture from every side:
 *  0.6 of the leg round and 0.3 up (harbour's walk goes 0.58 and 0.24). A foot that is further away now, in a kick, is in
 *  it too. */
function feetView(feet: Feet) {
  for (const [ankle] of feet) ankle.updateWorldMatrix(true, true);
  const [left, right] = feet,
    over = new Set<T.Object3D>();
  left[0].traverseAncestors((b) => over.add(b));
  let hips: T.Object3D = right[0],
    leg = 0;
  for (; hips.parent && !over.has(hips); hips = hips.parent) leg += at(hips).distanceTo(at(hips.parent));
  const now = feet.flat().map(at),
    low = Math.min(...now.map((p) => p.y)),
    { x, z } = at(hips),
    room = new T.Box3(new T.Vector3(x - 0.6 * leg, low, z - 0.6 * leg), new T.Vector3(x + 0.6 * leg, low + 0.3 * leg, z + 0.6 * leg)),
    point = room.union(new T.Box3().setFromPoints(now)).getCenter(new T.Vector3());
  return { point, far: Math.max(0.6 * leg, ...now.map((p) => p.distanceTo(point))) / Math.sin(HALF) };
}

/** Away from the body, where something of an arm is, and to the front, both level: long hair hides much from behind. */
function outward({ torso, sides }: Arms, point: T.Vector3) {
  return {
    out: point.clone().sub(at(torso.at(-2)!)).setY(0).normalize(),
    front: at(sides[0].upper).sub(at(sides[1].upper)).cross(torso[0].up).setY(0).normalize(),
  };
}

/** From where an arm is seen best as it stands: square to the forearm and to the hand, from the side of the body the hand
 *  is on, and sooner from the front; and how far away for the arm to fill the picture. */
export function armView(arms: Arms, side: 0 | 1) {
  const { upper, lower, hand, finger } = arms.sides[side];
  arms.torso[0].updateWorldMatrix(true, true);
  const elbow = at(lower),
    wrist = at(hand),
    palm = finger ? at(finger) : wrist,
    fore = wrist.clone().sub(elbow),
    fold = palm.clone().sub(wrist),
    long = at(upper).distanceTo(elbow) + fore.length() + fold.length(),
    { out, front } = outward(arms, palm),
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

/** From where a hand is seen best as it stands: square to its palm, on the side of it that looks away from the body, and
 *  not from further below than the camera goes. Its fingers say how it lies; a hand without them is as it was at rest,
 *  where the forearm points along it and the palm looks down, or at the thigh. */
function handView(arms: Arms, side: 0 | 1) {
  const { lower, hand, finger, index, little } = arms.sides[side],
    { skeleton } = arms.skins[0],
    rest = (b: T.Object3D) => skeleton.boneInverses[skeleton.bones.indexOf(b as T.Bone)].clone().invert(),
    restAt = (b: T.Object3D) => new T.Vector3().setFromMatrixPosition(rest(b));
  arms.torso[0].updateWorldMatrix(true, true);
  const wrist = at(hand),
    /** A direction of the figure at rest, as the hand carries it now. */
    now = (v: T.Vector3) => v.transformDirection(rest(hand).invert()).transformDirection(hand.matrixWorld),
    fore = restAt(hand).sub(restAt(lower)).normalize(),
    knuckle = finger ?? index,
    along = knuckle ? at(knuckle).sub(wrist) : now(fore.clone()),
    // An open hand is twice as long as its palm, and three quarters of the forearm.
    long = knuckle ? along.length() * 2.1 : at(lower).distanceTo(wrist) * 0.75;
  let square: T.Vector3;
  if (index && little) square = at(index).sub(wrist).cross(at(little).sub(wrist)).normalize();
  else {
    const spine = restAt(arms.torso.at(-1)!).sub(restAt(arms.torso[0])).normalize(),
      across = restAt(arms.sides[0].upper).sub(restAt(arms.sides[1].upper)).normalize(),
      over = Math.abs(spine.dot(fore)) < 0.95 ? spine : across;
    square = now(over.addScaledVector(fore, -over.dot(fore)).normalize());
  }
  const point = wrist.addScaledVector(along.normalize(), long / 2),
    { out, front } = outward(arms, point),
    good = (v: T.Vector3) => (v.y < LOWEST ? -9 : v.dot(out) + v.dot(front) / 2),
    other = square.clone().negate(),
    from = good(other) > good(square) ? other : square;
  // From right above, or nearly: with the front of the figure at the lower edge.
  if (Math.hypot(from.x, from.z) < 0.1) from.copy(front).multiplyScalar(1e-3).setY(1);
  return { point, round: Math.atan2(from.x, from.z), up: Math.atan2(from.y, Math.hypot(from.x, from.z)), far: (long * 0.62) / Math.sin(HALF) };
}
