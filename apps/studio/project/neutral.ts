// The Studio's own stage, for a project that hands it none (its integration's start() returned without mount()): the
// shared renderer (packages/renderer/render.ts) on the Studio's canvas, a scene lit by a room environment and the fixed
// light rig, and a loop that asks the Studio's camera for its frame and steps the Studio's clocks. It carries no
// capability: no fighter, boss, arena, mixer or HUD (docs/architecture/overview.md#project-api).
import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { CameraFrame, ProjectStage } from "../../../packages/project-api";
import { renderer } from "../../../packages/renderer/render";
import { lightRig } from "../../../packages/core/lights";

export function neutralStage(): ProjectStage {
  const r = renderer(),
    { scene, camera, canvas, device } = r;
  // Made before the rig, so it names them: they stay for the whole session (a light added later relinks programs).
  const sky = new T.HemisphereLight(0xf2f4ff, 0x40424a, 0.9);
  sky.name = "sky";
  const key = new T.DirectionalLight(0xffffff, 1.6);
  key.name = "key";
  key.position.set(3, 5, 4);
  scene.add(sky, key, key.target);
  const pmrem = new T.PMREMGenerator(device);
  const room = new RoomEnvironment();
  const probe = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  scene.environment = probe;
  scene.background = new T.Color(0x1b1c20);
  const lights = lightRig(scene);

  let frame: CameraFrame | null = null,
    each: (raw: number) => number = (raw) => raw,
    rate = 1,
    last = 0,
    loop = 0;
  const eye = new T.Vector3(0, 1.6, 4),
    look = new T.Vector3(0, 1, 0),
    lens = { fov: camera.fov };
  function tick(now: number) {
    loop = requestAnimationFrame(tick);
    const wall = last ? Math.min(1 / 24, (now - last) / 1000) : 0;
    last = now;
    each(wall * rate);
    if (frame) {
      // On the wall's time: the camera still turns while a clip is held or the workshop rests the stage (rate 0).
      frame(wall, eye, look, lens);
      camera.position.copy(eye);
      camera.lookAt(look);
      if (camera.fov !== lens.fov) {
        camera.fov = lens.fov;
        camera.updateProjectionMatrix();
      }
    }
    r.render(0, 0);
  }
  canvas.dataset.ready = "true";
  return {
    scene,
    canvas,
    lights,
    view(f, e) {
      frame = f;
      each = e;
      if (!loop) loop = requestAnimationFrame(tick);
    },
    rate(next?: number) {
      if (next !== undefined) rate = next;
      return rate;
    },
    suspend() {
      cancelAnimationFrame(loop);
      loop = 0;
      last = 0;
    },
    resume() {
      if (!loop) loop = requestAnimationFrame(tick);
    },
    dispose() {
      cancelAnimationFrame(loop);
      loop = 0;
      probe.dispose();
      pmrem.dispose();
      device.dispose();
    },
  };
}
