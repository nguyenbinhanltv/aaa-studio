// The eyes of a character that stands: it blinks and looks about a little. They are tracks of the clip itself and come from
// the frame alone, so a film, a picture and a link of one frame show the same face. What the user sets by hand is put on
// the face after the clip (../rig.ts) and wins.
import * as T from "three";
import { VRMExpressionPresetName as Face, type VRM } from "@pixiv/three-vrm";
import { BREATHS } from "../../../packages/animation/breath";
import { FPS, timesOf } from "../../../packages/animation/clip";
import type { Entry } from "../../../packages/animation/text";

/** The frames of a held pose at which the lids begin to fall, unevenly, as people blink. 0.12 s down, a moment shut, 0.2 s up. */
const BLINKS = [46, 171, 247];
const DOWN = 7,
  SHUT = 2,
  UP = 12;
/** What the eyes look at and when: how far to the left and up it is, degrees. The file says how far its eyes turn for that,
 *  a third as much as a rule. They jump, best behind shut lids, so many frames after those
 *  began to fall, and are back at the end. A longer motion has as many of both, further apart. */
const LOOKS: readonly (readonly [frame: number, left: number, up: number])[] = [
  [52, 12, -4],
  [118, 4, 1],
  [177, -12, 3],
  [253, 0, 0],
];
const JUMP = 3,
  BEHIND = 6;

/** None for a motion that is over in a second or two: played again and again it would blink like nobody does. */
export function eyesOf(vrm: VRM, { is }: Pick<Entry, "is">): T.KeyframeTrack[] {
  const long = timesOf(is).frames / BREATHS;
  if (long < 1) return [];
  const later = (f: number) => Math.round(f * long),
    tracks: T.KeyframeTrack[] = [],
    faces = vrm.expressionManager,
    /** Some files name an expression and leave it empty. */
    has = (face: Face) => !!faces?.getExpression(face)?.binds.length,
    lids = has(Face.Blink) ? [Face.Blink] : [Face.BlinkLeft, Face.BlinkRight].filter(has),
    at = [0, ...BLINKS.map(later).flatMap((f) => [f, f + DOWN, f + DOWN + SHUT, f + DOWN + SHUT + UP])],
    shut = [0, ...BLINKS.flatMap(() => [0, 1, 1, 0])];
  for (const lid of lids) tracks.push(new T.NumberKeyframeTrack(faces!.getExpressionTrackName(lid)!, at.map((f) => f / FPS), shut));
  // loadVrm() (../characters/vrm.ts) hangs on the model what a clip turns to move the eyes.
  const gaze = vrm.lookAt && vrm.scene.children.find((o) => o.type === "VRMLookAtQuaternionProxy");
  if (gaze) {
    const way = (left: number, up: number) => new T.Quaternion().setFromEuler(new T.Euler(-up * T.MathUtils.DEG2RAD, left * T.MathUtils.DEG2RAD, 0, "YXZ")).toArray(),
      was = [way(0, 0), ...LOOKS.map(([, left, up]) => way(left, up))];
    tracks.push(new T.QuaternionKeyframeTrack(`${gaze.name}.quaternion`, [0, ...LOOKS.map(([f]) => later(f - BEHIND) + BEHIND).flatMap((f) => [f, f + JUMP])].map((f) => f / FPS), [...was[0], ...LOOKS.flatMap((_, i) => [...was[i], ...was[i + 1]])]));
  }
  return tracks;
}
