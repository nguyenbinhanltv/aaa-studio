// Rin04's own effects layer, carried with the hero. The V2 world VFX and the
// Huyết Nhật cinematic layer attach here (src/rin04/vfx/).
import * as T from "three";

export function presentation(model: T.Object3D, anchors: Record<string, T.Object3D>) {
  const effects = new T.Group();
  effects.name = "Rin04 effects";
  const hooks: ((camera: T.Camera, take: string, time: number) => void)[] = [];
  return {
    effects,
    anchors,
    /** Attach a per-frame effect driver (VFX port). */
    add(fn: (camera: T.Camera, take: string, time: number) => void) {
      hooks.push(fn);
    },
    draw(camera: T.Camera, take: string, time: number) {
      effects.visible = model.visible;
      if (!effects.visible) return;
      for (const h of hooks) h(camera, take, time);
    },
  };
}
