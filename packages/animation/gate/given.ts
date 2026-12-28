// The gate of recorded motion as a program: motions of the shelf put on skeletons as other programs make them, read again, given
// to the five bodies, written into a file and opened. tests/motion-transfer.mjs runs it in Node.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { VRMAnimationLoaderPlugin, type VRMAnimation } from "@pixiv/three-vrm-animation";
import type { Body, Frame } from "../body";
import { clipOf, FPS, motionOf, type Motion } from "../clip";
import { above, HUMANS, JOINTS, THUMB, type Human } from "../human";
import type { Recorded } from "../recorded";
import { Standing } from "../solve";
import { givenTo } from "../transfer";
import { turnsFor } from "../turns";
import { BASE } from "../shelf/base";
import { dressed } from "./index";
import { BODIES } from "./bodies";
import { fileRig } from "./file";
import { aboutRecorded, judge, LIMITS, play, type About, type Rule, type Verdict } from "./rules";

export { BASE, BODIES, clipOf, dressed, fileRig, LIMITS, motionOf };
export { fileOf, openMotion, SCOPES, stricter } from "../file";
export { openFile } from "../open";
export { recordedOf, recordingOf } from "../recorded";
export { sourceOf, sourceOfBody } from "../source";
export { toldOf } from "../told";
export { givenTo, giving } from "../transfer";

export function given(recorded: Recorded, body: Body): { motion: Motion; clip: T.AnimationClip; verdicts: Verdict[] } {
  const motion = givenTo(recorded, body),
    clip = clipOf("given", motion, body);
  return { motion, clip, verdicts: judge(play(clip, body, motion), aboutRecorded(recorded, motion)) };
}

// ---- Skeletons of other programs ---------------------------------------------------------------------------------------
const title = (text = "") => text.slice(0, 1).toUpperCase() + text.slice(1),
  parts = (bone: Human) => {
    const [, side, rest] = /^(left|right)?(.*)$/.exec(bone)!,
      [, finger, joint] = /^(Thumb|Index|Middle|Ring|Little)(.*)$/.exec(rest) ?? [];
    return { side, rest, finger, joint: finger && 1 + (finger === "Thumb" ? THUMB : JOINTS).findIndex((j) => j === joint) };
  };
type Named = (bone: Human) => string;
/** What programs call the bones, and those of the back from its first to its last. */
export const NAMES: Record<string, { bone: Named; back: (i: number, of: number) => string }> = {
  vrm: { bone: (bone) => bone, back: (i, of) => (of === 2 ? ["spine", "chest"] : ["spine", "chest", "upperChest"])[i] },
  vroid: {
    bone(bone) {
      const { side, rest, finger, joint } = parts(bone);
      return side ? `J_Bip_${title(side)[0]}_${finger ? finger + joint : rest.replace("Toes", "ToeBase")}` : `J_Bip_C_${title(bone)}`;
    },
    back: (i) => `J_Bip_C_${["Spine", "Chest", "UpperChest"][i]}`,
  },
  mixamo: {
    bone(bone) {
      const { side, rest, finger, joint } = parts(bone),
        limb = { UpperArm: "Arm", LowerArm: "ForeArm", UpperLeg: "UpLeg", LowerLeg: "Leg", Toes: "ToeBase" }[rest] ?? rest;
      return `mixamorig:${title(side)}${finger ? `Hand${finger.replace("Little", "Pinky")}${joint}` : title(limb)}`;
    },
    back: (i) => `mixamorig:Spine${i || ""}`,
  },
  unreal: {
    bone(bone) {
      const { side, rest, finger, joint } = parts(bone),
        name = { hips: "pelvis", neck: "neck_01", Shoulder: "clavicle", LowerLeg: "calf", UpperLeg: "thigh", Toes: "ball" }[rest] ?? rest.toLowerCase();
      return side ? `${finger ? `${finger.replace("Little", "Pinky").toLowerCase()}_0${joint}` : name}_${side[0]}` : name;
    },
    back: (i) => `spine_0${i + 1}`,
  },
  blender: {
    bone(bone) {
      const { side, rest, finger, joint } = parts(bone),
        name = { UpperArm: "upper_arm", LowerArm: "forearm", UpperLeg: "thigh", LowerLeg: "shin", Toes: "toe" }[rest] ?? rest.toLowerCase();
      return side ? `${finger ? `${finger === "Thumb" ? "" : "f_"}${finger.replace("Little", "Pinky").toLowerCase()}.0${joint}` : name}.${title(side)[0]}` : name;
    },
    back: (i) => ["spine", "chest", "upper_chest"][i],
  },
};
/** How a file is made. Everything else in it is as on the body the motion was solved on. */
export interface Shape {
  names: keyof typeof NAMES;
  /** Bones between hips and neck. */
  back?: number;
  fingers?: false;
  toes?: false;
  /** The arms at rest hang down by so many degrees. */
  arms?: number;
  /** Which way each bone lies in itself. */
  axes?: [x: number, y: number, z: number];
  /** Units in a metre, and how the object over the bones is scaled to that. */
  units?: number;
  armature?: number;
  /** It lies on its back at rest, and in the clip it stands, or lies there too, so that the whole file has another way up. */
  lies?: "rest" | "always";
  /** It looks the other way, as a VRM 0.x does. */
  turned?: true;
  /** Keys a second. */
  fps?: number;
  /** The last key of a loop is left out: it is the first one again. */
  open?: true;
  /** Metres that the body slides to the side and back while its feet stand. */
  slides?: number;
  /** three.js drops these from names. */
  dots?: "dropped";
}
/** The motion as a file of that shape holds it. */
export function foreign(motion: Motion, body: Body, shape: Shape): { root: T.Object3D; clip: T.AnimationClip } {
  const { names, back = 3, arms = 0, units = 1, armature = 1, fps = FPS, slides = 0 } = shape,
    { bone: named, back: backs } = NAMES[names],
    has = (bone: Human) => body.at.has(bone) && !(shape.fingers === false && parts(bone).finger) && !(shape.toes === false && bone.endsWith("Toes")),
    trunk = (["spine", "chest", "upperChest"] as const).filter(has),
    axes = new T.Quaternion().setFromEuler(new T.Euler(...((shape.axes ?? [0, 0, 0]).map((deg) => deg * T.MathUtils.DEG2RAD) as [number, number, number]))),
    lying = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2),
    stage = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), shape.turned ? Math.PI : 0),
    clean = (name: string) => (shape.dots === "dropped" ? name.replace(/[.:]/g, "") : name);

  /** The bones of the file, each with the place of the body it goes with: a bone of it, or a share of the way from one of its back
   *  to the next. */
  const list: { name: string; up: number; bone: Human; next?: Human; share: number }[] = [],
    indexOf = new Map<Human, number>();
  const add = (bone: Human, name: string, up: number, share = 0, next?: Human) => list.push({ name: clean(name), up, bone, share, next }) - 1;
  indexOf.set("hips", add("hips", named("hips"), -1));
  for (let i = 0; i < back; i++) {
    const at = (i / (back - 1)) * (trunk.length - 1),
      low = Math.min(Math.floor(at + 1e-9), trunk.length - 1);
    indexOf.set(trunk[low], add(trunk[low], backs(i, back), list.length - 1, at - low, trunk[low + 1]));
  }
  const top = list.length - 1;
  for (const bone of HUMANS) if (has(bone) && bone !== "hips" && !trunk.includes(bone as (typeof trunk)[number])) {
    const up = above(bone, has)!;
    indexOf.set(bone, add(bone, named(bone), trunk.includes(up as (typeof trunk)[number]) ? top : indexOf.get(up)!));
  }
  /** Where the bones are in a frame, in the axes of the person. */
  const placed = ({ turn, at }: Frame) =>
    list.map(({ bone, next, share }) => ({ turn: next && share ? turn.get(bone)!.clone().slerp(turn.get(next)!, share) : turn.get(bone)!.clone(), at: next && share ? at.get(bone)!.clone().lerp(at.get(next)!, share) : at.get(bone)!.clone() }));
  const rest = { turn: new Map<Human, T.Quaternion>(), at: new Map<Human, T.Vector3>() };
  for (const bone of HUMANS) if (body.at.has(bone)) {
    const side = parts(bone).side,
      up = above(bone, (b) => body.at.has(b)),
      hangs = /Arm|Hand|Thumb|Index|Middle|Ring|Little/.test(bone);
    rest.turn.set(bone, new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), hangs ? (side === "left" ? -1 : 1) * arms * T.MathUtils.DEG2RAD : 0));
    rest.at.set(bone, up ? body.offset.get(bone)!.clone().applyQuaternion(rest.turn.get(up)!).add(rest.at.get(up)!) : body.at.get(bone)!.clone());
  }

  const root = new T.Object3D(),
    holder = new T.Object3D(),
    nodes = list.map(({ name }) => Object.assign(new T.Bone(), { name }));
  root.add(holder.add(nodes[0]));
  holder.scale.setScalar(armature);
  list.forEach(({ up }, i) => up >= 0 && nodes[up].add(nodes[i]));
  /** The nodes' own places and turns for a frame. */
  const local = (frame: Frame, lies: boolean) => {
    const over = lies ? stage.clone().multiply(lying) : stage,
      all = placed(frame).map(({ turn, at }) => ({ turn: over.clone().multiply(turn).multiply(axes), at: at.applyQuaternion(over).multiplyScalar(units / armature) }));
    return all.map(({ turn, at }, i) => {
      const up = list[i].up >= 0 ? all[list[i].up] : null,
        back = up ? up.turn.clone().invert() : new T.Quaternion();
      return { turn: back.clone().multiply(turn), at: up ? at.clone().sub(up.at).applyQuaternion(back) : at };
    });
  };
  local(rest, !!shape.lies).forEach(({ turn, at }, i) => (nodes[i].quaternion.copy(turn), nodes[i].position.copy(at)));

  const n = motion.frames.length - 1,
    count = Math.max(1, Math.round((n / FPS) * fps)),
    keys = Array.from({ length: count + 1 }, (_, j) => {
      const x = (j / count) * n,
        i = Math.min(Math.floor(x), n - 1),
        [a, b] = [motion.frames[i], motion.frames[i + 1]],
        frame: Frame = { turn: new Map([...a.turn].map(([bone, q]) => [bone, q.clone().slerp(b.turn.get(bone)!, x - i)])), at: new Map([...a.at].map(([bone, p]) => [bone, p.clone().lerp(b.at.get(bone)!, x - i)])) },
        aside = (slides / 2) * (1 - Math.cos((2 * Math.PI * j * 2) / count));
      for (const at of frame.at.values()) at.x += aside;
      return local(frame, shape.lies === "always");
    }).slice(0, shape.open && -1),
    times = keys.map((_, j) => j / fps);
  const tracks = nodes.flatMap((node, i) => [
    new T.QuaternionKeyframeTrack(`${node.uuid}.quaternion`, times, keys.flatMap((key) => key[i].turn.toArray())),
    ...(i ? [] : [new T.VectorKeyframeTrack(`${node.uuid}.position`, times, keys.flatMap((key) => key[i].at.toArray()))]),
  ]);
  return { root, clip: new T.AnimationClip("foreign", -1, tracks) };
}
/** How far the turns of the bones that both have are from each other, degrees: the worst, and where. The second may have another
 *  number of frames for the same time. */
export function turnsApart(a: readonly Frame[], b: readonly Frame[], bones: (bone: Human) => boolean = () => true) {
  let worst = { much: 0, bone: "hips" as Human, at: 0 };
  a.forEach(({ turn }, i) => {
    const x = (i / (a.length - 1)) * (b.length - 1),
      j = Math.min(Math.floor(x), b.length - 2);
    for (const [bone, q] of turn) {
      const from = b[j].turn.get(bone);
      if (!from || !bones(bone)) continue;
      const much = q.angleTo(from.clone().slerp(b[j + 1].turn.get(bone)!, x - j)) * T.MathUtils.RAD2DEG;
      if (much > worst.much) worst = { much, bone, at: i };
    }
  });
  return worst;
}

/** A file as other programs read it: by three-vrm's own reader. */
export async function readByOthers(file: Uint8Array): Promise<Frame[]> {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMAnimationLoaderPlugin(parser));
  const { humanoidTracks, duration } = (await loader.parseAsync(file.slice().buffer, "")).userData.vrmAnimations[0] as VRMAnimation,
    turns = new Map([...humanoidTracks.rotation].map(([bone, track]) => [bone as Human, new T.QuaternionLinearInterpolant(track.times, track.values, 4, new Float32Array(4))]));
  return Array.from({ length: Math.round(duration * FPS) + 1 }, (_, i) => {
    const turn = new Map<Human, T.Quaternion>();
    for (const bone of HUMANS) {
      const own = turns.get(bone),
        up = above(bone, (b) => turns.has(b));
      if (own) turn.set(bone, new T.Quaternion().fromArray(own.evaluate(i / FPS)).normalize().premultiply(up ? turn.get(up)! : new T.Quaternion()));
    }
    return { turn, at: new Map() };
  });
}

// ---- What has to fail -------------------------------------------------------------------------------------------------
/** The transfer that only turns the bones: what it does to feet and hands, the rules have to find. */
export function careless(recorded: Recorded, body: Body): Verdict[] {
  const turns = turnsFor(recorded, body),
    frames = recorded.frames.map((frame): Frame => {
      const on = new Standing(body),
        turn = turns(frame);
      on.at.set("hips", frame.at.get("hips")!.clone().multiplyScalar(body.k));
      for (const bone of HUMANS) if (body.at.has(bone)) on.set(bone, turn(bone));
      return { turn: on.turn, at: on.at };
    }),
    motion = { ...givenTo(recorded, body), frames };
  return judge(play(clipOf("careless", motion, body), body, motion), aboutRecorded(recorded, motion));
}
/** A motion that was given well, with the fault in it. */
export const SPOILT: Record<string, { rule: Rule; of: string; spoil(motion: Motion, about: About, body: Body): void }> = {
  "the floor goes 5 % faster than the feet": { rule: "planted", of: "walk-1", spoil: (_, about) => void (about.speed *= 1.05) },
  "the whole body is 1 cm too low": { rule: "floor", of: "walk-1", spoil: ({ frames }) => new Set(frames).forEach(({ at }) => at.get("hips")!.setY(at.get("hips")!.y - 0.01)) },
  "a hand floats over the thigh it lay on": { rule: "touch", of: "seated-1", spoil: ({ frames }) => new Set(frames).forEach(({ turn }) => turnArm(turn, "left", 8)) },
  "who sits on the floor hangs over it": { rule: "seat", of: "floor-seat-1", spoil: ({ frames }) => new Set(frames).forEach(({ at }) => at.get("hips")!.setY(at.get("hips")!.y + 0.03)) },
  "it jerks where its source does not": { rule: "even", of: "wave-1", spoil: ({ frames }) => turnArm(frames[60].turn, "right", 25) },
};
function turnArm(turn: Frame["turn"], side: "left" | "right", deg: number) {
  const by = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), deg * T.MathUtils.DEG2RAD);
  for (const [bone, q] of turn) if (bone.startsWith(side) && /LowerArm|Hand|Thumb|Index|Middle|Ring|Little/.test(bone)) q.premultiply(by);
}
export function spoilt(recorded: Recorded, body: Body, spoil: (typeof SPOILT)[string]["spoil"]): Verdict[] {
  const motion = givenTo(recorded, body),
    about = aboutRecorded(recorded, motion);
  spoil(motion, about, body);
  return judge(play(clipOf("spoilt", motion, body), body, motion), about);
}
