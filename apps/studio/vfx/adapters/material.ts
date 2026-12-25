// A material sample of 00GameDevs (MIT) as an effect source (docs/roadmap.md loop V9): the skill library's
// materials/lab.mjs rebuilt. A shader sample is the file's own demo (createShaderDemo(renderer): its scene, camera,
// pipeline and display pass); an object sample is the lab's object study (the object under a sky light and a sun, the
// camera fitted to its animated bounds, Oil Paint as a pass of its own composer). Both only offer update(dt) from
// their own clock and a reset, so the source steps 1/60 s at a time from the reset: going back resets and steps
// forward again (resim), and a frame is a function of its number. Reference only: "Tham khảo, không phải hiệu ứng
// của dự án này", never attached to a character's kit, no "Đặt vào cảnh" (tools/studio/vfx-scene-ok.json lists none).
import { t } from "../../lang";
import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import type { Pass } from "three/addons/postprocessing/Pass.js";
import type { EffectSource } from "../source";
import type { RoomStage } from "../labhost";

export const REFERENCE = t("Reference, not an effect of this project");
export type View = "after" | "before" | "split";
export interface MaterialEntry {
  id: string;
  kind: "shader" | "object";
  name: string;
  url: string;
  category?: string;
  origin?: string | null;
  animations?: string[];
  sourceEffect?: string;
  version?: string;
  sha256: string;
}
/** A shader sample's demo, as buildDemo() makes it (duck-typed: every file is its own module). */
interface Demo {
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  orbitTarget?: T.Vector3;
  pipeline?: { selectedMaterials?: T.Material[] };
  update(dt: number): void;
  render(o: { view: View }): void;
  resize(w: number, h: number, ratio?: number): void;
  reset?(): void;
  setOptions?(o: Record<string, unknown>): void;
  dispose(): void;
}
/** An object sample's runtime object. */
export interface GameObject {
  group: T.Object3D;
  sockets?: Record<string, unknown>;
  currentAnimation?: string;
  /** A getter in some files, a method in others. */
  cycleDuration?: number | (() => number);
  animationBounds?: T.Box3;
  modelBounds?: T.Box3;
  getAnimationEvents?(name?: string): { name: string; time: number }[];
  onAnimationEvent?(fn: (e: { name: string; time: number }) => void): () => void;
  setAnimation?(name: string, o?: { fade?: boolean }): void;
  setOptions?(o: Record<string, unknown>): void;
  update(dt: number): void;
  dispose(): void;
}
/** What a sample's file exports. */
export interface SampleModule {
  default(arg?: unknown): unknown;
  defaultOptions?: Record<string, unknown>;
}
/** One sample in the room, whichever kind. */
export interface Study {
  readonly camera: T.PerspectiveCamera;
  readonly orbitTarget: T.Vector3;
  /** The demo's scene (shader samples), for the refraction backdrop. */
  readonly scene: T.Scene | null;
  /** The materials the distortion sample refracts (its pipeline's), to hide and show. */
  readonly selected: T.Material[];
  /** The object, for its animations, sockets and options; null for a shader sample. */
  readonly obj: GameObject | null;
  setOptions(o: Record<string, unknown>): void;
  update(dt: number): void;
  render(view: View): void;
  /** Back to time 0 (an object is built again: it has no reset of its own). */
  reset(): void;
  /** The drawing buffer's size in device pixels. */
  resize(width: number, height: number): void;
  dispose(): void;
}

/** A shader sample's own demo, on the room's renderer, in front of the shared stage's backdrop (Studio v3 N2: the demo's
 *  own background colour gives way to it; no floor, as the demo's passes draw its whole scene again with their own
 *  materials). */
export async function shaderStudy(mod: SampleModule, gl: T.WebGLRenderer, stage: RoomStage): Promise<Study> {
  const demo = (await mod.default(gl)) as Demo;
  const dressing = stage.dress(demo.scene, { floorless: true });
  return {
    camera: demo.camera,
    orbitTarget: demo.orbitTarget?.clone() ?? new T.Vector3(),
    scene: demo.scene,
    selected: demo.pipeline?.selectedMaterials ?? [],
    obj: null,
    setOptions: (o) => demo.setOptions?.(o),
    update: (dt) => demo.update(dt),
    render: (view) => demo.render({ view }),
    reset: () => demo.reset?.(),
    // The demo sizes the renderer itself, at a pixel ratio of 1 (the lab gave it device pixels).
    resize: (w, h) => demo.resize(w, h, 1),
    dispose() {
      dressing.dispose();
      demo.dispose();
    },
  };
}

/** The lab's objectStudy(): the object (or, with `oil`, the tree under Oil Paint) in its own small scene, standing on the
 *  shared stage (Studio v3 N2). `events` hears the object's animation events. */
export function objectStudy(mod: SampleModule, gl: T.WebGLRenderer, stage: RoomStage, events: (e: { name: string; time: number }) => void, oil?: SampleModule): Study {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(40, 1, 0.01, 500);
  const sky = new T.HemisphereLight(0xffffff, 0x9293ba, 1.7);
  const sun = new T.DirectionalLight(0xffeee0, 2.1);
  sun.position.set(4, 9, 5);
  scene.add(sky, sun);
  let obj = mod.default() as GameObject,
    unsubscribe = obj.onAnimationEvent?.(events);
  scene.add(obj.group);
  obj.group.updateMatrixWorld(true);
  const box = obj.animationBounds?.clone() ?? obj.modelBounds?.clone() ?? new T.Box3().setFromObject(obj.group);
  const sphere = box.getBoundingSphere(new T.Sphere());
  const radius = sphere.radius,
    center = sphere.center.clone();
  if (!(radius > 0 && Number.isFinite(radius))) throw Error(t("The range of objects is not valid"));
  // The floor under the object's lowest point.
  const dressing = stage.dress(scene, { ground: box.min.y });
  // The composer keeps the renderer's pixel ratio of its making: 1, as the demos draw in device pixels.
  gl.setPixelRatio(1);
  const passes = oil ? [new RenderPass(scene, camera), oil.default() as Pass, new OutputPass()] : [];
  const composer = oil ? new EffectComposer(gl) : null;
  for (const pass of passes) composer!.addPass(pass);
  camera.near = radius / 100;
  camera.far = radius * 100;
  const dir = new T.Vector3(0.52, 0.31, 1).normalize();
  function frame() {
    const fit = Math.atan(Math.tan(T.MathUtils.degToRad(20)) * Math.min(1, camera.aspect));
    camera.position.copy(center).addScaledVector(dir, (radius * 1.04) / Math.sin(fit));
    camera.lookAt(center);
  }
  frame();
  let options: Record<string, unknown> = {};
  return {
    camera,
    orbitTarget: center,
    scene: null,
    selected: [],
    get obj() {
      return obj;
    },
    setOptions(o) {
      options = { ...options, ...o };
      obj.setOptions?.(o);
    },
    update: (dt) => obj.update(dt),
    render(view) {
      if (composer && view !== "before") composer.render(0);
      else gl.render(scene, camera);
    },
    reset() {
      const animation = obj.currentAnimation;
      unsubscribe?.();
      obj.group.removeFromParent();
      obj.dispose();
      obj = mod.default(options) as GameObject;
      unsubscribe = obj.onAnimationEvent?.(events);
      scene.add(obj.group);
      if (animation && obj.currentAnimation !== animation) obj.setAnimation?.(animation, { fade: false });
    },
    resize(w, h) {
      gl.setPixelRatio(1);
      gl.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      composer?.setSize(w, h);
      frame();
    },
    dispose() {
      unsubscribe?.();
      for (const pass of passes) pass.dispose();
      composer?.dispose();
      obj.group.removeFromParent();
      obj.dispose();
      sun.dispose();
      sky.dispose();
      dressing.dispose();
    },
  };
}

const FPS = 60,
  /** A shader sample loops, and so does a prop with no animation: the source shows four seconds of it. */
  SHADER_SECONDS = 4;

/** The sample as an effect source: `redraw` asks the room's viewport for a frame, which calls back the study's render. */
export function materialSource(entry: MaterialEntry, study: Study, redraw: () => void): EffectSource & { entry: MaterialEntry; study: Study; step(): number } {
  let step = 0;
  const seconds = () => {
    const c = study.obj?.cycleDuration,
      length = typeof c === "function" ? c.call(study.obj) : c;
    return length && length > 0 ? length : SHADER_SECONDS;
  };
  /** Frame `target` from the reset, 1/60 s a step; forward from where it is when it can. */
  function advance(target: number) {
    if (target < step) {
      study.reset();
      step = 0;
    }
    while (step < target) {
      study.update(1 / FPS);
      step++;
    }
  }
  const source: EffectSource & { entry: MaterialEntry; study: Study; step(): number } = {
    id: "mat:" + entry.id,
    name: entry.name,
    origin: "vendor",
    stage: "room",
    scrub: "resim",
    fps: FPS,
    // Read each time: an object's length is its animation's.
    get frames() {
      return Math.max(1, Math.round(seconds() * FPS));
    },
    loop: true,
    root: null,
    get markers() {
      const o = study.obj;
      return (o?.getAnimationEvents?.() ?? []).map((e) => ({ frame: e.time * FPS, kind: e.name }));
    },
    outcomes: [],
    licence: { spdx: "MIT", holder: "00GameDevs", page: entry.url, sha256: entry.sha256 },
    layers: () => [],
    setLayer() {},
    async warm() {
      // Draw a moment in, then the start again: the programs of the sample's path are linked before it plays.
      advance(Math.min(30, source.frames - 1));
      redraw();
      await new Promise((r) => requestAnimationFrame(() => r(0)));
      advance(0);
      redraw();
    },
    seek(frame) {
      advance(Math.max(0, Math.round(frame)));
      redraw();
    },
    dispose() {
      study.dispose();
    },
    entry,
    study,
    step: () => step,
  };
  return source;
}
