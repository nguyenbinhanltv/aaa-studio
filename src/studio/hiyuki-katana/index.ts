// HIYUKI's katana skill in the Studio: the training dummy, the effects and the sound of clip ue_katana_iai, after the
// UE Niagara reference (work/vfx-ref/hiyuki/ue-katana-iai). avatar.ts prepares it when HIYUKI loads and
// drives it by the clip frame; nothing here keeps time of its own.
import * as T from "three";
import { iaiFace } from "./face";
import { stage } from "../hiyuki-combat/stage";
import { bindFlashes } from "./flash";
import { katanaFx, type Track } from "./fx";
import type { katanaSfx } from "./sfx";

export const KATANA_CLIP = "ue_katana_iai";
const FPS = 30;

/** Samples where the blade and hips are on every frame of the clip, in the space of `space` (her body group). */
function sample(mixer: T.AnimationMixer, action: T.AnimationAction, model: T.Object3D, grip: T.Object3D, hips: T.Object3D, space: T.Object3D, frames: number): Track {
  const tr: Track = { tip: [], base: [], hips: [] };
  action.reset().play();
  for (let f = 0; f < frames; f++) {
    action.time = f / FPS;
    mixer.update(0);
    model.updateMatrixWorld(true);
    tr.tip.push(space.worldToLocal(grip.localToWorld(new T.Vector3(-.00025947, .7942165, -.1604652))));
    tr.base.push(space.worldToLocal(grip.localToWorld(new T.Vector3(0, 0.06, 0))));
    tr.hips.push(space.worldToLocal(hips.getWorldPosition(new T.Vector3())));
  }
  action.time = 0;
  mixer.update(0);
  return tr;
}

export function katanaSkill(o: { sfx: ReturnType<typeof katanaSfx>; mixer: T.AnimationMixer; action: T.AnimationAction; model: T.Object3D; grip: T.Object3D; hips: T.Object3D; body: T.Object3D; duration: number }) {
  o.body.updateMatrixWorld(true);
  const face = iaiFace(o.model);
  const frames = Math.round(o.duration * FPS) + 1;
  const track = sample(o.mixer, o.action, o.model, o.grip, o.hips, o.body, frames);
  o.action.stop();
  const fx = katanaFx(track);
  // Keep the white steel and frost readable even on the light Studio floor.
  // The stand is detached along with the dummy when the user switches clips.
  const stand = stage();
  fx.group.add(stand.root);
  bindFlashes(fx.group);
  // Keep the stand's light count stable. Otherwise Three recompiles all lit materials
  // on the first cut, even those that do not belong to the skill.
  o.body.add(fx.light);
  const sfx = o.sfx;
  // Where to put her so the camera, aimed at her spot, sees the whole skill: the middle of her start, the dummy and
  // where she ends.
  const D = fx.dummyAt;
  const shift = new T.Vector3(-(track.hips[0].x + D.x + track.hips[frames - 1].x) / 3, 0, -(track.hips[0].z + D.z + track.hips[frames - 1].z) / 3);
  return {
    shift,
    show(on: boolean) {
      if (on) {
        if (!fx.group.parent) o.body.add(fx.group);
        sfx.prepare();
      } else {
        fx.light.intensity = 0;
        fx.group.removeFromParent();
        sfx.stop();
        face(0);
      }
    },
    /** t: clip time in seconds; playing: false for a seek. */
    update(t: number, playing: boolean, rate = 1) {
      const f = Math.max(0, Math.min(frames - 1, t * FPS));
      stand.update(o.hips, D);
      fx.update(f);
      face(f, sfx.update(f, playing, rate));
    },
    group: fx.group,
    sfxReady: sfx.ready,
  };
}
