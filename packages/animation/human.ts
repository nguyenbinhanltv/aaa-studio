// The bones of a person, by the names of the VRM standard (three-vrm uses the same), parent first. Every text of the Motion
// library is solved on these; a file with other names is mapped to them before it comes here.
export const SIDES = ["left", "right"] as const;
export type Side = (typeof SIDES)[number];

const TRUNK = ["hips", "spine", "chest", "upperChest", "neck", "head"] as const;
const LIMBS = [
  ["Shoulder", "upperChest"],
  ["UpperArm", "Shoulder"],
  ["LowerArm", "UpperArm"],
  ["Hand", "LowerArm"],
  ["UpperLeg", "hips"],
  ["LowerLeg", "UpperLeg"],
  ["Foot", "LowerLeg"],
  ["Toes", "Foot"],
] as const;
/** The four fingers bend alike; the thumb has names of its own. */
export const FINGERS = ["Index", "Middle", "Ring", "Little"] as const;
export const JOINTS = ["Proximal", "Intermediate", "Distal"] as const;
export const THUMB = ["Metacarpal", "Proximal", "Distal"] as const;

export type Limb = (typeof LIMBS)[number][0];
export type Human =
  | (typeof TRUNK)[number]
  | `${Side}${Limb}`
  | `${Side}${(typeof FINGERS)[number]}${(typeof JOINTS)[number]}`
  | `${Side}Thumb${(typeof THUMB)[number]}`;

const parents = new Map<Human, Human | null>(TRUNK.map((bone, i) => [bone, i ? TRUNK[i - 1] : null]));
for (const side of SIDES) {
  for (const [limb, up] of LIMBS) parents.set(`${side}${limb}`, up === "hips" || up === "upperChest" ? up : `${side}${up}`);
  for (const [i, joint] of THUMB.entries()) parents.set(`${side}Thumb${joint}`, i ? `${side}Thumb${THUMB[i - 1]}` : `${side}Hand`);
  for (const finger of FINGERS)
    for (const [i, joint] of JOINTS.entries()) parents.set(`${side}${finger}${joint}`, i ? `${side}${finger}${JOINTS[i - 1]}` : `${side}Hand`);
}
/** Every bone after the one it hangs on. */
export const HUMANS: readonly Human[] = [...parents.keys()];

/** The nearest bone above that this body has: not every skeleton has an upper chest, shoulders or toes. */
export function above(bone: Human, has: (bone: Human) => boolean): Human | null {
  let up = parents.get(bone)!;
  while (up && !has(up)) up = parents.get(up)!;
  return up;
}
