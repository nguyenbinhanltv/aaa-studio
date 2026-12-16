// Port of the approved 08G preview. All geometry is local to the moving hero.
import * as T from "three";
import { setupNPR } from "./npr.js";
import { ritual } from "./ritual.js";
import { corona } from "./corona.js";

export async function presentation(model, relic, nodes, tone) {
  const state = {
    acting: { value: new T.Vector3(0.8, 0.49, 0.26) },
    split: { value: 0 },
    rim: { value: 1 },
    veil: { value: 1 },
    elev: { value: (26 * Math.PI) / 180 },
    mode: { value: 1 },
    angle: { value: (-38 * Math.PI) / 180 },
  };
  const light = await setupNPR(model, state, 1);
  const effects = new T.Group(),
    local = new T.Camera();
  effects.name = "Golden Eclipse 08G";
  const magic = ritual(effects, local),
    ornament = corona(effects, local);
  magic.bind(model);

  return {
    effects,

    draw(camera, meta, time) {
      effects.visible = model.visible;
      if (!effects.visible) return;
      effects.getWorldQuaternion(local.quaternion).invert().multiply(camera.quaternion);
      local.updateMatrixWorld();
      state.rim.value = 1 + tone.flash.value + tone.rim.value.r;

      light(camera);
      ornament.update(meta, time, true, true, relic, nodes);
      magic.update(meta.beats ? meta : null, time, true, true);
    },
  };
}
