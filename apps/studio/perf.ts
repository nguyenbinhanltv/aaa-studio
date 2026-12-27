// The studio's cost meter: frame time, draw calls, triangles, shader programs, geometries and textures,
// live and per move. It reads the renderer through the scene's render hooks (apps/studio/renderhooks.ts), so the game needs no hook.
// See docs/studio/guide.md.
import { t, tn } from "./lang";
import * as T from "three";
import { needPicture } from "../../packages/renderer/covered";
import { renderHooks } from "./renderhooks";
import "./lab.css";
import { commands } from "./ui/commands";
import { asks, job } from "./ui/tasks";
import { h } from "./ui/dom";
import { saveJson } from "./ui/download";
import { computed, effect, every, signal, text, type Read } from "./ui/store";
import { button, offWhy } from "./ui/button";
import { dataTable, int, measure } from "./ui/table";
import { isStudio } from "./characters/model";

/** One frame of the main scene pass. */
interface Sample {
  ms: number;
  /** The window showed, at this frame and at the one before. */
  seen: boolean;
  calls: number;
  triangles: number;
  /** renderer.info.render.frame of that pass (Studio v2 A5: the Perf HUD shows which frame its numbers are from). */
  frame: number;
}

/** Studio v2 A5: what the renderer holds, by count, and an estimate of its GPU memory in bytes (perf.memory()). */
export interface Memory {
  /** Live geometries, textures and shader programs of the main renderer (renderer.info). */
  geometries: number;
  textures: number;
  programs: number;
  /** An estimate, not the driver's figure: compare it before and after, never across machines. */
  gpuBytes: number;
  parts: { geometry: number; texture: number; targets: number; screen: number; sceneGeometries: number; sceneTextures: number; targetCount: number };
}
/** What one move cost, from its start until it was over. */
export interface Cost {
  label: string;
  frames: number;
  seconds: number;
  /** Frame interval, ms. Null when nobody saw the window: it gives itself its frames then (./agent/frames.ts), as slow as they come. */
  ms: { p50: number; p95: number; max: number } | null;
  /** Frames over 17 ms (the game's own limit), of those that were seen. */
  slow: number;
  calls: { mean: number; max: number };
  triangles: { max: number };
  /** Shader programs, geometries and textures added while it played. 0 programs is the rule (docs/architecture/overview.md). */
  programs: number;
  geometries: number;
  textures: number;
}

/** What one effect adds to a frame (Studio v2 V4): the same frame drawn twice, its root hidden then shown. `whole`: the
 *  source has no root (a live game move), so these are the numbers of the whole frame. */
export interface EffectCost {
  whole: boolean;
  calls: number;
  triangles: number;
  /** Distinct shader programs its visible objects draw with (the whole renderer's when `whole`). */
  programs: number;
  /** Programs linked by the measurement itself: 0 once the effect was warmed. */
  linked: number;
}

const pct = (sorted: number[], p: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : 0);
const round = (n: number, d = 2) => +n.toFixed(d);

/** `shown`: the drawer section is on screen (apps/studio/mount/panes.ts); the live numbers are worked out only then.
 *  `rests`: the stage is not drawn, so there are none (apps/studio/mount/cover.ts). */
export function studioPerf(scene: T.Scene, pane: HTMLElement, shown: Read<boolean>, rests: Read<boolean>) {
  let device: T.WebGLRenderer | null = null,
    eye: T.Camera | null = null;
  // A room's renderer (Studio v2 V2): while one is watched, its frames are the ones measured.
  let watched: { renderer: T.WebGLRenderer | null; scene: T.Scene; camera: T.Camera | null } | null = null;
  // Frames drawn by cost() are not the game's frames: the samplers skip them.
  let measuring = false;
  let sawLast = false;
  let last = 0,
    liveAt = 0;
  const recent: Sample[] = [];
  // The move being measured.
  let run: { label: string; started: number; samples: Sample[]; programs: number; geometries: number; textures: number; done: () => boolean; quiet: number; resolve: (c: Cost) => void; seen: () => void; again: boolean } | null = null;
  const costs: Cost[] = [];
  const counts = () => {
    const i = (watched?.renderer ?? device!).info;
    return { programs: i.programs?.length ?? 0, geometries: i.memory.geometries, textures: i.memory.textures };
  };

  // Studio v2 A5: the Perf HUD (perfhud.ts) hears every sampled frame.
  const listeners = new Set<(s: Sample) => void>();
  renderHooks(scene).after("perf.sample", (renderer, _scene, camera) => {
    if (device !== renderer) track(renderer);
    device = renderer;
    eye = camera;
    if (!watched && !measuring) sample(renderer);
  });
  function sample(renderer: T.WebGLRenderer) {
    const now = performance.now();
    const ms = last ? now - last : 0;
    last = now;
    // A gap of half a second is a hidden tab or a stall in loading, not a frame.
    if (!ms || ms > 500) return;
    const r = renderer.info.render;
    const seen = !document.hidden,
      s = { ms, seen: seen && sawLast, calls: r.calls, triangles: r.triangles, frame: r.frame };
    sawLast = seen;
    for (const fn of listeners) fn(s);
    recent.push(s);
    if (recent.length > 240) recent.shift();
    if (run) step(s);
    // Live numbers four times a second, and only for an open drawer: numbers into signals, and the store writes
    // the seven fixed text nodes at most once a frame, only those whose string changed (rule R2).
    if (now - liveAt >= 250 && shown.peek()) {
      liveAt = now;
      const l = live();
      for (const [k, sig] of meters) sig.set(l[k]);
    }
  }
  /** Measure the frames of another scene, a room's, drawn by its own renderer; returns the undo. */
  function watch(room: T.Scene) {
    const w: { renderer: T.WebGLRenderer | null; scene: T.Scene; camera: T.Camera | null } = { renderer: null, scene: room, camera: null };
    finish();
    watched = w;
    last = 0;
    recent.length = 0;
    const unhook = renderHooks(room).after("perf.room", (renderer, _scene, camera) => {
      w.renderer = renderer;
      w.camera = camera;
      if (!measuring) sample(renderer);
    });
    return () => {
      unhook();
      if (watched !== w) return;
      finish();
      watched = null;
      last = 0;
      recent.length = 0;
    };
  }

  function step(s: Sample) {
    const r = run!;
    r.samples.push(s);
    const t = (performance.now() - r.started) / 1000;
    // Over once it has been quiet for 0.4 s (after at least 0.3 s), or after 15 s.
    r.quiet = t > 0.3 && r.done() ? r.quiet + s.ms : 0;
    if (r.quiet > 400 || t > 15) finish();
  }

  function finish() {
    const r = run;
    if (!r) return;
    run = null;
    r.seen();
    const end = device ? counts() : { programs: r.programs, geometries: r.geometries, textures: r.textures };
    const ms = r.samples.filter((s) => s.seen).map((s) => s.ms).sort((a, b) => a - b);
    const calls = r.samples.map((s) => s.calls);
    const c: Cost = {
      label: r.label,
      frames: r.samples.length,
      seconds: round((performance.now() - r.started) / 1000),
      ms: ms.length ? { p50: round(pct(ms, 0.5)), p95: round(pct(ms, 0.95)), max: round(ms[ms.length - 1]) } : null,
      slow: ms.filter((m) => m > 17).length,
      calls: { mean: Math.round(calls.reduce((a, b) => a + b, 0) / Math.max(1, calls.length)), max: Math.max(0, ...calls) },
      triangles: { max: Math.max(0, ...r.samples.map((s) => s.triangles)) },
      programs: end.programs - r.programs,
      geometries: end.geometries - r.geometries,
      textures: end.textures - r.textures,
    };
    costs.unshift(c);
    if (costs.length > 60) costs.pop();
    draw();
    r.resolve(c);
  }

  /** Start measuring a move; the record closes when `done` has held for 0.4 s. `again`: one more round of a loop, which
   *  goes on under a library that is opened meanwhile. */
  function begin(label: string, done: () => boolean, again = false): Promise<Cost> {
    finish();
    return new Promise((resolve) => {
      const c = device ? counts() : { programs: 0, geometries: 0, textures: 0 };
      // A library opened while the move plays does not cut its record short; a room's frames are its own, and a loop would
      // keep the stage drawn for ever.
      run = { label, started: performance.now(), samples: [], ...c, done, quiet: 0, resolve, seen: watched || again ? () => {} : needPicture(), again };
    });
  }

  // The main pass draws into the composer's target (packages/renderer/render.ts), whose programs are the linear, untone-mapped variant:
  // cost() draws into a target of its own so it uses those same programs. A room draws on its canvas, so cost() does too.
  let target: T.WebGLRenderTarget | null = null;
  /** What `root` adds to the frame on screen: the scene drawn twice now, `root` hidden then shown (Studio v2 V4). The
   *  frame of a watched room is measured in the room. With no root, the numbers of the whole last frame. */
  function cost(root: T.Object3D | T.Object3D[] | null): EffectCost | null {
    const all = Array.isArray(root) ? root : root ? [root] : [];
    const gl = watched ? watched.renderer : device,
      cam = watched ? watched.camera : eye;
    // The scene root is drawn in: a room's own scene (the watched one is only its meter), or the Studio's.
    let sc: T.Object3D = all[0] ?? (watched ? watched.scene : scene);
    while (sc.parent) sc = sc.parent;
    if (!gl || !cam) return null;
    const info = gl.info;
    if (!all.length) {
      const s = recent[recent.length - 1];
      return { whole: true, calls: s?.calls ?? info.render.calls, triangles: s?.triangles ?? info.render.triangles, programs: info.programs?.length ?? 0, linked: 0 };
    }
    const kept = { ...info.render },
      programs = info.programs?.length ?? 0,
      shown = all.map((r) => r.visible),
      before = gl.getRenderTarget();
    target ??= new T.WebGLRenderTarget(16, 16);
    const draw = (on: boolean) => {
      // Off hides them all; on brings back what was there.
      all.forEach((r, i) => (r.visible = on && (shown[i] || all.length === 1)));
      info.reset();
      gl.setRenderTarget(watched ? null : target);
      gl.render(sc, cam);
      return { calls: info.render.calls, triangles: info.render.triangles };
    };
    measuring = true;
    try {
      const off = draw(false),
        on = draw(true);
      const used = new Set<unknown>();
      for (const r of all) if (r.visible) r.traverseVisible((o) => {
        const m = (o as T.Mesh).material;
        if (m) for (const x of Array.isArray(m) ? m : [m]) used.add((gl.properties.get(x) as { currentProgram?: unknown }).currentProgram);
      });
      used.delete(undefined);
      return { whole: false, calls: on.calls - off.calls, triangles: on.triangles - off.triangles, programs: used.size, linked: (info.programs?.length ?? 0) - programs };
    } finally {
      measuring = false;
      all.forEach((r, i) => (r.visible = shown[i]));
      gl.setRenderTarget(before);
      Object.assign(info.render, kept);
    }
  }

  // ---- Studio v2 A5: GPU memory, estimated ----------------------------------------------------------------------
  // The render targets the main renderer has drawn into (the composer's buffers, bloom's mips, cost()'s own): no list
  // of them exists, so setRenderTarget is watched for them; a disposed one is forgotten.
  const targets = new Set<T.WebGLRenderTarget>();
  function track(gl: T.WebGLRenderer) {
    const set = gl.setRenderTarget.bind(gl);
    gl.setRenderTarget = (t, ...rest) => {
      if (t && !targets.has(t as T.WebGLRenderTarget)) {
        const rt = t as T.WebGLRenderTarget;
        targets.add(rt);
        rt.addEventListener("dispose", () => targets.delete(rt));
      }
      return set(t, ...rest);
    };
  }
  /** Bytes a pixel takes in this format and type (1 for a format it does not know). */
  function pixelBytes(format: number, type: number) {
    const channels =
      format === T.RGBAFormat || format === T.RGBAIntegerFormat ? 4
      : format === T.RGFormat || format === T.RGIntegerFormat ? 2
      : 1;
    const packed = type === T.UnsignedInt248Type ? 4 : type === T.UnsignedShort4444Type || type === T.UnsignedShort5551Type ? 2 : 0;
    if (packed) return packed;
    const size =
      type === T.FloatType || type === T.IntType || type === T.UnsignedIntType ? 4
      : type === T.HalfFloatType || type === T.ShortType || type === T.UnsignedShortType ? 2
      : 1;
    return channels * size;
  }
  /** Width, height and layers of a texture's first level, from whatever its image is. */
  function extent(img: unknown): [number, number, number] {
    const i = img as { width?: number; height?: number; depth?: number; videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number } | null;
    if (!i) return [0, 0, 0];
    if (Array.isArray(img)) return img.length ? (([w, hh]) => [w, hh, img.length] as [number, number, number])(extent(img[0])) : [0, 0, 0];
    const w = i.videoWidth || i.naturalWidth || i.width || 0,
      hh = i.videoHeight || i.naturalHeight || i.height || 0;
    return [w, hh, i.depth || 1];
  }
  const mipped = (t: T.Texture) => t.generateMipmaps && t.minFilter !== T.NearestFilter && t.minFilter !== T.LinearFilter;
  function textureBytes(t: T.Texture) {
    // A compressed texture carries its levels: their sizes are what is uploaded.
    const levels = (t as T.CompressedTexture).isCompressedTexture ? (t.mipmaps as { data?: ArrayBufferView }[] | undefined) : undefined;
    if (levels?.length) return levels.reduce((n, m) => n + (m.data?.byteLength ?? 0), 0) * ((t as T.CubeTexture).isCubeTexture ? 6 : 1);
    const [w, hh, layers] = extent(t.image);
    const base = w * hh * layers * pixelBytes(t.format, t.type);
    return Math.round(base * (mipped(t) ? 4 / 3 : 1));
  }
  /** Geometries and textures in the scene (hidden ones too: they stay on the GPU), the render targets drawn into and
   *  the canvas's own buffers. Texture: width x height x bytes a pixel for its format and type, 4/3 with mipmaps. The
   *  Studio's own helpers (userData.studio: the Rig tab's overlays, U0.1) are left out with all they hold, so turning a
   *  Rig mode on does not move the estimate. */
  function memory(): Memory {
    const geos = new Set<T.BufferGeometry>(),
      texs = new Set<T.Texture>();
    const addTex = (v: unknown) => {
      if (v && (v as T.Texture).isTexture) texs.add(v as T.Texture);
    };
    const fromMaterial = (m: T.Material) => {
      for (const v of Object.values(m)) addTex(v);
      const u = (m as T.ShaderMaterial).uniforms;
      if (u) for (const k in u) {
        const v = u[k]?.value;
        if (Array.isArray(v)) v.forEach(addTex);
        else addTex(v);
      }
    };
    const visit = (o: T.Object3D) => {
      if (isStudio(o)) return;
      const g = (o as T.Mesh).geometry;
      if (g?.isBufferGeometry) geos.add(g);
      const m = (o as T.Mesh).material;
      if (m) for (const x of Array.isArray(m) ? m : [m]) fromMaterial(x);
      for (const c of o.children) visit(c);
    };
    visit(scene);
    addTex(scene.background);
    addTex(scene.environment);
    let geometry = 0;
    for (const g of geos) {
      for (const a of Object.values(g.attributes)) geometry += (a as T.BufferAttribute).array?.byteLength ?? 0;
      geometry += g.index?.array.byteLength ?? 0;
    }
    let targetBytes = 0;
    const own = new Set<T.Texture>();
    for (const rt of targets) {
      const tx = rt.textures ?? [rt.texture];
      for (const t of tx) {
        own.add(t);
        const px = rt.width * rt.height * Math.max(1, rt.depth) * pixelBytes(t.format, t.type);
        // A multisampled target keeps its samples beside the texture it resolves into.
        targetBytes += Math.round(px * (mipped(t) ? 4 / 3 : 1)) + px * (rt.samples || 0);
      }
      if (rt.depthBuffer) targetBytes += rt.width * rt.height * 4 * Math.max(1, rt.samples || 0);
    }
    let texture = 0;
    for (const t of texs) if (!own.has(t)) texture += textureBytes(t);
    const c = device?.domElement;
    // The canvas: its colour buffer and its depth and stencil.
    const screen = c ? c.width * c.height * 8 : 0;
    const info = device?.info;
    return {
      geometries: info?.memory.geometries ?? 0,
      textures: info?.memory.textures ?? 0,
      programs: info?.programs?.length ?? 0,
      gpuBytes: geometry + texture + targetBytes + screen,
      parts: { geometry, texture, targets: targetBytes, screen, sceneGeometries: geos.size, sceneTextures: texs.size, targetCount: targets.size },
    };
  }

  /** The last `n` frames. */
  function live(n = 120) {
    const s = recent.slice(-n),
      ms = s.map((x) => x.ms).sort((a, b) => a - b);
    const mean = ms.reduce((a, b) => a + b, 0) / Math.max(1, ms.length);
    return {
      fps: Math.round(1000 / (mean || 1000 / 60)),
      p95: round(pct(ms, 0.95)),
      max: round(ms[ms.length - 1] ?? 0),
      calls: s[s.length - 1]?.calls ?? 0,
      triangles: s[s.length - 1]?.triangles ?? 0,
      ...(device ? counts() : { programs: 0, geometries: 0, textures: 0 }),
    };
  }

  // ---- Drawer ----------------------------------------------------------------
  const head = h("div", { class: "chips" });
  // One line, so the moves' table shows under it in the panel's least height.
  const now = h("dl", { data: { hook: "perf-now" }, class: "m-0 my-2 flex flex-wrap gap-x-4 gap-y-1 tabular-nums" });
  // Studio v2 L5: one row per record, newest first until a column is sorted (apps/studio/ui/table.ts).
  const table = dataTable<Cost>({
    id: "perf",
    label: t("Measurements of each move"),
    class: "lab-table",
    empty: asks(t("No measurements yet. Press a move in the move list, or Measure all.")),
    columns: [
      // The item is in the row's tooltip: the name column stays short.
      { id: "move", label: t("Move"), value: (c) => c.label.split(" · ").slice(1).join(" · ") || c.label },
      { id: "p95", label: "p95", title: t("Time between two frames, 95th percentile"), num: true, value: (c) => c.ms?.p95 ?? 0, cell: (c) => (c.ms ? measure(c.ms.p95, 1, "ms") : "–") },
      { id: "max", label: "max", title: t("Longest time between two frames"), num: true, value: (c) => c.ms?.max ?? 0, cell: (c) => (c.ms ? measure(c.ms.max, 1, "ms") : "–") },
      { id: "slow", label: ">17 ms", title: t("Frames longer than 17 ms"), num: true, value: (c) => c.slow, cell: (c) => (c.ms ? int(c.slow) : "–") },
      { id: "calls", label: t("Draw calls"), title: t("Most draw calls in one frame"), num: true, value: (c) => c.calls.max, cell: (c) => int(c.calls.max) },
      { id: "triangles", label: t("Triangles"), title: t("Most triangles in one frame"), num: true, value: (c) => c.triangles.max, cell: (c) => int(c.triangles.max) },
      { id: "programs", label: "Shader", title: t("New shader programs while the move plays; must be 0"), num: true, value: (c) => c.programs, cell: (c) => int(c.programs) },
    ],
    flag: (c) => [c.programs > 0 && tn("{n} new shader", "{n} new shaders", c.programs), c.slow > 0 && tn("{n} frame over 17 ms", "{n} frames over 17 ms", c.slow)].filter(Boolean).join(", ") || null,
    title: (c) =>
      c.ms
        ? t("{label}: {frames} frames, {seconds} s, p50 {p50} ms, {mean} draw calls on average", { label: c.label, frames: c.frames, seconds: c.seconds, p50: c.ms.p50, mean: int(c.calls.mean) })
        : t("{label}: {frames} frames, {seconds} s, {mean} draw calls on average. Another window lay over this one, so there are no frame times", { label: c.label, frames: c.frames, seconds: c.seconds, mean: int(c.calls.mean) }),
  });
  const foot = h("p", { class: "st-soon" }, t("Press a move in the move list (the Skill VFX workspace) or Measure all: the numbers show here when the move ends. New shader programs during a fight must be 0."));
  const moves = h("div", null, table.root, foot);
  const itemBox = h("section", { data: { hook: "item-cost" }, class: "ch-cost flex flex-col gap-2 py-2", hidden: true });
  const still = h("p", { data: { hook: "perf-rests" }, class: "m-0 my-2 text-sm text-dim", hidden: true }, t("The stage is not drawn here"));
  effect(() => {
    now.hidden = rests();
    still.hidden = !rests();
  });
  pane.append(head, itemBox, now, still, moves);
  // The seven live numbers: fixed nodes, each a text effect on its own signal.
  const meters = (
    [
      ["fps", "FPS"],
      ["p95", "p95"],
      ["calls", t("Draw calls")],
      ["triangles", t("Triangles")],
      ["programs", "Shader"],
      ["geometries", t("Geometry")],
      ["textures", "Texture"],
    ] as const
  ).map(([k, label]) => {
    const sig = signal(0),
      dd = h("dd", { class: "m-0 min-w-14 text-sm font-semibold text-fg" }, "—");
    now.append(h("div", { class: "flex items-baseline gap-1.5" }, h("dt", { class: "text-xs text-dim" }, label), dd));
    text(dd.firstChild as Text, () => (k === "p95" ? measure(sig(), 1, "ms") : int(sig())));
    return [k, sig] as const;
  });
  /** A button in the drawer's head, as a command (Studio v2 L1). */
  /** `exclusive`: the command starts an exclusive job (U1.4, ui/tasks.ts job()): off while another one runs. */
  /** With `why` (what keeps it from running now) it is an exclusive job. */
  const add = (id: string, text: string, title: string, act: () => void, why?: () => string | undefined) => {
    const c = { id, title, group: t("Performance"), run: act };
    commands.add(why ? job({ ...c, enabled: () => !why(), why }) : c);
    const b = button({ variant: "bare", cmd: id, attrs: { title } }, text);
    head.append(b);
    return b;
  };
  const ofMoves: HTMLButtonElement[] = [];
  const draw = () => {
    table.set(costs);
    for (const b of ofMoves) offWhy(b, !costs.length && t("Nothing is measured yet"));
  };
  /** UX7 (U3.10): in a workspace that plays no move, the cost of the item on stage in place of the moves' table: the
   *  same frame drawn with it and without it (cost()), again when the item changes. `noMoves`: where neither a move nor
   *  an item is chosen the live numbers stand alone. `moves`: the project has Kỹ năng VFX, where each is measured.
   *  `item`: the id on stage; its numbers stand as dashes until they are measured, never as those of the one before. */
  function itemCost(o: { on: Read<boolean>; item: Read<string>; name(): string; noMoves: Read<boolean>; moves: boolean; now(): { key: string; name: string; roots: T.Object3D[]; bytes: number } | null; hide: HTMLElement[] }) {
    const title = h("h4", { class: "m-0 text-sm font-semibold text-fg" }),
      list = h("dl", { class: "m-0 grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2" });
    itemBox.append(title, list, h("p", { class: "m-0 text-xs text-dim" }, t("Compares the same frame with and without this item, the shadow pass included. Measured again whenever the item changes, while Skeleton and the Rig modes are off.") + (o.moves ? " " + t("To measure each move, open Skill VFX.") : "")));
    const cells = (
      [
        ["calls", t("Draw calls")],
        ["triangles", t("Triangles per frame")],
        ["programs", "Shader"],
        ["bytes", t("Textures on the GPU")],
      ] as const
    ).map(([stat, k]) => {
      const dd = h("dd", { class: "m-0 text-md font-semibold tabular-nums", data: { cost: stat } });
      list.append(h("div", { class: "flex flex-col gap-0.5 rounded-xl bg-inset px-3 py-2" }, h("dt", { class: "text-xs text-dim" }, k), dd));
      return dd;
    });
    const say = (name: string, values: string[] = []) => {
      title.textContent = t("Cost of {name}", { name });
      cells.forEach((dd, i) => (dd.textContent = values[i] ?? "–"));
    };
    let done = "",
      last = "";
    effect(() => {
      o.item();
      done = last = "";
      say(o.name());
    });
    function measureItem() {
      const n = o.now(),
        c = n && cost(n.roots);
      if (!n || !c) return null;
      done = n.key;
      say(n.name, [int(c.calls), int(c.triangles), int(c.programs), measure(n.bytes / 1048576, 1, "MB")]);
      return c;
    }
    effect(() => {
      itemBox.hidden = !o.on();
      const none = o.noMoves();
      for (const n of [moves, ...o.hide]) n.hidden = none;
    });
    // Once the item has stood unchanged for a second; nothing runs while the tab is closed.
    every(
      computed(() => o.on() && shown()),
      () => {
        const key = o.now()?.key ?? "";
        if (key && key === last && key !== done) measureItem();
        last = key;
      },
    );
    return measureItem;
  }
  return {
    begin,
    live,
    /** The drawer's row of buttons (Studio v2 A5: the Perf HUD's switch goes there). */
    head,
    /** The renderer of the main pass and the camera of its last frame (apps/studio/vfx/player.ts warms with them). */
    get device() {
      return device && eye ? { gl: device, camera: eye } : null;
    },
    watch,
    cost,
    itemCost,
    /** Buttons that act on the records: off while there is none. */
    onRecords(...list: HTMLButtonElement[]) {
      ofMoves.push(...list);
      draw();
    },
    memory,
    /** The stage was not drawn now: the time to its next frame is no frame time, and a round of a loop that was not drawn
     *  to its end tells nothing. */
    gap() {
      if (!watched) last = 0;
      if (run?.again) run = null;
    },
    /** Studio v2 A5: hear every sampled frame (the Perf HUD); returns the undo. */
    listen(fn: (s: Sample) => void) {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    /** Every finished record, newest first. */
    get costs() {
      return costs.slice();
    },
    /** Measuring now. */
    get busy() {
      return !!run;
    },
    button: add,
    /** Drop these records, all of them by default. */
    clear(list: readonly Cost[] = costs.slice()) {
      costs.splice(0, costs.length, ...costs.filter((c) => !list.includes(c)));
      draw();
    },
    /** Put cleared records back, under the ones measured since; no more than the table keeps. */
    restore(list: readonly Cost[]) {
      costs.push(...list.filter((c) => !costs.includes(c)));
      if (costs.length > 60) costs.length = 60;
      draw();
    },
    /** The records as a JSON file. */
    save() {
      saveJson("studio-cost.json", { written: new Date().toISOString(), costs }, 1);
    },
  };
}
