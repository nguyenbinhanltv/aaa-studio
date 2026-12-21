// Studio v2 A1: the book of test arenas. Three arenas, keys 1 2 3, one fixed set of lights (packages/core/lights.ts): an arena
// is its scene and the intensities it fades the rig's lights to, never a light of its own. All three are built hidden when
// the Studio mounts and compiled once (renderer.compileAsync, into the target the game draws to) before the first switch,
// so switching arenas links no shader program. They share the game's environment probe, baked from the Torii sanctuary
// (packages/renderer/world.ts): reflections on the grid carry Torii's colours, which keeps the baseline pictures comparable.
// Studio v3 N1: arena 1 is the shared stage (apps/studio/stagekit/), where every item opens; the ink-wash stage and the
// old arena are test backdrops the Phòng tập picks (apps/studio/studio.ts).
import * as T from "three";
import "./index.css";
import type { LightRig } from "../../../packages/core/lights";
import { stageKit } from "../stagekit";
import { inkWashStage } from "./ink-wash-stage";
import { legacyGameArena } from "./legacy-game-arena";

export type ArenaId = "neutral-grid" | "ink-wash-stage" | "legacy-game-arena";
export type Ground = "light" | "dark" | "fixed";
export interface Arena {
  readonly id: ArenaId;
  readonly label: string;
  readonly key: "1" | "2" | "3";
  /** Its own objects, in the scene and hidden while another arena is up (the old arena's are the game's). */
  readonly root: T.Object3D;
  /** The rig's lights it fades to on entering. */
  readonly lights: Record<string, number>;
  /** Light or dark ground (the grid's switch), or fixed. */
  readonly ground: Ground;
  enter(): void;
  leave(): void;
}

/** How long a light takes to fade on a switch. */
const FADE_MS = 160;

export function arenaBook(scene: T.Scene, objects: T.Object3D[], rig: LightRig) {
  const neutral = stageKit(scene),
    ink = inkWashStage(scene),
    legacy = legacyGameArena(scene, objects);
  const list: Arena[] = [neutral, ink, legacy];
  // The scene as the game left it.
  let current: Arena = legacy;
  let floorOn = true;

  // The renderer, the camera and the target the scene is drawn into.
  let device: { r: T.WebGLRenderer; camera: T.Camera; target: T.WebGLRenderTarget | null } | null = null;
  const seen: (() => void)[] = [];
  // draws(): the arena's own draw calls in one frame, counted while the scene is drawn.
  let counting: { n: number; done: ((n: number) => void) | null } | null = null;
  const before = scene.onBeforeRender,
    after = scene.onAfterRender;
  scene.onBeforeRender = function (...args) {
    before.apply(this, args);
    const [r, , camera, target] = args as unknown as [T.WebGLRenderer, T.Scene, T.Camera, T.WebGLRenderTarget | null];
    device = { r, camera, target };
    for (const fn of seen.splice(0)) fn();
    if (counting && counting.n < 0) counting.n = 0;
  };
  scene.onAfterRender = function (...args) {
    after.apply(this, args);
    if (counting && counting.n >= 0) {
      counting.done!(counting.n);
      counting = null;
    }
  };
  const drawn = () => new Promise<void>((resolve) => seen.push(resolve));

  function show() {
    // The shared stage keeps its floor under a prop (it stands on the turntable); the ink-wash stage hides its own.
    if (current === neutral) neutral.root.visible = true;
    else if (current !== legacy) current.root.visible = floorOn;
  }
  function set(id: ArenaId) {
    const next = list.find((a) => a.id === id);
    if (!next) throw new Error("no such arena: " + id);
    if (next !== current) {
      current.leave();
      current = next;
      next.enter();
    }
    show();
    rig.fade(next.lights, FADE_MS);
  }

  let warmed = false;
  /** Compile the arenas (and `extra`, the weapon stand) once, hidden, as the game draws: into its target, with its lights. */
  async function warm(extra: T.Object3D[]) {
    await drawn();
    // Out of the frame being drawn.
    await new Promise((resolve) => setTimeout(resolve));
    const { r, camera, target } = device!;
    const was = r.getRenderTarget();
    r.setRenderTarget(target);
    const jobs = [neutral.root, ink.root, ...extra].map((o) => r.compileAsync(o, camera, scene));
    r.setRenderTarget(was);
    await Promise.all(jobs);
    warmed = true;
  }

  /** The arena's own draw calls in the next frame: its objects and the background (the one draw with no parent), as the
   *  empty arena would make them. Counted at the renderer's draw call, so nothing in the scene changes. */
  async function draws() {
    const r = device!.r,
      direct = r.renderBufferDirect;
    const c: { n: number; done: ((n: number) => void) | null } = { n: -1, done: null };
    const n = new Promise<number>((resolve) => (c.done = resolve));
    r.renderBufferDirect = function (camera, s, geometry, material, object, group) {
      if (counting === c && c.n >= 0) {
        let p: T.Object3D | null = object;
        while (p && p !== current.root) p = p.parent;
        if (p || !object.parent) c.n++;
      }
      return direct.call(this, camera, s, geometry, material, object, group);
    };
    counting = c;
    try {
      return await n;
    } finally {
      r.renderBufferDirect = direct;
    }
  }

  return {
    list,
    /** The shared stage (apps/studio/stagekit/). */
    kit: neutral,
    get current() {
      return current;
    },
    set,
    /** The shared stage's mode (Sáng "light", Tối "dark"); the other arenas keep theirs. */
    ground(g: "light" | "dark") {
      neutral.setMode(g);
    },
    get groundOf() {
      return neutral.mode;
    },
    /** The ink-wash stage's own objects off (a weapon is on the stand) or on; the shared stage keeps its floor. */
    floor(on: boolean) {
      floorOn = on;
      show();
    },
    warm,
    get warmed() {
      return warmed;
    },
    draws,
    programs: () => device?.r.info.programs?.length ?? 0,
  };
}
