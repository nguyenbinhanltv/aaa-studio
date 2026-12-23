// One effect of Eteru-ThreeJS-VFX (SunneV, Apache-2.0) as an effect source: one engine plays every effect from a preset of
// settings (vendor/eteru, tools/vite-vfx-vendor.ts). It is drawn from the time alone, so every frame can be scrubbed to
// exactly. In the reference room it goes through the author's own film pass (light above white kept to the end, glow,
// grade), as on the author's site; in the Studio's scene it goes through the Studio's. Reference only.
import * as T from "three";
import type { Placed, VendorEntry, VendorSource } from "./vendor";

/** The presets' settings are the engine's business: the Studio hands them over as they are. */
export type Preset = Record<string, unknown>;
export interface EteruModule {
  createEffect(settings: Preset): { group: T.Group; update(seconds: number): void; setLOD(level: number): void; dispose(): void; readonly duration: number };
  createFilm(gl: T.WebGLRenderer): { draw(scene: T.Scene, camera: T.Camera, seconds: number, settings: Preset): void; dispose(): void };
}
const FPS = 60;

export function eteruSource(entry: VendorEntry, module: EteruModule, preset: Preset, scene: T.Scene, gl: T.WebGLRenderer, camera: T.PerspectiveCamera, redraw: () => void, placed?: Placed): VendorSource {
  const fx = module.createEffect(preset);
  const { group, duration } = fx;
  if (placed && entry.sceneDetail) fx.setLOD(entry.sceneDetail);
  scene.add(group);
  // r180 can reuse the last explicit precision (adapters/vendor.ts): pin the default.
  group.traverse((o) => {
    const m = (o as T.Mesh).material;
    for (const x of Array.isArray(m) ? m : m ? [m] : []) x.precision ??= "highp";
  });
  let film: ReturnType<EteruModule["createFilm"]> | null = null,
    disposed = false,
    shown = 0,
    empty = false;
  function pose(seconds: number) {
    if (disposed) throw Error("Disposed " + entry.id);
    fx.update(seconds);
    if (placed) placed.after(group);
  }
  return {
    id: "vendor:" + entry.id,
    name: entry.name,
    origin: "vendor",
    stage: "room",
    scrub: "pure",
    fps: FPS,
    frames: Math.max(1, Math.ceil(duration * FPS)),
    loop: true,
    root: group,
    markers: [],
    outcomes: [],
    licence: { spdx: "Apache-2.0", holder: "SunneV", page: entry.page, sha256: entry.sha256 },
    layers: () => [],
    setLayer() {},
    async warm() {
      // Its shaders compile side by side, off the page's own thread where the browser can, before the first frame: they
      // draw into the film's target, which is linear, so they are compiled for one.
      const target = new T.WebGLRenderTarget(1, 1),
        before = gl.getRenderTarget();
      pose(duration * 0.4);
      gl.setRenderTarget(target);
      const done = gl.compileAsync(group, camera, scene);
      gl.setRenderTarget(before);
      await done;
      target.dispose();
      if (!disposed) redraw();
    },
    seek(frame) {
      shown = frame / FPS;
      redraw();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      fx.dispose();
      film?.dispose();
    },
    entry,
    pose,
    duration,
    render() {
      film ??= module.createFilm(gl);
      pose(shown);
      if (empty) group.visible = false;
      film.draw(scene, camera, shown, preset);
      group.visible = true;
    },
    own: () => group instanceof T.Object3D,
    blank(on) {
      empty = on;
    },
    seconds: () => shown,
  };
}
