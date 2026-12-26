// Close to a part of the figure on stage: where the arms and the feet are as it stands, and from how far away each fills the
// picture. "Close to" in the camera's list and Ctrl+K (camera.closeTo, set up by mount/lab.ts) goes there from the side the
// picture is seen from; the motion check (faultcheck.ts) and an agent also ask from where an arm is seen best.
import * as T from "three";
import { t } from "./lang";
import type { Arms, Feet } from "./subject";

export type Part = "left_arm" | "right_arm" | "feet";
export const PARTS: readonly { id: Part; label: string }[] = [
  { id: "left_arm", label: t("Left arm") },
  { id: "right_arm", label: t("Right arm") },
  { id: "feet", label: t("Feet") },
];

/** Half of the 30° the camera's lens shows. */
const HALF = Math.PI / 12;
const at = (b: T.Object3D) => new T.Vector3().setFromMatrixPosition(b.matrixWorld);

/** Where that part is on a figure with these arms and feet, and how far from it the camera stands; null: it has none, or
 *  there is no such part (a command is given any word). */
export function partView(part: Part, of: { arms(): Arms | null; feet(): Feet | null }): { point: T.Vector3; far: number } | null {
  if (part === "feet") {
    const feet = of.feet();
    return feet && feetView(feet);
  }
  if (part !== "left_arm" && part !== "right_arm") return null;
  const arms = of.arms();
  if (!arms) return null;
  const { point, far } = armView(arms, part === "left_arm" ? 0 : 1);
  return { point, far };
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

/** From where an arm is seen best as it stands: square to the forearm and to the hand, from the side of the body the hand
 *  is on, and sooner from the front, since long hair hides much from behind. `round` and `up` (radians), and how far away
 *  for the arm to fill the picture. */
export function armView({ torso, sides }: Arms, side: 0 | 1) {
  const { upper, lower, hand, finger } = sides[side];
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
