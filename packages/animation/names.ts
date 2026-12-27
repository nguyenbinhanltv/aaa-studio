// Which bone of a file is which bone of a person. One table for every program: the VRM standard, VRoid, Mixamo, Unreal's
// mannequin, 3ds Max, Reallusion and Blender. three.js drops dots and colons from names, so they are read without them.
import type * as T from "three";
import { FINGERS, JOINTS, SIDES, THUMB, type Human, type Limb, type Side } from "./human";

/** What a program writes before each name. */
const BEFORE = /^(.*[:|])?(mixamorig\d*:?|J_Bip_(C_)?|Bip0*1(?=[ _])|CC_Base_|DEF[-_])?[ _]*/i;
/** What files call the bones of a side, and those in the middle, in small letters without signs. */
const LIMBS: Record<Limb, string[]> = {
  Shoulder: ["shoulder", "clavicle", "collar", "collarbone"],
  UpperArm: ["upperarm", "uparm", "arm"],
  LowerArm: ["lowerarm", "lowarm", "forearm", "elbow"],
  Hand: ["hand", "wrist"],
  UpperLeg: ["upperleg", "upleg", "thigh", "hip"],
  LowerLeg: ["lowerleg", "lowleg", "leg", "calf", "shin", "knee"],
  Foot: ["foot", "ankle"],
  Toes: ["toes", "toe", "toebase", "toe0", "ball"],
};
const MIDDLE: Partial<Record<Human, string[]>> = {
  hips: ["hips", "hip", "pelvis"],
  spine: ["spine"],
  chest: ["chest"],
  upperChest: ["upperchest"],
  neck: ["neck", "neck1", "neck01", "necktwist01"],
  head: ["head"],
};
const known = (table: Record<string, string[]>) => new Map(Object.entries(table).flatMap(([bone, names]) => names.map((name) => [name, bone] as const)));
const LIMB = known(LIMBS) as Map<string, Limb>,
  TRUNK = known(MIDDLE) as Map<string, Human>;
const FINGER: Record<string, "Thumb" | (typeof FINGERS)[number]> = { thumb: "Thumb", index: "Index", middle: "Middle", mid: "Middle", ring: "Ring", little: "Little", pinky: "Little" };

/** The side a name says, and what is left of it: LeftArm, arm_l, arm.L, armL, L_Arm. */
function sideOf(name: string): { side: Side | null; rest: string } {
  const at = /^(left|right)(.+)$/i.exec(name) ?? /^([lr])[ _.-](.+)$/i.exec(name);
  if (at) return { side: /^l/i.test(at[1]) ? "left" : "right", rest: at[2] };
  const end = /^(.+)[ _.-](left|right|l|r)$/i.exec(name) ?? /^(.*[a-z0-9])([LR]|Left|Right)$/.exec(name);
  return end ? { side: /^l/i.test(end[2]) ? "left" : "right", rest: end[1] } : { side: null, rest: name };
}
/** The bone of a person that a name means. A thumb of a VRM 0.x is told by its neighbours only: humansOf() sees to that. */
function humanOf(raw: string): Human | null {
  const { side, rest } = sideOf(raw.replace(BEFORE, "")),
    name = rest.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!side) return TRUNK.get(name) ?? null;
  const limb = LIMB.get(name);
  if (limb) return `${side}${limb}`;
  // 3ds Max counts: Finger0 to 4, and the joints of each from its second one on.
  const max = /^finger([0-4])([12]?)$/.exec(name);
  if (max) return joint(side, (["Thumb", ...FINGERS] as const)[+max[1]], +max[2]);
  const finger = /^(?:hand|f)?(thumb|index|middle|mid|ring|little|pinky)(?:finger)?0*(\d|metacarpal|proximal|intermediate|distal)$/.exec(name);
  if (!finger) return null;
  const which = FINGER[finger[1]],
    said = (which === "Thumb" ? THUMB : JOINTS).findIndex((joint) => joint.toLowerCase() === finger[2]);
  if (which === "Thumb" && finger[2] === "intermediate") return `${side}ThumbProximal`;
  return joint(side, which, /\d/.test(finger[2]) ? +finger[2] - 1 : said);
}
function joint(side: Side, finger: "Thumb" | (typeof FINGERS)[number], i: number): Human | null {
  if (i < 0 || i > 2) return null;
  return finger === "Thumb" ? `${side}Thumb${THUMB[i]}` : `${side}${finger}${JOINTS[i]}`;
}

/** The bones of a person below an object, by their names. Where a file holds more than one skeleton, the one with the most of a
 *  person. Without hips, whatever was found, so that somebody can be told what is missing. */
export function humansOf(root: T.Object3D): Map<Human, T.Object3D> {
  let best = new Map<Human, T.Object3D>();
  root.traverse((o) => {
    if (humanOf(o.name) !== "hips") return;
    const found = below(o);
    if (found.size > best.size) best = found;
  });
  return best.size ? best : below(root);
}
function below(root: T.Object3D) {
  const found = new Map<Human, T.Object3D>();
  // A mesh or an empty may have the name of a bone, "head" for one: bones go first.
  for (const bones of [true, false])
    root.traverse((o) => {
      const bone = humanOf(o.name);
      if (bone && !found.has(bone) && (!bones || (o as T.Bone).isBone)) found.set(bone, o);
    });
  for (const side of SIDES) oldThumb(found, side);
  trunk(found);
  return found;
}
/** A VRM 0.x calls the three bones of a thumb proximal, intermediate and distal; the later standard begins with a metacarpal. */
function oldThumb(found: Map<Human, T.Object3D>, side: Side) {
  const first = found.get(`${side}ThumbProximal`);
  if (!first || found.has(`${side}ThumbMetacarpal`)) return;
  first.traverse((o) => {
    if (o === first || humanOf(o.name) !== `${side}ThumbProximal`) return;
    found.set(`${side}ThumbMetacarpal`, first);
    found.set(`${side}ThumbProximal`, o);
  });
}
/** Mixamo counts Spine, Spine1, Spine2, Unreal spine_01 to spine_05. Whatever lies between hips and neck is the trunk: its last
 *  bone carries the shoulders. */
function trunk(found: Map<Human, T.Object3D>) {
  const hips = found.get("hips"),
    top = found.get("neck") ?? found.get("head");
  if (!hips || !top || found.has("chest")) return;
  const way: T.Object3D[] = [];
  for (let o = top.parent; o && o !== hips; o = o.parent) way.unshift(o);
  const own = way.length < 4 ? way : [way[0], way[way.length >> 1], way[way.length - 1]];
  (["spine", "chest", "upperChest"] as const).forEach((bone, i) => (own[i] ? found.set(bone, own[i]) : found.delete(bone)));
}
