// The render-hook registry (Studio upgrade U4.1): the one owner of a scene's onBeforeRender and onAfterRender. A Studio
// module that must act each time a scene is drawn registers a hook under a declared id; the registry runs every hook in
// the order of ORDER below, whatever order the modules were built in. No other module assigns or wraps a scene's
// onBeforeRender or onAfterRender (tests/studio-render-hooks.mjs fails the build if one does); per-object hooks (a
// mesh's onBeforeRender) stay where they are.
//
// three calls scene.onBeforeRender after it has updated the world matrices and before it draws anything, and
// scene.onAfterRender once the scene is drawn (before the post passes the game runs after render()). Per frame the
// registry walks fixed arrays: nothing is allocated, and a hook added or removed replaces its slot's array (copy on
// write), so a hook may remove itself or another while the frame runs.
import type * as T from "three";

export type When = "before" | "after";
/** onBeforeRender: `pose` writes the subject's pose; `afterPose` reads the frame's renderer, camera and pose and holds
 *  the Studio's values over the game's; `overlay` changes what this one draw shows. onAfterRender: `close` puts back what
 *  the draw changed and ends its counts; `overlay` draws more into the frame; `measure` reads the frame as drawn. */
export type Phase = "pose" | "afterPose" | "overlay" | "close" | "measure";
/** renderer, scene, camera and, before the draw, the render target three draws into. */
export type RenderHook = (renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera, target?: T.WebGLRenderTarget | null) => void;

/** The declared order. It is the order the old chains ran in on the Studio page (each module wrapped the hook before it,
 *  so the order followed construction in apps/studio/studio.ts, except the inspector and the move layers, which ran
 *  their own part first), recorded once so it no longer depends on construction. `scene.prior` is a hook the scene
 *  already had when the registry took it over (none on the Studio's stages). Change an entry only with its reason. */
export const ORDER = {
  before: [
    ["pose", "inspect.attach"], // Soi clip's attached clip poses the subject after the game's update (apps/studio/inspect.ts)
    ["pose", "scene.prior"],
    ["afterPose", "local.device"], // the renderer, camera and target for compiling a local model (characters/local.ts)
    ["afterPose", "arenas.device"], // the same for the arena warm-up; resolves drawn() and starts draws() (arenas/index.ts)
    ["afterPose", "proportion.gizmo"], // Xưởng nhân vật's Tỉ lệ step: guides hidden, gizmo placed for this camera
    ["afterPose", "rig.hold"], // held blendshapes and the gaze over the game's (rig.ts)
    ["afterPose", "motion.sample"], // Chuyển động and the inspector's markers read the pose (motion.ts)
    ["afterPose", "shader.hold"], // held uniforms over the game's writes (shaderlab.ts)
    ["overlay", "layers.hide"], // Kỹ năng VFX's layers that are off, hidden for this draw alone (vfx/layers.ts)
    ["overlay", "vfx.place"], // placed library effects follow their anchors (vfx/place.ts)
    ["overlay", "versions.draw"], // the clip as it was, posed after the model, and the effects hidden (versions/ghost.ts)
    ["overlay", "film.hide"], // the Studio's own lines are not in a film (video/record.ts)
  ],
  after: [
    ["close", "film.show"], // what film.hide hid is shown again
    ["close", "versions.back"], // the effects versions.draw hid are shown again
    ["close", "layers.show"], // what layers.hide hid is shown again
    ["close", "scene.prior"],
    ["close", "arenas.count"], // draws() ends its count
    ["overlay", "proportion.views"], // the Tỉ lệ step's front and side views drawn over the frame
    ["overlay", "reference.over"], // the model drawn flat under the approved picture (avatar/steps/reference.ts)
    ["measure", "film.hear"], // the second of the clip in this frame, for a film's sound (video/sound.ts)
    ["measure", "perf.sample"], // Hiệu năng's frame sample (perf.ts)
    ["measure", "perf.room"], // the same for a room's own scene (perf.ts watch)
    ["measure", "measure.read"], // Số đo reads the finished canvas in a microtask (measure.ts)
    ["measure", "reference.lay"], // the reference video goes with the camera that Số đo has just seen (refvideo.ts)
    ["measure", "pick.eye"], // the camera of the last picture, for what lies under a point of it (mount/pickmenu.ts)
    ["measure", "qa.read"], // Kiểm thử's per-frame hooks and its next-frame copy (qa.ts)
  ],
} as const satisfies Record<When, readonly (readonly [Phase, string])[]>;

export type HookId<W extends When> = (typeof ORDER)[W][number][1];

export interface HookRow {
  when: When;
  phase: Phase;
  id: string;
  /** How many hooks are registered under the id now. */
  count: number;
}
export interface RenderHooks {
  /** Run `fn` each time the scene is about to be drawn, at the place of `id` in ORDER.before; returns the removal. */
  before(id: HookId<"before">, fn: RenderHook): () => void;
  /** Run `fn` each time the scene has been drawn, at the place of `id` in ORDER.after; returns the removal. */
  after(id: HookId<"after">, fn: RenderHook): () => void;
  /** Run `fn` with every hook of the scene silent: draws made inside it (a warm-up) are not the game's frames. */
  quiet<R>(fn: () => R): R;
  /** The declared order with the count of each id, for the tests (window.__studio.renderHooks()). */
  rows(): HookRow[];
  /** The scene's two callbacks are still the registry's (nothing assigned over them). */
  intact(): boolean;
  /** Hand the scene its callbacks back as they were before the registry and drop every hook; later adds do nothing. */
  dispose(): void;
}

interface Slot {
  readonly phase: Phase;
  readonly id: string;
  fns: readonly RenderHook[];
}

const registries = new WeakMap<T.Scene, RenderHooks>();
const noop = () => {};

/** The registry of `scene`, made (and put on the scene's two callbacks) on the first call. */
export function renderHooks(scene: T.Scene): RenderHooks {
  const known = registries.get(scene);
  if (known) return known;
  const slots = (when: When): Slot[] => ORDER[when].map(([phase, id]) => ({ phase, id, fns: [] }));
  const before = slots("before"),
    after = slots("after");
  let muted = 0,
    disposed = false;
  const proto = Object.getPrototypeOf(scene) as T.Scene,
    priorBefore = scene.onBeforeRender,
    priorAfter = scene.onAfterRender;
  // A hook the scene had before (three's default does nothing) keeps running, at the place ORDER gives it.
  if (priorBefore !== proto.onBeforeRender) slot(before, "scene.prior").fns = [(r, s, c, t) => (priorBefore as unknown as RenderHook).call(scene, r, s, c, t)];
  if (priorAfter !== proto.onAfterRender) slot(after, "scene.prior").fns = [(r, s, c) => (priorAfter as unknown as RenderHook).call(scene, r, s, c)];

  function slot(list: Slot[], id: string): Slot {
    const found = list.find((x) => x.id === id);
    if (!found) throw new Error(`render hook "${id}" is not declared in apps/studio/renderhooks.ts ORDER`);
    return found;
  }
  function run(list: Slot[], r: T.WebGLRenderer, s: T.Scene, c: T.Camera, t?: T.WebGLRenderTarget | null) {
    if (muted) return;
    for (let i = 0; i < list.length; i++) {
      const fns = list[i].fns;
      for (let j = 0; j < fns.length; j++) fns[j](r, s, c, t);
    }
  }
  const onBefore = function (this: T.Scene, r: T.WebGLRenderer, s: T.Scene, c: T.Camera, t?: T.WebGLRenderTarget | null) {
    run(before, r, s, c, t);
  };
  const onAfter = function (this: T.Scene, r: T.WebGLRenderer, s: T.Scene, c: T.Camera) {
    run(after, r, s, c);
  };
  scene.onBeforeRender = onBefore as unknown as T.Scene["onBeforeRender"];
  scene.onAfterRender = onAfter as unknown as T.Scene["onAfterRender"];

  function add(list: Slot[], id: string, fn: RenderHook) {
    const s = slot(list, id);
    if (disposed) return noop;
    s.fns = [...s.fns, fn];
    return () => {
      const i = s.fns.indexOf(fn);
      if (i >= 0) s.fns = s.fns.filter((_, k) => k !== i);
    };
  }
  const registry: RenderHooks = {
    before: (id, fn) => add(before, id, fn),
    after: (id, fn) => add(after, id, fn),
    quiet(fn) {
      muted++;
      try {
        return fn();
      } finally {
        muted--;
      }
    },
    rows: () => [
      ...before.map((s) => ({ when: "before" as const, phase: s.phase, id: s.id, count: s.fns.length })),
      ...after.map((s) => ({ when: "after" as const, phase: s.phase, id: s.id, count: s.fns.length })),
    ],
    intact: () => !disposed && scene.onBeforeRender === (onBefore as unknown) && scene.onAfterRender === (onAfter as unknown),
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const s of [...before, ...after]) s.fns = [];
      if (scene.onBeforeRender === (onBefore as unknown)) scene.onBeforeRender = priorBefore;
      if (scene.onAfterRender === (onAfter as unknown)) scene.onAfterRender = priorAfter;
    },
  };
  registries.set(scene, registry);
  return registry;
}
