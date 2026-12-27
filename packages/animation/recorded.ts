// A recorded motion free of any body: what a file holds and what is laid on another character (transfer.ts).
import * as T from "three";
import type { Body, Frame } from "./body";
import { contactsOf, type Contacts } from "./contacts";
import type { Human, Side } from "./human";
import type { Span } from "./keys";
import { sample } from "./sample";
import type { Refused, Source } from "./source";
import { stoodOf } from "./stands";
import { FPS } from "./text";
import { toldOf, type Told } from "./told";

export interface Recorded {
  /** 60 a second, on a floor at 0. Metres on a leg of the texts, in the axes of the person: +x its left, +z its front. A loop has
   *  its first frame once more at its end and stays over one spot. */
  frames: Frame[];
  loop: boolean;
  /** Metres a second that it travels, on such a leg. */
  speed: number;
  /** When each foot stands. */
  stands: Record<Side, Span[]>;
  /** What each hand lies on, and when both hold one thing. */
  rests: Contacts["rests"];
  hilts: Contacts["hilts"];
  /** What the recording does on its own body, whatever becomes of it on another. */
  own: Told;
  /** The skeleton in its T-pose: from the joint before to each joint, and for the hips from the floor. */
  offset: ReadonlyMap<Human, T.Vector3>;
}

/** What a clip does with the character it was made for. */
export function recordedOf(source: Source, clip: T.AnimationClip): Recorded | Refused {
  if (!turnsAny(source, clip)) return { refused: "clip", missing: [] };
  const { body } = source,
    { up } = body,
    seen = sample(source, clip),
    loop = closes(seen, body);
  if (loop) close(seen);
  const { floor, belt, stands } = stoodOf(body, seen, loop !== null, ((loop?.z ?? 0) / (seen.length - 1)) * FPS),
    size = 1 / body.k,
    offset = new Map<Human, T.Vector3>(),
    back = new T.Quaternion();
  for (const [bone, on] of up) {
    const sum = new T.Vector3();
    // Some files stretch their bones a little, or have other lengths in the clip than in the skin.
    if (on) for (const { turn, at } of seen) sum.add(at.get(bone)!.clone().sub(at.get(on)!).applyQuaternion(back.copy(turn.get(on)!).invert()));
    offset.set(bone, sum.multiplyScalar(size / seen.length));
  }
  // The legs hang straight down in the T-pose, and the ankles are as high as they were at rest.
  const legs = (["UpperLeg", "LowerLeg", "Foot"] as const).reduce((sum, limb) => sum + offset.get(`left${limb}`)!.y, 0);
  offset.set("hips", new T.Vector3(0, (body.at.get("leftFoot")!.y - standsAt(body)) * size - legs, 0));
  // The first frame of a loop is its last one too, and is moved once.
  const each = [...new Set(seen)].flatMap(({ at }) => [...at.values()]);
  for (const place of each) place.y -= floor;
  const touched = contactsOf(body, seen),
    own = toldOf(body, seen, { stands, speed: belt, loop: loop !== null }, 0);
  for (const place of each) place.multiplyScalar(size);
  return { frames: seen, loop: loop !== null, speed: belt * size, stands, ...touched, own, offset };
}
/** The height of its soles at rest. */
export const standsAt = ({ soles }: Body) => Math.min(...[...soles.left, ...soles.right].map(({ at }) => at.y));

function turnsAny({ root, nodes }: Source, clip: T.AnimationClip) {
  const own = new Set(nodes.values());
  return clip.tracks.some(({ name }) => {
    const { nodeName, propertyName } = T.PropertyBinding.parseTrackName(name);
    return propertyName === "quaternion" && own.has(T.PropertyBinding.findNode(root, nodeName) as T.Object3D);
  });
}

// ---- Loops --------------------------------------------------------------------------------------------------------------
/** What the last frame may be beside the first one, degrees and metres on a leg of the texts. */
const SEAM = { turn: 4, place: 0.02 };
/** A clip is a loop when its last frame is its first one again, but for a way straight on that it has gone. That way, or null for
 *  a clip that ends elsewhere. */
function closes(frames: readonly Frame[], { k }: Body): T.Vector3 | null {
  const a = frames[0],
    b = frames[frames.length - 1],
    way = b.at.get("hips")!.clone().sub(a.at.get("hips")!);
  if (Math.abs(way.y) > SEAM.place * k || Math.abs(way.x) > SEAM.place * k + 0.05 * Math.abs(way.z)) return null;
  for (const [bone, turn] of a.turn) if (!/Thumb|Index|Middle|Ring|Little/.test(bone) && turn.angleTo(b.turn.get(bone)!) > SEAM.turn * T.MathUtils.DEG2RAD) return null;
  // A clip that stands still is no way of going, and one that has gone a hand's breadth is no walk.
  return Math.abs(way.z) > 0.15 * k ? way.setX(0).setY(0) : new T.Vector3();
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
