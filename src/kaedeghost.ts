// Kaede's afterimage (milestone 08, step 6): a copy of her body in a crimson dissolve, left where she was when she
// leaves the field (swap out) or dodges. It plays on from the clip and time she had, or holds that pose (rate 0),
// and breaks up over its last 0.22 s. stringblade.ts draws Rin's and Qingxiao's the same way (`doubles`, depart()).
import * as T from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";

export function kaedeGhost(scene: T.Scene, model: T.Object3D, clips: Map<string, T.AnimationClip>, color: string) {
  const root = new T.Group();
  root.name = "Kaede ghost";
  const body = clone(model);
  root.add(body);
  const fade = { value: 0 };
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { fade, color: { value: new T.Color(color) } },
    vertexShader: `
#include <common>
#include <skinning_pars_vertex>
varying vec3 point;
void main(){
#include <skinbase_vertex>
#include <begin_vertex>
#include <skinning_vertex>
  point = transformed;
#include <project_vertex>
}`,
    fragmentShader: `varying vec3 point; uniform vec3 color; uniform float fade;
void main(){
  float d = fract(sin(dot(floor(point * 62.), vec3(5.2, 7.1, 2.1))) * 413.3);
  if (d < 1. - fade) discard;
  gl_FragColor = vec4(color * (0.18 + 0.45 * d + 1.25 * step(fade + d, 1.13)), fade * 0.84);
}`,
  });
  body.traverse((n) => {
    if (!(n instanceof T.Mesh)) return;
    if (n.name.endsWith(" ink")) n.visible = false; // the outline would draw a second, larger ghost
    n.material = mat;
    n.castShadow = n.receiveShadow = false;
    n.frustumCulled = false;
  });
  root.visible = false;
  scene.add(root);
  const mixer = new T.AnimationMixer(body);
  let left = 0, life = 0.42, rate = 1;

  return {
    /** Leave a ghost at `at` (world, feet) facing `yaw`, `alt` above the ground, posed from `clip` at `time`. */
    spawn(at: T.Vector3, yaw: number, alt: number, clip: string, time: number, seconds = 0.42, playRate = 1) {
      const c = clips.get(clip);
      if (!c) return;
      root.position.copy(at);
      root.position.y += alt;
      root.rotation.set(0, yaw, 0);
      mixer.stopAllAction();
      const act = mixer.clipAction(c);
      act.reset().play();
      act.time = Math.min(time, c.duration - 1e-3);
      mixer.update(0);
      root.updateMatrixWorld(true);
      left = life = seconds;
      rate = playRate;
      fade.value = 1;
      root.visible = true;
    },
    update(dt: number) {
      if (left <= 0) return;
      left -= dt;
      if (rate > 0) mixer.update(dt * rate);
      fade.value = Math.min(1, Math.max(0, left / Math.min(0.22, life)));
      root.visible = left > 0;
    },
    clear() {
      left = 0;
      root.visible = false;
    },
    /** start-up warm-up: draw the afterimage once so its shader compiles under the loading screen */
    warm(on: boolean) { // cleanup-r2: warm
      left = 0;
      root.visible = on;
    },
    get left() {
      return Math.max(0, left);
    },
  };
}
