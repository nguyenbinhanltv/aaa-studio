// What a body does in a motion, read off the solved body, so that nobody has to type it and a search finds it.
// words: list
import type { Body, Frame } from "./body";
import type { Motion } from "./clip";
import { SIDES, type Human } from "./human";

export const TAGS = {
  stands: { en: "Standing", vi: "Đứng" },
  goes: { en: "Going", vi: "Đi" },
  runs: { en: "Running", vi: "Chạy" },
  aside: { en: "Sideways", vi: "Sang ngang" },
  turns: { en: "Turning", vi: "Quay người" },
  sits: { en: "Sitting", vi: "Ngồi" },
  floor: { en: "On the floor", vi: "Trên sàn" },
  kneels: { en: "Kneeling", vi: "Quỳ" },
  crouches: { en: "Crouching", vi: "Ngồi xổm" },
  air: { en: "In the air", vi: "Trên không" },
  wall: { en: "Against a wall", vi: "Tựa tường" },
  bows: { en: "Bowing", vi: "Cúi" },
  wide: { en: "Wide stance", vi: "Dạng chân" },
  legUp: { en: "Leg raised", vi: "Giơ chân" },
  handUp: { en: "One hand up", vi: "Giơ một tay" },
  handsUp: { en: "Both hands up", vi: "Giơ hai tay" },
  onHip: { en: "Hand on the hip", vi: "Chống hông" },
  folded: { en: "Arms folded", vi: "Khoanh tay" },
  toFace: { en: "Hand to the face", vi: "Tay chạm mặt" },
  behind: { en: "Hands behind the back", vi: "Tay sau lưng" },
} as const;
export type Tag = keyof typeof TAGS;

/** At how many moments a motion is looked at. */
const LOOKS = 24;
/** Everything it does for a while. */
export function tagsOf(motion: Motion, body: Body): Tag[] {
  const last = motion.frames.length - 1,
    found = new Map<Tag, number>();
  for (let s = 0; s <= LOOKS; s++) for (const tag of at(motion, body, Math.round((last * s) / LOOKS))) found.set(tag, (found.get(tag) ?? 0) + 1);
  const { speed, aside, way, turns } = motion,
    [left, ahead] = way?.[last] ?? [0, 0],
    far = Math.hypot(left, ahead);
  if (speed || aside) found.set(motion.stands.left.some(([from, to]) => to - from > last / 2) ? "goes" : "runs", LOOKS);
  // From a stand into a walk and back: a stride is no wide stance. Who hops or dodges is in the air for a while.
  else if (far > 0.1 * body.k && !found.has("air")) {
    found.set("goes", LOOKS);
    found.delete("wide");
  }
  if (aside || Math.abs(left) > 0.7 * Math.max(0.1 * body.k, far)) found.set("aside", LOOKS);
  if (turns) found.set("turns", LOOKS);
  // Who bends to jump, to land, to sit down or to get up does not bow.
  if (found.has("air") || found.has("sits")) found.delete("bows");
  // What is over in a moment is on the way to something else.
  return (Object.keys(TAGS) as Tag[]).filter((tag) => (found.get(tag) ?? 0) > LOOKS / 8);
}
function at({ frames, sits, down, leans, rests, stands, speed, aside }: Motion, body: Body, i: number): Tag[] {
  const frame: Frame = frames[i],
    { k } = body,
    within = (spans: readonly (readonly [number, number])[]) => spans.some(([a, b]) => i >= a && i <= b),
    place = (bone: Human) => frame.at.get(bone)!.clone().divideScalar(k),
    /** Seen from a bone, in its own axes. */
    seen = (bone: Human, of: Human) => frame.at.get(bone)!.clone().sub(frame.at.get(of)!).applyQuaternion(frame.turn.get(of)!.clone().invert()).divideScalar(k),
    lying = within(down),
    hips = place("hips"),
    neck = place(frame.at.has("neck") ? "neck" : "head"),
    level = Math.min(body.at.get("leftFoot")!.y, body.at.get("rightFoot")!.y) / k,
    on = (side: "left" | "right", part: string) => rests[side].some(({ span: [a, b], on }) => on === part && i >= a && i <= b),
    tags: Tag[] = [],
    kneels = SIDES.filter((side) => {
      const knee = place(`${side}LowerLeg`);
      return lying && knee.y < 0.16 && place(`${side}Foot`).z < knee.z - 0.15;
    }),
    sitting = within(sits) || (lying && !kneels.length),
    feet = SIDES.filter((side) => within(stands[side])),
    up = SIDES.filter((side) => place(`${side}Hand`).y > neck.y + 0.03),
    lean = neck.clone().sub(hips),
    apart = place("leftFoot").sub(place("rightFoot")).setY(0).length();
  if (sitting) tags.push("sits");
  if (lying) tags.push("floor");
  if (kneels.length) tags.push("kneels");
  if (within(leans)) tags.push("wall");
  if (!sitting && !lying && !speed && !aside) {
    if (!feet.length) tags.push("air");
    else if (hips.y < 0.72 * (body.at.get("hips")!.y / k)) tags.push("crouches");
    else tags.push(Math.atan2(lean.z, lean.y) > 0.38 ? "bows" : "stands");
    if (feet.length === 2 && apart > 0.42) tags.push("wide");
    if (SIDES.some((side) => place(`${side}Foot`).y > level + 0.5) && feet.length) tags.push("legUp");
  }
  if (up.length) tags.push(up.length === 2 ? "handsUp" : "handUp");
  if (SIDES.some((side) => on(side, "trunk") && Math.abs(seen(`${side}Hand`, "hips").x) > 0.13 && seen(`${side}Hand`, "hips").y < 0.2)) tags.push("onHip");
  if (SIDES.some((side) => on(side, "arm")) && seen("leftHand", "hips").x < 0.02 && seen("rightHand", "hips").x > -0.02) tags.push("folded");
  if (SIDES.some((side) => on(side, "head"))) tags.push("toFace");
  // Arms that swing back have the hands apart.
  if (SIDES.every((side) => seen(`${side}Hand`, "hips").z < -0.1 && seen(`${side}Hand`, "hips").y < 0.2) && place("leftHand").distanceTo(place("rightHand")) < 0.25 && !lying) tags.push("behind");
  return tags;
}
