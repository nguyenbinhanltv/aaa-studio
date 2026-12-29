// A recorded motion free of any body: what a file holds and what is laid on another character (transfer.ts).
import * as T from "three";
import type { Body, Frame } from "./body";
import type { Motion } from "./clip";
import { contactsOf, type Contacts } from "./contacts";
import { downIn } from "./floor";
import type { Human, Side } from "./human";
import type { Span } from "./keys";
import { framesOf, sample, spacing, type Seen } from "./sample";
import type { Refused, Source } from "./source";
import { stoodOf } from "./stands";
import { FPS } from "./text";
import { toldOf, type Told } from "./told";

export interface Recorded {
  /** Baked explicitly for this rig. Only an exact match can replay it without another contact solve. */
  baked?: { rig: string; hits?: readonly number[]; way?: Motion["way"] };
  /** 60 a second, on a floor at 0. Metres on a leg of the texts, in the axes of the person: +x its left, +z its front. A loop has
   *  its first frame once more at its end and stays over one spot. */
  frames: Frame[];
  loop: boolean;
  /** Metres a second that it travels, on such a leg, and to its left. */
  speed: number;
  aside?: number;
  /** When each foot stands. */
  stands: Record<Side, Span[]>;
  /** When trunk or legs are on the floor, for a motion that goes down there. */
  down?: Span[];
  /** What each hand lies on, and when both hold one thing. */
  rests: Contacts["rests"];
  hilts: Contacts["hilts"];
  /** What the recording does on its own body, whatever becomes of it on another. */
  own: Told;
  /** The skeleton in its T-pose: from the joint before to each joint, and for the hips from the floor. */
  offset: ReadonlyMap<Human, T.Vector3>;
}

/** What a file of ours says of its motion (file.ts). */
export type Said = Omit<Recorded, "frames" | "offset">;

/** Seconds that a clip may take, and what it may cost: frames by bones that are kept, about two minutes of a person with fingers and
 *  half a gigabyte, and frames by nodes that are moved. */
export const LONGEST = 600;
const KEPT = 4e5,
  MOVED = 5e6;
/** Metres that nobody goes in a clip. */
const FAR = 1e4;

/** What a clip does with the character it was made for. `said`: what is known of it, and is not looked for then. */
export function recordedOf(source: Source, clip: T.AnimationClip, said?: Said): Recorded | Refused {
  if (!turnsAny(source, clip)) return { refused: "clip", missing: [] };
  if (!(clip.duration <= LONGEST) || tooMuch(source, clip)) return { refused: "long", missing: [] };
  return heard(source, sample(source, clip, !!said), clip.duration, spacing(clip), said);
}
/** More than anybody wants to wait for, or to keep. */
export const tooLong = ({ nodes }: Source, duration: number) => !(duration <= LONGEST) || duration * FPS * nodes.size > KEPT;
/** The same of a character that somebody else plays: `seen` is where its bones were at evenly spaced moments, from the beginning
 *  of the clip to its end. */
export function recordedFrom(source: Source, seen: readonly Seen[], duration: number): Recorded | Refused {
  if (tooLong(source, duration)) return { refused: "long", missing: [] };
  const keys = seen.length > 1 ? seen : [seen[0], seen[0]];
  return heard(source, framesOf(source, keys, duration), duration, duration / (keys.length - 1));
}
/** `step`: seconds from one key to the next. */
function heard({ body }: Source, seen: Frame[], duration: number, step: number, said?: Said): Recorded | Refused {
  if (seen.some(({ turn, at }) => [...at.values()].some((place) => !(place.length() < FAR)) || [...turn.values()].some(({ x, y, z, w }) => !Number.isFinite(x + y + z + w)))) return { refused: "clip", missing: [] };
  const offset = offsetOf(body, seen);
  if (said) {
    if (said.loop) seen[seen.length - 1] = seen[0];
    lower(seen, 0, 1 / body.k);
    return { frames: seen, offset, ...said };
  }
  seen = withLastKey(seen, body, Math.round((duration + step) * FPS) - seen.length + 1);
  const loop = closes(seen, body);
  if (loop) close(seen);
  const fast = FPS / (seen.length - 1),
    goes = loop && (loop.x || loop.z) ? { ahead: loop.z * fast, left: loop.x * fast } : null,
    { floor, belt, stands } = stoodOf(body, seen, loop !== null, goes, Math.max(1, step * FPS));
  lower(seen, floor, 1);
  const touched = contactsOf(body, seen),
    down = downIn(body, seen),
    own = toldOf(body, seen, { stands, speed: belt.ahead, aside: belt.left, loop: loop !== null }, 0);
  lower(seen, 0, 1 / body.k);
  return { frames: seen, loop: loop !== null, speed: belt.ahead / body.k, ...(belt.left && { aside: belt.left / body.k }), stands, ...(down.length && { down }), ...touched, own, offset };
}
/** The same of a motion that is on a body already, by its own word: when its feet stand and what its hands touch. */
export function recordingOf({ frames, loop, speed, aside, stands, rests, down }: Motion, body: Body): Recorded {
  const own = new Map([...new Set(frames)].map((frame) => [frame, { turn: new Map(frame.turn), at: new Map([...frame.at].map(([bone, at]) => [bone, at.clone()])) }])),
    seen = frames.map((frame) => own.get(frame)!),
    offset = offsetOf(body, seen);
  lower(seen, standsAt(body), 1);
  const { hilts } = contactsOf(body, seen),
    told = toldOf(body, seen, { stands, speed, aside, loop }, 0);
  lower(seen, 0, 1 / body.k);
  return { frames: seen, loop, speed: speed / body.k, ...(aside && { aside: aside / body.k }), stands, ...(down.length && { down }), rests, hilts, own: told, offset };
}
/** The skeleton as the motion has it, on a leg of the texts. Some files stretch their bones a little, or have other lengths in the
 *  clip than in the skin. */
function offsetOf(body: Body, seen: readonly Frame[]) {
  const size = 1 / body.k,
    offset = new Map<Human, T.Vector3>(),
    back = new T.Quaternion();
  for (const [bone, on] of body.up) {
    const sum = new T.Vector3();
    if (on) for (const { turn, at } of seen) sum.add(at.get(bone)!.clone().sub(at.get(on)!).applyQuaternion(back.copy(turn.get(on)!).invert()));
    offset.set(bone, sum.multiplyScalar(size / seen.length));
  }
  // The legs hang straight down in the T-pose, and the ankles are as high as they were at rest.
  const legs = (["UpperLeg", "LowerLeg", "Foot"] as const).reduce((sum, limb) => sum + offset.get(`left${limb}`)!.y, 0);
  return offset.set("hips", new T.Vector3(0, (body.at.get("leftFoot")!.y - standsAt(body)) * size - legs, 0));
}
/** Takes a height away and changes the size. The first frame of a loop is its last one too, and is moved once. */
function lower(frames: readonly Frame[], floor: number, size: number) {
  for (const { at } of new Set(frames)) for (const place of at.values()) place.setY(place.y - floor).multiplyScalar(size);
}
/** The height of its soles at rest. */
export const standsAt = ({ soles }: Body) => Math.min(...[...soles.left, ...soles.right].map(({ at }) => at.y));

function tooMuch({ root, nodes }: Source, { duration }: T.AnimationClip) {
  const frames = duration * FPS;
  let count = 0;
  root.traverse(() => count++);
  return frames * nodes.size > KEPT || frames * count > MOVED;
}
/** Whether the clip turns a bone of the person. */
export function turnsAny({ root, nodes }: Source, clip: T.AnimationClip) {
  const own = new Set(nodes.values());
  return clip.tracks.some(({ name }) => {
    const { nodeName, propertyName } = T.PropertyBinding.parseTrackName(name);
    return propertyName === "quaternion" && own.has(T.PropertyBinding.findNode(root, nodeName) as T.Object3D);
  });
}

// ---- Loops --------------------------------------------------------------------------------------------------------------
/** What the last frame may be beside the first one, degrees and metres on a leg of the texts. */
const SEAM = { turn: 4, place: 0.02 };
/** A clip that has gone less, metres on such a leg, is no way of going. */
const TRAVELS = 0.15;
const FINGER = /Thumb|Index|Middle|Ring|Little/;
/** The way that a clip went straight on or straight to one side, nothing for one that stayed, and null for any other way. */
function straight({ x, z }: T.Vector3, k: number): T.Vector3 | null {
  const [long, off] = [Math.max(Math.abs(x), Math.abs(z)), Math.min(Math.abs(x), Math.abs(z))];
  if (long <= TRAVELS * k) return Math.abs(x) > SEAM.place * k + 0.05 * Math.abs(z) ? null : new T.Vector3();
  if (off > SEAM.place * k + 0.05 * long) return null;
  return long === Math.abs(z) ? new T.Vector3(0, 0, z) : new T.Vector3(x, 0, 0);
}
/** Whoever hops or steps aside once begins and ends in one pose too, but at rest. A way of going goes on over its end. */
function comesToRest(frames: readonly Frame[], way: T.Vector3) {
  const n = frames.length - 1,
    few = Math.min(4, n),
    hips = (i: number) => frames[i].at.get("hips")!,
    fast = (from: number, to: number) => hips(to).clone().sub(hips(from)).dot(way) / (to - from);
  return Math.max(fast(0, few), fast(n - few, n)) < 0.2 * fast(0, n);
}
/** A clip is a loop when its last frame is its first one again, but for a way that it has gone. That way, or null for a clip that
 *  ends elsewhere. */
function closes(frames: readonly Frame[], { k }: Body): T.Vector3 | null {
  const a = frames[0],
    b = frames[frames.length - 1],
    gone = b.at.get("hips")!.clone().sub(a.at.get("hips")!),
    way = straight(gone, k);
  if (!way || Math.abs(gone.y) > SEAM.place * k || (way.lengthSq() && comesToRest(frames, way))) return null;
  for (const [bone, turn] of a.turn) if (!FINGER.test(bone) && turn.angleTo(b.turn.get(bone)!) > SEAM.turn * T.MathUtils.DEG2RAD) return null;
  return way;
}
/** Many programs leave the last key of a loop out, because it is the first one again. Then the way from the last pose to the first
 *  is as long as from one key to the next, and here it is gone too. `step`: the frames of a key. */
function withLastKey(frames: Frame[], { k }: Body, step: number): Frame[] {
  const n = frames.length - 1,
    [a, second, before, b] = [0, step, n - step, n].map((i) => frames[Math.max(0, Math.min(n, i))]);
  let gap = 0,
    goes = 0;
  for (const [bone, turn] of a.turn) {
    if (FINGER.test(bone)) continue;
    const far = turn.angleTo(b.turn.get(bone)!),
      moves = (turn.angleTo(second.turn.get(bone)!) + b.turn.get(bone)!.angleTo(before.turn.get(bone)!)) / 2;
    if (far > SEAM.turn * T.MathUtils.DEG2RAD + 1.5 * moves) return frames;
    gap += far;
    goes += moves;
  }
  const gone = b.at.get("hips")!.clone().sub(a.at.get("hips")!),
    aside = Math.abs(gone.x) > Math.max(TRAVELS * k, Math.abs(gone.z)),
    travels = aside || Math.abs(gone.z) > TRAVELS * k,
    way = new T.Vector3(aside ? gone.x : 0, 0, travels && !aside ? gone.z : 0);
  if (gap < goes / 2 || gap > 1.7 * goes || Math.hypot(aside ? gone.z : gone.x, gone.y) > 2 * SEAM.place * k || (travels && comesToRest(frames, way))) return frames;
  way.multiplyScalar((n + step) / n);
  return [
    ...frames,
    ...Array.from({ length: step }, (_, u): Frame => {
      const x = (u + 1) / step;
      return { turn: new Map([...b.turn].map(([bone, turn]) => [bone, turn.clone().slerp(a.turn.get(bone)!, x)])), at: new Map([...b.at].map(([bone, at]) => [bone, at.clone().lerp(a.at.get(bone)!.clone().add(way), x)])) };
    }),
  ];
}
/** Takes the way out, and lets what is left between the ends go over all of the clip. */
function close(frames: Frame[]) {
  const n = frames.length - 1,
    first = frames[0],
    last = frames[n],
    left = new Map([...first.at].map(([bone, at]) => [bone, last.at.get(bone)!.clone().sub(at)])),
    back = new Map([...first.turn].map(([bone, turn]) => [bone, turn.clone().multiply(last.turn.get(bone)!.clone().invert())]));
  for (let i = 1; i < n; i++) {
    const { turn, at } = frames[i];
    for (const [bone, by] of back) turn.get(bone)!.premultiply(new T.Quaternion().slerp(by, i / n));
    for (const [bone, by] of left) at.get(bone)!.addScaledVector(by, -i / n);
  }
  frames[n] = first;
}
