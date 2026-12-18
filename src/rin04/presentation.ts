// Rin04's own effects layer, carried with the hero. The V2 world VFX and the
// Huyết Nhật cinematic layer attach here (src/rin04/vfx/).
//
// Contract with the game (src/main.ts fills `ctx` before each draw and applies `view` after):
//   ctx.foe          the target's chest, world space (contact effects sit there; miss branch measures to it)
//   ctx.landed       the current move has landed at least once (false: miss branch, no contact effects)
//   ctx.reduceFlash  the "Giảm chớp" setting: white area and screen flash at half
//   ctx.base         her heading without the clip's own yaw (hero.rotation.y - spin), radians
//   view             screen layer the effects ask for this frame (dim, flash, radial blur, shake, invert);
//                    the game limits strong flashes to 3 per second.
import * as T from "three";

export type StageView = {
  dim: number;
  flash: number;
  flashC: [number, number, number];
  blur: number;
  blurAt: T.Vector3 | null;
  shake: number;
  invert: number;
};
/** `staged`: a cutscene drives her (Rin 040: it has its own effects, so the kit moves draw none). */
export type StageCtx = { foe: T.Vector3; landed: boolean; reduceFlash: boolean; base: number; staged: boolean };
/** `run` changes when the same take starts again (the player's serial), so a driver can tell a restart from a continuation. */
export type StageHook = (camera: T.Camera, take: string, time: number, ctx: StageCtx, view: StageView, run: number) => void;

export function presentation(model: T.Object3D, anchors: Record<string, T.Object3D>) {
  const effects = new T.Group();
  effects.name = "Rin04 effects";
  const hooks: StageHook[] = [];
  const ctx: StageCtx = { foe: new T.Vector3(0, 1, -1.6), landed: false, reduceFlash: false, base: 0, staged: false };
  const view: StageView = { dim: 1, flash: 0, flashC: [1, 0.95, 0.85], blur: 0, blurAt: null, shake: 0, invert: 0 };
  return {
    effects,
    anchors,
    ctx,
    view,
    /** Attach a per-frame effect driver (VFX port). */
    add(fn: StageHook) {
      hooks.push(fn);
    },
    draw(camera: T.Camera, take: string, time: number, run = 0) {
      Object.assign(view, { dim: 1, flash: 0, blur: 0, blurAt: null, shake: 0, invert: 0 });
      effects.visible = model.visible;
      if (!effects.visible) return;
      for (const h of hooks) h(camera, take, time, ctx, view, run);
    },
  };
}
