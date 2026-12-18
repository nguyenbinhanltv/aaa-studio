// The game's stage without Rin. She is on stage in the Studio and the test modes only (src/main.ts `withRin`), and
// elsewhere her model, shaders and effect data are never downloaded. The fight still asks where her joints and her
// blade are (contact shadows, the trail, the camera), so they stand where her idle pose (Held_Ready) holds them, in
// the hero's own space, as they did while Qingxiao was the active fighter. Nothing here is drawn.
import * as T from "three";
import { presentation } from "./presentation";
import type { loadRin04 } from "./player";
import type { Take } from "./motion";

// Measured in the game with work/cleanup/rin/measure.mjs (metres).
const AT: Record<string, [number, number, number]> = {
  Head: [-0.0264, 1.5706, 0.0495],
  Hips: [-0.0085, 0.9905, 0.0278],
  Spine2: [-0.069, 1.3766, 0.1705],
  LeftFoot: [0.1372, 0.204, 0.1495],
  RightFoot: [-0.1225, 0.204, -0.1272],
  blade_hilt: [-0.3968, 1.0087, 0.1609],
  blade_tip: [-0.6891, 0.1743, 1.17],
};

export function absentRin04(): Omit<Awaited<ReturnType<typeof loadRin04>>, "vfx"> {
  const scene = new T.Group();
  scene.name = "Rin04 (absent)";
  scene.visible = false;
  const anchors: Record<string, T.Object3D> = {};
  for (const [name, at] of Object.entries(AT)) {
    const node = new T.Object3D();
    node.name = name;
    node.position.set(...at);
    scene.add(node);
    anchors[name] = node;
  }
  const relic = new T.Group();
  relic.position.set(-0.3788, 0.9746, 0.1617);
  scene.add(relic);
  const view = presentation(scene, anchors);
  const take: Take = "Held_Ready";
  return {
    scene,
    animations: [],
    anchors,
    relic,
    tone: { flash: { value: 0 }, rim: { value: new T.Color(0) } },
    advance() {},
    effects: view.effects,
    stage: view,
    take,
    present(camera: T.Camera) {
      view.draw(camera, take, 0, 0);
    },
    snap() {},
    stride: () => 0,
    blend: () => [],
    height: () => 0,
  };
}
