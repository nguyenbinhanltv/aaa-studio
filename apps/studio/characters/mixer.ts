// U2.6: a glTF's own clips on one AnimationMixer, as the timeline plays them. Written for the data-only editor
// (apps/studio/editor.ts) and shared with the packaged Studio's models from this machine and the project's saved GLB
// models (./local.ts), so a GLB's clips play, scrub and hold "Tại chỗ" the same way in both editors.
// "Tại chỗ" freezes only the horizontal root motion: the take as authored, its vertical motion and every joint track
// stay. The root is the first position track on the model's root, a child of it, or a bone whose parent is no bone.
import * as T from "three";

/** The node a clip moves the whole model by, where it stood before, and the track that moves it. */
export interface RootMotion {
  node: T.Object3D;
  origin: T.Vector3;
  keys: T.KeyframeTrack;
}

export function clipMixer(root: T.Object3D, clips: T.AnimationClip[]) {
  clips.forEach((c, i) => {
    if (!c.name) c.name = "Clip " + (i + 1);
  });
  const mixer = new T.AnimationMixer(root);
  let current: T.AnimationAction | undefined;
  let motion: RootMotion | undefined;
  let still = true;
  let looping = false;
  /** Where the mixer last put the root. It writes a value only when it changes, so the root is given it back before
   *  each step: "Tại chỗ" turned off mid-clip, or a seek to the same time, then shows the root where the clip has it. */
  const raw = new T.Vector3();

  function rootMotion(clip: T.AnimationClip): RootMotion | undefined {
    for (const keys of clip.tracks) {
      if (!keys.name.endsWith(".position")) continue;
      const { nodeName } = T.PropertyBinding.parseTrackName(keys.name);
      const node = T.PropertyBinding.findNode(root, nodeName) as T.Object3D | null;
      if (node && (node === root || node.parent === root || (node instanceof T.Bone && !(node.parent instanceof T.Bone)))) return { node, origin: node.position.clone(), keys };
    }
    return undefined;
  }
  /** Step the mixer by `dt` seconds, then hold the root on the spot when "Tại chỗ" is on. */
  function pose(dt: number) {
    if (motion) motion.node.position.copy(raw);
    mixer.update(dt);
    if (!motion) return;
    raw.copy(motion.node.position);
    if (still) {
      motion.node.position.x = motion.origin.x;
      motion.node.position.z = motion.origin.z;
    }
  }
  function stop() {
    mixer.stopAllAction();
    if (motion) motion.node.position.copy(motion.origin);
    current = motion = undefined;
  }

  return {
    clips,
    /** Play a clip from its first frame; false when the model has none by that name. */
    play(name: string) {
      const clip = clips.find((c) => c.name === name);
      if (!clip) return false;
      stop();
      motion = rootMotion(clip);
      if (motion) raw.copy(motion.node.position);
      current = mixer.clipAction(clip).reset();
      current.setLoop(looping ? T.LoopRepeat : T.LoopOnce, looping ? Infinity : 1);
      current.clampWhenFinished = true;
      current.play();
      pose(0);
      return true;
    },
    /** What plays: the clip's name, seconds in, its length. */
    now(): { name: string; t?: number; dur?: number } {
      if (!current) return { name: "" };
      return { name: current.getClip().name, t: current.time, dur: current.getClip().duration };
    },
    /** A clip played once has run out (it holds its last frame). */
    ended: () => !!current && !looping && current.paused && current.time >= current.getClip().duration - 1e-4,
    seek(t: number) {
      if (!current) return;
      current.time = Math.max(0, Math.min(t, current.getClip().duration));
      current.paused = false;
      pose(0);
    },
    /** "Tại chỗ" on or off. */
    inPlace(on: boolean) {
      still = on;
      if (current) pose(0);
    },
    get still() {
      return still;
    },
    /** The editor loops in the mixer (its timeline asks each frame); the Studio plays once and lets the timeline loop. */
    loop(on: boolean) {
      if (looping === on) return;
      looping = on;
      current?.setLoop(on ? T.LoopRepeat : T.LoopOnce, on ? Infinity : 1);
    },
    /** The root the playing clip moves, if any. */
    get motion() {
      return motion;
    },
    update: pose,
    /** Nothing plays; the root is back where it stood. */
    stop,
    /** Stop and forget the model's bindings (before it is given back). */
    dispose() {
      stop();
      mixer.uncacheRoot(root);
    },
  };
}
export type ClipMixer = ReturnType<typeof clipMixer>;
