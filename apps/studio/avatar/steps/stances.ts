// The Character workshop, step 5 · Rig: how the figure is turned to try its weights, as degrees of named bones. The five
// sliders give one set of them, and each of the eight poses (HU18 of docs/planning/humanoit.md) another: the places where a
// skin pinches or tears first, among them those no slider reaches (an arm forward, a single leg, the head, a fist).
//
// The degrees are about the character's own axes in its first pose, arms out: x to its left, y up, z to the front. So
// raising the left arm is +z. A VRM 0.x has x and z the other way round in its bones: `turnBones` minds that.
import { t } from "../../lang";
import type { VRM } from "@pixiv/three-vrm";
import type { Joint } from "./state";

/** A bone and its degrees about x, y and z. */
export type Turn = readonly [bone: string, x: number, y: number, z: number];

/** The same on both sides: the right is the left in a mirror. */
const both = (bone: string, x: number, y: number, z: number): Turn[] => [
  ["left" + bone, x, y, z],
  ["right" + bone, x, -y, -z],
];
const FINGERS = ["Index", "Middle", "Ring", "Little"].flatMap((f) => ["Proximal", "Intermediate", "Distal"].map((p) => f + p));

export const STANCES = [
  ["down", t("Arms down"), both("UpperArm", 0, 0, -75)],
  ["up", t("Arms up"), both("UpperArm", 0, 0, 75)],
  ["forward", t("Arms forward"), both("UpperArm", 0, -85, 0)],
  ["elbows", t("Elbows bent"), [...both("UpperArm", 0, 0, -60), ...both("LowerArm", 0, -120, 0)]],
  ["squat", t("Squat"), [...both("UpperLeg", -95, 0, 0), ...both("LowerLeg", 110, 0, 0), ...both("Foot", -20, 0, 0)]],
  ["leg", t("Left leg forward"), [["leftUpperLeg", -80, 0, 0], ["leftLowerLeg", 20, 0, 0]]],
  ["turned", t("Turned to the left"), [["spine", 0, 15, 0], ["chest", 0, 15, 0], ["neck", 0, 25, 0], ["head", 0, 25, 0]]],
  ["fist", t("Fists"), [...FINGERS.flatMap((f) => both(f, 0, 0, -80)), ...both("ThumbProximal", 0, 30, 0), ...both("ThumbDistal", 0, 45, 0)]],
] as const satisfies readonly (readonly [string, string, readonly Turn[]])[];
export const stanceOf = (id: unknown) => STANCES.find((x) => x[0] === id);

/** What the five sliders do with the bones. */
export const jointTurns = (j: Record<Joint, number>): Turn[] => [
  ...both("UpperArm", 0, 0, j.arm),
  ...both("LowerArm", 0, -j.elbow, 0),
  ...both("UpperLeg", -j.knee * 0.6, 0, 0),
  ...both("LowerLeg", j.knee, 0, 0),
  ["spine", 0, j.twist, 0],
  ["neck", 0, 0, j.tilt],
];

/** A figure's way into a pose: this long, so hair and cloth are carried along and do not pass through the body. */
const WAY = 0.4;

/** Turns a figure's bones to what is asked, at once or, into a pose and out of it, on the way there. */
export function turnBones() {
  /** Every bone turned so far: how it stands, and where it goes. */
  const bones = new Map<string, { at: number[]; to: number[] }>();
  let left = 0;
  return {
    /** What to turn to: `slowly`, or as fast as the way that is still left. A slider pulled out of a pose asks anew with
     *  every move, and none of them may cut that way short. */
    aim(turns: readonly Turn[], slowly: boolean) {
      if (slowly) left = WAY;
      for (const b of bones.values()) b.to = [0, 0, 0];
      for (const [name, ...to] of turns) bones.set(name, { at: bones.get(name)?.at ?? [0, 0, 0], to });
    },
    /** Between two poses. */
    moving: () => left > 0,
    /** `dt` seconds later. */
    step(vrm: VRM, dt: number) {
      const share = left > dt ? dt / left : 1,
        side = vrm.meta.metaVersion === "0" ? -1 : 1,
        R = Math.PI / 180;
      left = Math.max(0, left - dt);
      for (const [name, { at, to }] of bones) {
        for (let i = 0; i < 3; i++) at[i] = share === 1 ? to[i] : at[i] + (to[i] - at[i]) * share;
        vrm.humanoid.getNormalizedBoneNode(name as never)?.rotation.set(at[0] * R * side, at[1] * R, at[2] * R * side);
      }
    },
  };
}
