// The gate of the Motion library as a program: every motion of the shelf on five bodies made in code (bodies.ts), by the
// rules of rules.ts, and a broken example for each rule that has to fail. tests/motion-gate.mjs runs it in Node.
import * as T from "three";
import { bodyOf, placeOf, type Body, type Rig, type Spot } from "../body";
import { clipOf, FPS, motionOf, type Motion } from "../clip";
import { roomOf } from "../clothes";
import { figure } from "../figure";
import { SIDES, type Human } from "../human";
import { BASE } from "../shelf/base";
import { GROUPS } from "../shelf/groups";
import { POSES } from "../shelf/poses";
import { SWORDPLAY } from "../shelf/sword";
import { layFloor } from "../springs";
import { TAGS, tagsOf } from "../tags";
import type { Entry, Gait, Pose, Text, V3 } from "../text";
import { gripping, inHand } from "../weapon";
import { BLADE, judgeBlade, type BladeRule, type BladeVerdict } from "./blade";
import { BODIES, coarse, ODD } from "./bodies";
import { fileRig } from "./file";
import { aboutOf, judge, LIMITS, play, type About, type Rule, type Verdict } from "./rules";

/** The shelves, by the name of the file that keeps their numbers. */
export const SHELVES = { base: BASE, poses: POSES, sword: SWORDPLAY };
export { BLADE, BODIES, coarse, figure, GROUPS, motionOf, ODD, fileRig, LIMITS, TAGS, tagsOf };

/** A character read and dressed, as the Studio does it when one comes on stage. */
export function dressed(rig: Rig): Body {
  const body = bodyOf(rig);
  body.room = roomOf(body);
  if (rig.springs) layFloor(rig.springs, rig.root, body.loose);
  return body;
}
export interface Tried {
  motion: Motion;
  clip: T.AnimationClip;
  verdicts: Verdict[];
  /** Of the sword in its hand, if it holds one. */
  blade: BladeVerdict[];
}
export function tried(entry: Pick<Entry, "id" | "is" | "from">, body: Body): Tried {
  const motion = motionOf(entry.is, body),
    clip = clipOf(entry.id, motion, body),
    played = play(clip, body, motion);
  return { motion, clip, verdicts: judge(played, aboutOf(entry, motion)), blade: judgeBlade(played, motion) };
}

/** A motion as the first trial solved it: the foot held at its toe joint, and the arms as if beside bare legs. The five bodies
 *  have their shoes and clothes so that the rules find the faults of that. */
export function careless(entry: Pick<Entry, "id" | "is" | "from">, body: Body): Verdict[] {
  const motion = motionOf(entry.is, { ...body, soles: { left: [], right: [] }, room: 0 });
  return judge(play(clipOf(entry.id, motion, body), body, motion), aboutOf(entry, motion));
}

/** The rules read the skin by arithmetic of their own, since a page and a test have to read alike and a skin of three.js is
 *  slow to ask. This asks it: how far apart the two are at worst, millimetres, over some moments of a clip. */
export function skinApart(clip: T.AnimationClip, body: Body) {
  const { rig, space } = body,
    { carried } = play(clip, body),
    mixer = new T.AnimationMixer(rig.root),
    action = mixer.clipAction(clip).play(),
    here = new T.Vector3(),
    there = new T.Vector3(),
    spots: Spot[] = [...body.clothes, ...SIDES.flatMap((side) => [...body.soles[side], ...body.hands[side]])];
  let worst = 0;
  for (const share of [0, 0.3, 0.55, 0.8]) {
    const frame = Math.round(share * (carried.length - 1));
    action.time = frame / FPS;
    mixer.update(0);
    rig.follow?.();
    rig.root.updateWorldMatrix(true, true);
    const toBody = space.clone().multiply(rig.root.matrixWorld.clone().invert());
    for (const spot of spots) {
      const { mesh, i, to } = spot.from;
      // three.js draws no vertex on the way from one to another.
      if (to) continue;
      mesh.getVertexPosition(i, there).applyMatrix4(mesh.matrixWorld).applyMatrix4(toBody);
      worst = Math.max(worst, placeOf(spot, carried[frame], here).distanceTo(there) * 1000);
    }
  }
  mixer.stopAllAction();
  rig.follow?.();
  rig.root.updateWorldMatrix(true, true);
  return worst;
}

/** Where hands, feet, hips and head are at four moments, millimetres: a change of the solver that moves an approved motion
 *  shows here. */
export function placesOf({ frames }: Motion) {
  const at = (share: number) => frames[Math.round((frames.length - 1) * share)],
    round = (v: T.Vector3) => v.toArray().map((x) => Math.round(x * 1000));
  return Object.fromEntries((["hips", "head", "leftHand", "rightHand", "leftFoot", "rightFoot"] as const).map((bone) => [bone, [0, 0.25, 0.5, 0.75].map((share) => round(at(share).at.get(bone)!))]));
}

// ---- What has to fail -----------------------------------------------------------------------------------------------------
const entry = (id: string) => Object.values(SHELVES).flat().find((e: Entry) => e.id === id)!;
const { gait: WALK } = entry("walk-1").is as { gait: Gait },
  { pose: STAND } = entry("stand-1").is as { pose: Pose };
const ours = entry("walk-1").from;
/** A text with the fault in it. */
const text = (rule: Rule, is: Text, from = ours) => ({ rule, verdicts: (body: Body) => tried({ id: "broken-1", is, from }, body).verdicts });
/** A finished clip with the fault in it, where the solver would not let it through. */
const clip = (rule: Rule, id: string, spoil: (clip: T.AnimationClip, body: Body, about: About) => void) => ({
  rule,
  verdicts(body: Body) {
    const { motion, clip } = tried(entry(id), body),
      about = aboutOf(entry(id), motion);
    spoil(clip, body, about);
    return judge(play(clip, body, motion), about);
  },
});
const turnsOf = (clip: T.AnimationClip, body: Body, bone: Human) => clip.tracks.find((t) => t.name === `${body.rig.bones.get(bone)!.name}.quaternion`)!.values;
const hipsOf = (clip: T.AnimationClip) => clip.tracks.find((t) => t.name.endsWith(".position"))!.values;
/** Moves the hips up. */
function lift(clip: T.AnimationClip, body: Body, by: number) {
  const up = new T.Vector3(0, by, 0).applyMatrix4(body.toHips).sub(new T.Vector3().applyMatrix4(body.toHips)),
    places = hipsOf(clip);
  for (let i = 0; i < places.length; i += 3) (places[i] += up.x), (places[i + 1] += up.y), (places[i + 2] += up.z);
}
/** Turns a bone further, in the axes of the character's T-pose, over some frames. */
function turn(clip: T.AnimationClip, body: Body, bone: Human, axis: T.Vector3, deg: number, from: number, to: number) {
  const values = turnsOf(clip, body, bone),
    rest = body.rest.get(bone)!,
    tpose = body.tpose.get(bone) ?? new T.Quaternion(),
    lies = tpose.clone().multiply(rest),
    more = lies.clone().invert().multiply(new T.Quaternion().setFromAxisAngle(axis, (deg * Math.PI) / 180)).multiply(lies);
  for (let i = from; i <= to; i++) new T.Quaternion().fromArray(values, i * 4).multiply(more).toArray(values, i * 4);
}
const FORE = new T.Vector3(1, 0, 0),
  BEND = new T.Vector3(0, 0, 1);

/** By what is wrong. It is looked for on the first of the five bodies, or `on` the one that can show it. */
export const BROKEN: Record<string, { rule: Rule; on?: keyof typeof BODIES; verdicts(body: Body): Verdict[] }> = {
  "the floor goes 3 % faster than the feet": clip("planted", "walk-1", (_, __, about) => (about.speed *= 1.03)),
  "the body goes 5 cm over the floor": clip("planted", "walk-1", (clip, body) => lift(clip, body, 0.05)),
  "the hips are 1 cm too low": clip("floor", "walk-1", (clip, body) => lift(clip, body, -0.01)),
  "a foot is written into the floor": text("floor", { pose: { ...STAND, l: { ankle: [0.1, 0.05, 0.05], yaw: 13 } } }),
  "the last frame is not the first": clip("loop", "run-1", (clip, body) => turn(clip, body, "leftUpperArm", BEND, 0.05, 40, 40)),
  "a hand folds back along its forearm": clip("arms", "walk-1", (clip, body) => turn(clip, body, "rightHand", BEND, 150, 20, 26)),
  "a hand is written into the chest": text("arms", { pose: { ...STAND, L: { from: "chest", at: [0.02, 0.02, 0] } } }),
  "a hanging hand is written into the thigh": text("clothes", { pose: { ...STAND, R: { from: "shoulder", at: [0.12, -0.97, 0], wrist: STAND.R.wrist } } }),
  "the feet are in each other": text("legs", { pose: { ...STAND, l: { ankle: [-0.03, 0.075, 0], yaw: 13 }, r: { ankle: [0.03, 0.075, -0.04], yaw: -17 } } }),
  "a hand stops over the thigh": clip("touch", "seated-1", (clip, body) => turn(clip, body, "leftLowerArm", BEND, 8, 0, 288)),
  "a hand is in the thigh": clip("touch", "seated-1", (clip, body) => turn(clip, body, "leftLowerArm", BEND, -8, 0, 288)),
  "it sits in the air": clip("seat", "seated-1", (clip, body) => lift(clip, body, 0.03)),
  "it goes through the seat on its way": clip("seat", "sit-down-1", (_, __, about) => (about.seat!.top += 0.03)),
  "it kneels over the floor": clip("seat", "seiza-1", (clip, body) => lift(clip, body, 0.03)),
  "its back is in the wall": clip("seat", "wall-1", (_, __, about) => (about.wall! += 0.03)),
  "its foot goes through the wall": text("seat", { pose: { ...(entry("wall-1").is as { pose: Pose }).pose, r: { ankle: [-0.09, 0.33, -0.2], pitch: 78 } } }),
  "its card shows a body at rest": clip("card", "akimbo-1", (clip, body) => {
    for (const bone of body.rig.bones.keys()) {
      const track = clip.tracks.find((t) => t.name === `${body.rig.bones.get(bone)!.name}.quaternion`);
      if (track) for (let i = 0; i < track.values.length; i += 4) body.rest.get(bone)!.toArray(track.values, i);
    }
  }),
  "a forearm is wrung": clip("wrist", "stand-1", (clip, body) => turn(clip, body, "leftHand", FORE, 120, 0, 288)),
  "a hand waits behind the back": text("behind", { pose: { ...STAND, L: { from: "chest", at: [0.16, -0.22, -0.24], elbow: [0.6, 0, -1] } } }),
  "the head turns away for one frame": clip("even", "walk-1", (clip, body) => turn(clip, body, "head", new T.Vector3(0, 1, 0), 60, 20, 20)),
  "a thigh is nowhere for a second": clip("legs", "walk-1", (clip, body) => turnsOf(clip, body, "leftUpperLeg").fill(NaN, 40, 160)),
  "one frame lies beside the others": clip("even", "walk-1", (clip) => {
    const places = hipsOf(clip);
    for (let c = 0; c < 3; c++) places[20 * 3 + c] = places[20 * 3 + c] * 1.06;
  }),
  "an arm is somewhere else for one frame of a cut": clip("even", "sword-slash-1", (clip, body) => turn(clip, body, "rightUpperArm", BEND, 40, 40, 40)),
  "a braid meets no floor": {
    rule: "drape",
    on: "robe",
    verdicts(body) {
      const had = [...body.rig.springs!.joints].map((joint) => ({ joint, groups: joint.colliderGroups }));
      for (const { joint } of had) joint.colliderGroups = [];
      const { verdicts } = tried(entry("stand-1"), body);
      for (const { joint, groups } of had) joint.colliderGroups = groups;
      return verdicts;
    },
  },
  "nobody says who made it": text("source", { gait: WALK }, { ...ours, author: "" }),
  "it was written after a picture": text("source", { gait: WALK }, { ...ours, seen: "a picture" }),
};
/** The same with a word that allows it, and that has to pass. */
export const ALLOWED = text("behind", { pose: { ...STAND, L: { from: "chest", at: [0.16, -0.22, -0.24], elbow: [0.6, 0, -1], behind: true } } });

/** The stance with a sword, with its blade somewhere else: where it points, to which side its edge
 *  looks, and where the hand is if not there. */
type Lies = readonly [point: V3, edge: V3, hand?: V3];
function stanceWith([point, edge, at]: Lies, body: Body) {
  const { pose } = entry("sword-ready-1").is as { pose: Pose };
  return tried({ id: "broken-1", is: { pose: { ...pose, R: { ...pose.R, ...(at && { at }), ...gripping("right", point, edge) } }, sword: "right" }, from: ours }, body);
}
const pointing = (rule: BladeRule, ...lies: Lies) => ({ rule, verdicts: (body: Body) => stanceWith(lies, body).blade });
/** A finished move whose sword lies in the hand another way: turned about its own length. */
const twisted = (id: string, deg: number) => ({
  rule: "leads" as const,
  verdicts(body: Body) {
    const { motion, clip } = tried(entry(id), body),
      along = new T.Vector3(0, 0, -1).transformDirection(inHand(body, "right").rest).applyQuaternion(body.tpose.get("rightHand")!);
    turn(clip, body, "rightHand", along, deg, 0, motion.frames.length - 1);
    return judgeBlade(play(clip, body, motion), motion);
  },
});
/** Over the other hand in one frame, and under it in the next. */
const [OVER, UNDER]: Lies[] = [[[0.9, 0.9, 0], [0, -1, 0]], [[0.9, 0.24, 0], [0, -1, 0]]];
/** What of the sword has to fail: by what is wrong, like BROKEN. */
export const BROKEN_BLADE: Record<string, { rule: BladeRule; verdicts(body: Body): BladeVerdict[] }> = {
  "the blade of a stance points to the side": pointing("front", [-1, 0, 0.6], [0, -1, 0]),
  "the point of a stance is in the floor": pointing("under", [-0.3, -1, 0.2], [0, 0, 1], [-0.24, -0.3, 0.2]),
  "the blade lies in the other arm": pointing("self", [0.9, 0.41, 0], [0, -1, 0]),
  "the blade goes through the other arm between two frames": {
    rule: "self",
    verdicts(body) {
      const { motion, clip } = stanceWith(OVER, body),
        below = stanceWith(UNDER, body).clip,
        last = motion.frames.length - 1,
        [had, gets] = [clip, below].map((c) => turnsOf(c, body, "rightHand"));
      had.set(gets.subarray(0, 4 * (last >> 1)));
      return judgeBlade(play(clip, body, motion), motion);
    },
  },
  "it cuts with its back": twisted("sword-slash-1", 180),
  "it cuts with its flat": twisted("sword-backhand-1", 90),
};
/** Each of the two alone touches nothing: what is found of them together lies between two frames. */
export const APART = [OVER, UNDER].map((lies) => pointing("self", ...lies));
