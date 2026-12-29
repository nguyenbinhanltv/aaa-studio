// A third-party reference effect, createVFX(options) with update(dt), as an effect source (docs/studio/guide.md).
// The skill library's preview.mjs rebuilt: to go back it resets and steps forward 1/30 s at a time (resim); an effect
// with its own seek or seekVisual is drawn from the time alone (pure). Reference only: not one of Vesper's effects,
// never attached to a character's kit.
import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Pass } from "three/addons/postprocessing/Pass.js";
import type { Beat, Plan } from "../follow";
import type { EffectSource } from "../source";
import type { Tweak } from "../tweaks";

interface Entry {
  id: string;
  /** Eteru: which preset of its engine. */
  preset?: number;
  /** Eteru: how much its engine leaves out in the Studio's scene (its detail levels, 0 all to 3 least), for an effect
   *  that costs more than a skill may when a fight is watched close (docs/planning/vfx-library.md). */
  sceneDetail?: number;
  /** Eteru: its GPU time seen as close as a fight is, the middle and the highest over its length, in ms
   *  (tools/studio/vfx-cost.mjs); `sceneGpu` at `sceneDetail`. */
  gpu?: [number, number];
  sceneGpu?: [number, number];
  /** Eteru: settings that change nothing in this effect, "turbulence" or "colors.0" (tools/studio/vfx-settings.mjs). */
  fixed?: string[];
  /** Eteru: its preset's element, whether it goes on until it is stopped, and its three colours (dark, main, bright).
   *  The other source's are in tags.ts. */
  element?: string;
  loop?: boolean;
  colors?: string[];
  name: string;
  category: string;
  seconds: number;
}

export type ReferenceEntry = Entry & { from: "00gamedevs" | "eteru"; page: string; sha256: string };
export type VendorEntry = ReferenceEntry | (Entry & { from: "studio"; frames: number; markers: { frame: number; kind: string }[] });
/** Where an effect placed in the Studio's scene goes: called after each pose. */
export interface Placed {
  origin: T.Vector3;
  /** The origin is on the ground, not at a hand or a blade. */
  ground(): boolean;
  /** V7: where the character's own blade is at a second of its clip, its grip and its point; false when it has none. */
  blade(seconds: number, grip: T.Vector3, tip: T.Vector3): boolean;
  after(group: T.Object3D): void;
}
/** A reference effect as the reference room and the Studio's scene use it. */
export type VendorSource = EffectSource & {
  entry: VendorEntry;
  render(): void;
  /** The effect at `seconds`, not drawn: for an instance in the Studio's scene, which the Studio draws. */
  pose(seconds: number, beat?: Beat): void;
  duration: number;
  seconds: () => number;
  own(): boolean;
  blank(on: boolean): void;
  /** Eteru: build it again with these settings over its preset's, in place. */
  retune?(tweak: Tweak): void;
  /** Eteru: build it as the plays of a plan, each drawn at its own second of a beat, or as itself again (null). */
  follow?(plan: Plan | null): void;
};
/** What the files export: duck-typed, since every file is its own module. */
interface Vfx {
  group?: T.Object3D;
  duration?: number;
  visualDuration?: number;
  phase?: string;
  lifecycle?: { start?: number };
  reset(): void;
  update(dt: number, camera: T.Camera): void;
  dispose(): void;
  seek?(t: number, camera: T.Camera): void;
  seekVisual?(t: number): void;
  render?(gl: T.WebGLRenderer, scene: T.Scene, camera: T.Camera): void;
  trigger?(at: { x: number; y: number }): void;
  setTarget?(o: T.Object3D): void;
  setSubjects?(scene: T.Scene, camera: T.Camera, list: T.Object3D[]): void;
  attachWeapon?(o: T.Object3D, at: { base: number[]; tip: number[] }): void;
  setDirection?(d: T.Vector3, speed: number): void;
  hit?(at: T.Vector3): void;
  setEndpoints?(a: T.Vector3, b: T.Vector3): void;
  setProgress?(u: number): void;
  setCameraPosition?(p: T.Vector3): void;
  prepare?(gl: T.WebGLRenderer): void;
}
const STEP = 1 / 30,
  X = new T.Vector3(1, 0, 0);

/** A pass that draws nothing: it shows or hides an object of the scene between two passes of a composer. */
function seen(object: () => T.Object3D | undefined, visible: boolean): Pass {
  const p = new Pass();
  p.needsSwap = false;
  p.render = () => {
    const o = object();
    if (o) o.visible = visible;
  };
  return p;
}

/** The effect `make()` built, mounted in `scene` and drawn by `gl` with `camera`; `redraw` asks the room's viewport for a
 *  frame, which calls back render(). With `placed` (Studio v2 V4, "Đặt vào cảnh"), `scene` is the Studio's own: only
 *  the effect's objects are touched, the stand-in weapon turns about `placed.origin` (1.3 m over it where that is the
 *  ground, `placed.ground()`), and after each pose(seconds) `placed.after` moves the group there. */
export function vendorSource(
  entry: ReferenceEntry,
  make: (options: object) => unknown,
  scene: T.Scene,
  gl: T.WebGLRenderer,
  camera: T.PerspectiveCamera,
  redraw: () => void,
  placed?: Placed,
): VendorSource {
  const { id } = entry;
  const fx = make({}) as Vfx;
  const eye = new T.Vector3(),
    grip = new T.Vector3(),
    tip = new T.Vector3();
  const pass = id === "impact-frame";
  const weapon = fx.attachWeapon ? new T.Object3D() : null;
  const projectile = entry.category === "projectile" && !!fx.setDirection;
  const target = entry.category === "screen" ? new T.Mesh(new T.OctahedronGeometry(1.1), new T.MeshStandardMaterial({ color: 0x74eaff })) : null;
  if (target) {
    target.position.y = 1.4;
    scene.add(target);
    fx.setTarget?.(target);
  }
  if (!pass && fx.group) scene.add(fx.group);
  // r180 can reuse the last explicit precision (Thunderstorm uses mediump): pin the default.
  (placed && fx.group ? fx.group : scene).traverse((o) => {
    const m = (o as T.Mesh).material;
    if (!m) return;
    for (const x of Array.isArray(m) ? m : [m]) x.precision ??= "highp";
  });
  if (weapon) {
    scene.add(weapon);
    fx.attachWeapon!(weapon, { base: [0.4, 0, 0], tip: [3, 0, 0] });
  }
  // The gallery's scale for the remote stellar explosion.
  fx.group?.scale.setScalar(id === "stellar-explosion" ? 0.018 : 1);
  let prepared = false,
    disposed = false,
    elapsed = 0,
    composer: EffectComposer | null = null,
    output: OutputPass | null = null,
    launch: number | null = null;
  function reset() {
    elapsed = 0;
    fx.reset();
    if (pass) fx.trigger?.({ x: 0.5, y: 0.5 });
    if (projectile) {
      launch = id === "electric-magic-arrow-strike" ? null : fx.lifecycle?.start || 0;
      fx.group!.position.set(-3, 1, 0);
      if (launch !== null) fx.setDirection!(new T.Vector3(1, 0, 0), 0);
    }
    if (fx.setEndpoints && !fx.seek) fx.setEndpoints(new T.Vector3(-3, 1, 0), new T.Vector3(3, 1, 0));
  }
  if (!fx.seek) reset();
  function advance(seconds: number) {
    if (seconds < elapsed) reset();
    // The sweep of a real blade is over in a tenth of a second: finer steps keep its trail round.
    const step = weapon && placed?.blade(seconds, grip, tip) ? STEP / 4 : STEP;
    while (elapsed < seconds) {
      const next = Math.min(seconds, elapsed + step);
      if (weapon && placed?.blade(next, grip, tip)) {
        // The weapon it was given runs from 0.4 to 3 along x: laid over the character's own.
        tip.sub(grip);
        weapon.scale.setScalar(tip.length() / 2.6);
        weapon.quaternion.setFromUnitVectors(X, tip.normalize());
        weapon.position.copy(grip).addScaledVector(tip, -0.4 * weapon.scale.x);
        weapon.updateMatrixWorld(true);
      } else if (weapon) {
        weapon.scale.setScalar(1);
        weapon.position.set(0, !placed || placed.ground() ? 1.3 : 0, 0);
        if (placed) weapon.position.add(placed.origin);
        weapon.rotation.set(0, next * 5, 0.35 * Math.sin(next * 5));
        weapon.updateMatrixWorld(true);
      }
      if (projectile && launch === null && fx.phase === "active") {
        launch = elapsed;
        fx.setDirection!(new T.Vector3(1, 0, 0), 0);
      }
      if (projectile && launch !== null) {
        const u = Math.min(1, Math.max(0, next - launch));
        fx.group!.position.x = -3 + 6 * u;
        if (u === 1 && elapsed < launch + 1) fx.hit?.(new T.Vector3(3, 1, 0));
      }
      fx.setProgress?.(next / entry.seconds);
      fx.update(next - elapsed, camera);
      elapsed = next;
    }
  }
  function pose(seconds: number) {
    if (disposed) throw Error("Disposed " + id);
    if (!prepared) {
      if (id === "interactive-ground-fog") fx.prepare?.(gl);
      if (pass) {
        fx.setSubjects?.(scene, camera, target ? [target] : []);
        composer = new EffectComposer(gl);
        composer.addPass(new RenderPass(scene, camera));
        // The shared stage (stagekit's ownStage, opaque custom shaders) is drawn, then hidden while the pass reads the
        // scene's opaque meshes for its mask, which refuses a custom shader; it shows again for the next frame.
        const stage = () => scene.getObjectByName("stage:own");
        composer.addPass(seen(stage, false));
        composer.addPass(fx as unknown as Pass);
        composer.addPass(seen(stage, true));
        output = new OutputPass();
        composer.addPass(output);
      }
      prepared = true;
    }
    // The gallery's drift of the stellar explosion back to the centre.
    if (id === "stellar-explosion" && fx.group) {
      const k = 1 - T.MathUtils.smoothstep(seconds, 6.82, 7.22);
      fx.group.position.set(124 * 0.018 * k, -0.12 * k, -198 * 0.018 * k);
    }
    fx.setCameraPosition?.(camera.getWorldPosition(eye));
    if (fx.seekVisual) fx.seekVisual(seconds);
    else if (fx.seek) fx.seek(seconds, camera);
    else advance(seconds);
    if (placed && fx.group) placed.after(fx.group);
  }
  function draw(seconds: number) {
    pose(seconds);
    if (composer) {
      composer.setSize(gl.domElement.clientWidth, gl.domElement.clientHeight);
      composer.render(0);
    } else if (id !== "dark-annihilation-beam" && fx.render) fx.render(gl, scene, camera);
    else gl.render(scene, camera);
  }
  const duration = fx.visualDuration || fx.duration || entry.seconds;
  let shown = 0,
    empty = false;
  return {
    id: "vendor:" + id,
    name: entry.name,
    origin: "vendor",
    stage: "room",
    scrub: fx.seek || fx.seekVisual ? "pure" : "resim",
    fps: 30,
    frames: Math.max(1, Math.ceil(duration * 30)),
    loop: true,
    // The cost meter (apps/studio/perf.ts) hides and shows it; the player never adds a room source to the Studio's scene.
    root: fx.group ?? null,
    markers: [],
    outcomes: [],
    licence: { spdx: "MIT", holder: "00GameDevs", page: entry.page, sha256: entry.sha256 },
    layers: () => [],
    setLayer() {},
    async warm() {
      // Compile on the path the effect draws with, at a moment its layers show, then back to where it was.
      const was = shown;
      shown = Math.min(duration * 0.5, entry.seconds);
      redraw();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      shown = was;
      redraw();
    },
    seek(frame) {
      shown = frame / 30;
      redraw();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      fx.group?.removeFromParent();
      weapon?.removeFromParent();
      fx.dispose();
      output?.dispose();
      composer?.dispose();
      if (target) {
        target.removeFromParent();
        target.geometry.dispose();
        target.material.dispose();
      }
    },
    entry,
    pose,
    duration,
    render() {
      if (!empty) return draw(shown);
      // The stage alone, for the tests' "differs from the empty room".
      const g = fx.group,
        was = g?.visible;
      if (g) g.visible = false;
      gl.render(scene, camera);
      if (g) g.visible = was!;
    },
    // One three for the app and the effect: its group is the app's Object3D, or, for a screen pass, the app's Pass.
    own: () => (fx.group ? fx.group instanceof T.Object3D : (fx as unknown) instanceof Pass),
    blank(on) {
      empty = on;
    },
    seconds: () => shown,
  };
}
