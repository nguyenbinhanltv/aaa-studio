// What a clip does with a person, free of the skeleton it was made for: the turn of each bone away from the T-pose and where the
// joints are, 60 times a second whatever the file has.
import * as T from "three";
import type { Body, Frame } from "./body";
import type { Human } from "./human";
import type { Source } from "./source";
import { FPS } from "./text";

const NONE = new T.Quaternion();

/** The clip on its own body, frame by frame, the last one at its very end. `straight`: its keys are as far apart as that way
 *  allows, and not because the file is slow. */
export function sample(source: Source, clip: T.AnimationClip, straight = false): Frame[] {
  const n = Math.max(1, Math.round(clip.duration * FPS)),
    step = spacing(clip),
    // Between the keys of a slow file a player goes straight, with a kink at each of them. Here it goes round.
    keys = !straight && step > 1.2 / FPS ? Math.max(1, Math.round(clip.duration / step)) : n;
  return framesOf(source, watch(source.root, source.nodes, clip, keys), clip.duration);
}
/** The bones in the root's axes at one moment. */
export type Seen = ReadonlyMap<Human, T.Matrix4>;
/** The same of bones that were seen at evenly spaced moments, the first at the beginning of the clip and the last at its end. */
export function framesOf({ body, space, lying }: Source, seen: readonly Seen[], duration: number): Frame[] {
  const n = Math.max(1, Math.round(duration * FPS)),
    keys = seen.length - 1,
    axes = lying && lies(seen, lying, space) ? lying : space,
    at = seen.map((frame) => ownAxes(frame, axes, body));
  return keys === n ? at : Array.from({ length: n + 1 }, (_, i) => between(at, (i / n) * keys, body));
}
/** The shortest time from one key to the next. */
export function spacing({ tracks, duration }: T.AnimationClip) {
  let least = duration;
  for (const { times } of tracks) for (let i = 1; i < times.length; i++) if (times[i] - times[i - 1] > 1e-3) least = Math.min(least, times[i] - times[i - 1]);
  return least;
}

/** The bones at `n` + 1 moments. The object is left as it was. */
function watch(root: T.Object3D, nodes: ReadonlyMap<Human, T.Object3D>, clip: T.AnimationClip, n: number): Seen[] {
  const mixer = new T.AnimationMixer(root),
    action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1),
    toRoot = new T.Matrix4(),
    seen: Seen[] = [];
  action.play();
  for (let i = 0; i <= n; i++) {
    action.time = (clip.duration * i) / n;
    mixer.update(0);
    root.updateWorldMatrix(true, true);
    toRoot.copy(root.matrixWorld).invert();
    seen.push(new Map(Array.from(nodes, ([bone, node]) => [bone, toRoot.clone().multiply(node.matrixWorld)])));
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  root.updateWorldMatrix(true, true);
  return seen;
}
/** Does the character lie all through the clip as its file does, so that the file has another way up? */
function lies(seen: readonly Seen[], lying: T.Matrix4, standing: T.Matrix4) {
  const up = (space: T.Matrix4) =>
    seen.reduce((sum, frame) => {
      const at = (bone: Human) => new T.Vector3().setFromMatrixPosition(frame.get(bone)!).applyMatrix4(space);
      return sum + at("head").sub(at("hips")).normalize().y;
    }, 0);
  return up(lying) > up(standing);
}
export function ownAxes(frame: Seen, space: T.Matrix4, { rest, tpose }: Body): Frame {
  const turn = new Map<Human, T.Quaternion>(),
    at = new Map<Human, T.Vector3>(),
    m = new T.Matrix4();
  for (const [bone, is] of frame) {
    const place = new T.Vector3(),
      q = new T.Quaternion();
    m.multiplyMatrices(space, is).decompose(place, q, new T.Vector3());
    at.set(bone, place);
    turn.set(bone, q.multiply((tpose.get(bone) ?? NONE).clone().multiply(rest.get(bone)!).invert()).normalize());
  }
  return { turn, at };
}

/** A moment between two keys, on a curve that never goes past one of them. A joint goes round the one it hangs on, not straight. */
function between(keys: readonly Frame[], x: number, { up }: Body): Frame {
  const i = Math.min(Math.floor(x), keys.length - 2),
    four = [Math.max(0, i - 1), i, i + 1, Math.min(keys.length - 1, i + 2)].map((j) => keys[j]),
    turn = new Map<Human, T.Quaternion>(),
    at = new Map<Human, T.Vector3>();
  for (const bone of four[1].turn.keys()) {
    const q = four.map((key) => key.turn.get(bone)!.toArray());
    for (const j of [0, 2, 3]) if (dot(q[j], q[1]) < 0) q[j] = q[j].map((c) => -c) as (typeof q)[number];
    turn.set(bone, new T.Quaternion(...(curve(q, x - i) as [number, number, number, number])).normalize());
  }
  for (const [bone, on] of up) {
    const places = four.map((key) => (on ? key.at.get(bone)!.clone().sub(key.at.get(on)!).applyQuaternion(key.turn.get(on)!.clone().invert()) : key.at.get(bone)!).toArray()),
      place = new T.Vector3(...(curve(places, x - i) as [number, number, number]));
    at.set(bone, on ? place.applyQuaternion(turn.get(on)!).add(at.get(on)!) : place);
  }
  return { turn, at };
}
const dot = (a: readonly number[], b: readonly number[]) => a.reduce((sum, x, c) => sum + x * b[c], 0);
function curve([a, b, c, d]: readonly number[][], t: number) {
  return b.map((_, n) => {
    const before = b[n] - a[n],
      here = c[n] - b[n],
      after = d[n] - c[n],
      // At the ends there is no key before or after: it goes on as it goes there.
      leaves = slope(a === b ? here : before, here),
      comes = slope(here, c === d ? here : after);
    return b[n] + t * (leaves + t * (3 * here - 2 * leaves - comes + t * (leaves + comes - 2 * here)));
  });
}
/** Half of both, and never so steep that it would go past a key. */
const slope = (a: number, b: number) => (a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a + b) / 2, 2 * Math.abs(a), 2 * Math.abs(b)));
