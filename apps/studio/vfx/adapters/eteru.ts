// One effect of Eteru-ThreeJS-VFX (SunneV, Apache-2.0) as an effect source: one engine plays every effect from a preset of
// settings (vendor/eteru, tools/vite-vfx-vendor.ts). It is drawn from the time alone, so every frame can be scrubbed to
// exactly. In the reference room it goes through the author's own film pass (light above white kept to the end, glow,
// grade), as on the author's site; in the Studio's scene it goes through the Studio's. Reference only.
// The user's own colours, size and so on (tweaks.ts) are laid over the preset: retune() builds the effect again in place.
// V7: follow() builds it as several plays of itself, one for each swing, throw or step of the character's clip (follow.ts).
import * as T from "three";
import type { Placed, ReferenceEntry, VendorSource } from "./vendor";
import type { Beat, Plan, Play } from "../follow";
import type { Tweak } from "../tweaks";

/** The presets' settings are the engine's business: the Studio hands them over as they are. */
export type Preset = Record<string, unknown>;
export interface EteruModule {
  createEffect(settings: Preset): { group: T.Group; update(seconds: number): void; setLOD(level: number): void; dispose(): void; readonly duration: number };
  createFilm(gl: T.WebGLRenderer): { draw(scene: T.Scene, camera: T.Camera, seconds: number, settings: Preset): void; dispose(): void };
}
const FPS = 60;
/** The room's background while it draws: its stage covers it, and the engine shows an effect's own sky only in a scene that
 *  has one (Heart of the Asteroid begins in space). */
const BEHIND = new T.Color(0);

export function eteruSource(entry: ReferenceEntry, module: EteruModule, preset: Preset, tweak: Tweak, scene: T.Scene, gl: T.WebGLRenderer, camera: T.PerspectiveCamera, redraw: () => void, placed?: Placed): VendorSource {
  // The effect's own group is replaced by retune(); this one stays, and is what the player and the anchor hold.
  const group = new T.Group();
  let plan: Plan | null = null;
  function make(settings: Preset, play?: Play) {
    const fx = module.createEffect({ ...settings, ...play?.settings });
    if (placed && entry.sceneDetail) fx.setLOD(entry.sceneDetail);
    // r180 can reuse the last explicit precision (adapters/vendor.ts): pin the default.
    fx.group.traverse((o) => {
      const m = (o as T.Mesh).material;
      for (const x of Array.isArray(m) ? m : m ? [m] : []) x.precision ??= "highp";
    });
    play?.dress?.(fx.group);
    group.add(fx.group);
    return { fx, play };
  }
  function build(t: Tweak) {
    const settings = { ...preset, ...t },
      plays = plan?.(t, entry.seconds / (t.rate ?? 1));
    // A clip with nothing to follow keeps one, not shown: its programs are there for the next.
    return { fx: plays?.length ? plays.map((p) => make(settings, p)) : [make(settings)], settings };
  }
  let { fx, settings } = build(tweak);
  /** The effect before the last retune: kept, out of the scene, until the new one has been drawn, so three finds their
   *  programs still there and compiles nothing. */
  let before: { fx: typeof fx; poses: number } | null = null;
  const drop = (list: typeof fx) => {
    for (const { fx } of list) fx.group.removeFromParent(), fx.dispose();
  };
  function rebuild() {
    if (before) drop(before.fx);
    for (const { fx: x } of fx) x.group.removeFromParent();
    before = { fx, poses: 0 };
    ({ fx, settings } = build(tweak));
    redraw();
  }
  scene.add(group);
  let film: ReturnType<EteruModule["createFilm"]> | null = null,
    disposed = false,
    shown = 0,
    empty = false;
  function pose(seconds: number, beat?: Beat) {
    if (disposed) throw Error("Disposed " + entry.id);
    if (before && before.poses++) before = (drop(before.fx), null);
    for (const [i, { fx: x, play }] of fx.entries()) {
      // Without a beat (a warm-up) the first play alone goes through its own seconds.
      const s = beat ? (play?.at(beat) ?? (plan ? -1 : seconds)) : i ? -1 : seconds;
      x.group.visible = s >= 0 && (!beat || s < x.duration);
      if (!x.group.visible) continue;
      x.update(s);
      if (beat) play?.pose?.(x.group, beat);
    }
    if (placed) placed.after(group);
  }
  return {
    id: "vendor:" + entry.id,
    name: entry.name,
    origin: "vendor",
    stage: "room",
    scrub: "pure",
    fps: FPS,
    get frames() {
      return Math.max(1, Math.ceil(fx[0].fx.duration * FPS));
    },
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
        was = gl.getRenderTarget();
      pose(fx[0].fx.duration * 0.4);
      gl.setRenderTarget(target);
      const done = gl.compileAsync(group, camera, scene);
      gl.setRenderTarget(was);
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
      if (before) drop(before.fx);
      drop(fx);
      film?.dispose();
    },
    entry,
    pose,
    get duration() {
      return fx[0].fx.duration;
    },
    retune(t) {
      tweak = t;
      rebuild();
    },
    follow(next) {
      plan = next;
      rebuild();
    },
    render() {
      film ??= module.createFilm(gl);
      pose(shown);
      if (empty) group.visible = false;
      const background = scene.background;
      scene.background = BEHIND;
      film.draw(scene, camera, shown, settings);
      scene.background = background;
      group.visible = true;
    },
    own: () => group instanceof T.Object3D,
    blank(on) {
      empty = on;
    },
    seconds: () => shown,
  };
}
