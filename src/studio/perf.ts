// The studio's cost meter: frame time, draw calls, triangles, shader programs, geometries and textures,
// live and per move. It reads the renderer through the scene's own render callbacks, so the game needs no hook.
// Plan: STUDIO_PLAN.md, loop 2.
import * as T from "three";
import "./lab.css";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { signal, text, type Read } from "./ui/store";
import { button } from "./ui/button";
import { dataTable, int, measure } from "./ui/table";

/** One frame of the main scene pass. */
interface Sample {
  ms: number;
  calls: number;
  triangles: number;
}
/** What one move cost, from its start until it was over. */
export interface Cost {
  label: string;
  frames: number;
  seconds: number;
  /** Frame interval, ms. */
  ms: { p50: number; p95: number; max: number };
  /** Frames over 17 ms (the game's own limit). */
  slow: number;
  calls: { mean: number; max: number };
  triangles: { max: number };
  /** Shader programs, geometries and textures added while it played. 0 programs is the rule (docs/architecture.md). */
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

/** `shown`: the drawer section is on screen (src/studio/studio.ts); the live numbers are worked out only then. */
export function studioPerf(scene: T.Scene, pane: HTMLElement, shown: Read<boolean>) {
  let device: T.WebGLRenderer | null = null,
    eye: T.Camera | null = null;
  // A room's renderer (Studio v2 V2): while one is watched, its frames are the ones measured.
  let watched: { renderer: T.WebGLRenderer | null; scene: T.Scene; camera: T.Camera | null } | null = null;
  // Frames drawn by cost() are not the game's frames: the samplers skip them.
  let measuring = false;
  let last = 0,
    liveAt = 0;
  const recent: Sample[] = [];
  // The move being measured.
  let run: { label: string; started: number; samples: Sample[]; programs: number; geometries: number; textures: number; done: () => boolean; quiet: number; resolve: (c: Cost) => void } | null = null;
  const costs: Cost[] = [];
  const counts = () => {
    const i = (watched?.renderer ?? device!).info;
    return { programs: i.programs?.length ?? 0, geometries: i.memory.geometries, textures: i.memory.textures };
  };

  const before = scene.onAfterRender;
  scene.onAfterRender = function (renderer, ...rest) {
    before.call(this, renderer, ...rest);
    device = renderer;
    eye = rest[1];
    if (!watched && !measuring) sample(renderer);
  };
  function sample(renderer: T.WebGLRenderer) {
    const now = performance.now();
    const ms = last ? now - last : 0;
    last = now;
    // A gap of half a second is a hidden tab or a stall in loading, not a frame.
    if (!ms || ms > 500) return;
    const r = renderer.info.render;
    const s = { ms, calls: r.calls, triangles: r.triangles };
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
    room.onAfterRender = (renderer, _scene, camera) => {
      w.renderer = renderer;
      w.camera = camera;
      if (!measuring) sample(renderer);
    };
    return () => {
      room.onAfterRender = () => {};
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
    const end = device ? counts() : { programs: r.programs, geometries: r.geometries, textures: r.textures };
    const ms = r.samples.map((s) => s.ms).sort((a, b) => a - b);
    const calls = r.samples.map((s) => s.calls);
    const c: Cost = {
      label: r.label,
      frames: r.samples.length,
      seconds: round((performance.now() - r.started) / 1000),
      ms: { p50: round(pct(ms, 0.5)), p95: round(pct(ms, 0.95)), max: round(ms[ms.length - 1] ?? 0) },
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

  /** Start measuring a move; the record closes when `done` has held for 0.4 s. */
  function begin(label: string, done: () => boolean): Promise<Cost> {
    finish();
    return new Promise((resolve) => {
      const c = device ? counts() : { programs: 0, geometries: 0, textures: 0 };
      run = { label, started: performance.now(), samples: [], ...c, done, quiet: 0, resolve };
    });
  }

  // The main pass draws into the composer's target (src/render.ts), whose programs are the linear, untone-mapped variant:
  // cost() draws into a target of its own so it uses those same programs. A room draws on its canvas, so cost() does too.
  let target: T.WebGLRenderTarget | null = null;
  /** What `root` adds to the frame on screen: the scene drawn twice now, `root` hidden then shown (Studio v2 V4). The
   *  frame of a watched room is measured in the room. With no root, the numbers of the whole last frame. */
  function cost(root: T.Object3D | null): EffectCost | null {
    const gl = watched ? watched.renderer : device,
      cam = watched ? watched.camera : eye;
    // The scene root is drawn in: a room's own scene (the watched one is only its meter), or the Studio's.
    let sc: T.Object3D = root ?? (watched ? watched.scene : scene);
    while (sc.parent) sc = sc.parent;
    if (!gl || !cam) return null;
    const info = gl.info;
    if (!root) {
      const s = recent[recent.length - 1];
      return { whole: true, calls: s?.calls ?? info.render.calls, triangles: s?.triangles ?? info.render.triangles, programs: info.programs?.length ?? 0, linked: 0 };
    }
    const kept = { ...info.render },
      programs = info.programs?.length ?? 0,
      shown = root.visible,
      before = gl.getRenderTarget();
    target ??= new T.WebGLRenderTarget(16, 16);
    const draw = (on: boolean) => {
      root.visible = on;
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
      root.traverseVisible((o) => {
        const m = (o as T.Mesh).material;
        if (m) for (const x of Array.isArray(m) ? m : [m]) used.add((gl.properties.get(x) as { currentProgram?: unknown }).currentProgram);
      });
      used.delete(undefined);
      return { whole: false, calls: on.calls - off.calls, triangles: on.triangles - off.triangles, programs: used.size, linked: (info.programs?.length ?? 0) - programs };
    } finally {
      measuring = false;
      root.visible = shown;
      gl.setRenderTarget(before);
      Object.assign(info.render, kept);
    }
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
  const now = h("dl", { class: "lab-now" });
  // Studio v2 L5: one row per record, newest first until a column is sorted (src/studio/ui/table.ts).
  const table = dataTable<Cost>({
    id: "perf",
    label: "Số đo từng chiêu",
    class: "lab-table",
    empty: "Chưa có số đo. Bấm một chiêu trong danh sách chiêu, hoặc Đo tất cả.",
    columns: [
      // The item is in the row's tooltip: the name column stays short.
      { id: "move", label: "Chiêu", value: (c) => c.label.split(" · ").slice(1).join(" · ") || c.label },
      { id: "p95", label: "p95", title: "Khoảng cách giữa hai khung, phân vị 95", num: true, value: (c) => c.ms.p95, cell: (c) => measure(c.ms.p95, 1, "ms") },
      { id: "max", label: "max", title: "Khoảng cách dài nhất giữa hai khung", num: true, value: (c) => c.ms.max, cell: (c) => measure(c.ms.max, 1, "ms") },
      { id: "slow", label: ">17 ms", title: "Số khung lâu hơn 17 ms", num: true, value: (c) => c.slow, cell: (c) => int(c.slow) },
      { id: "calls", label: "Lệnh vẽ", title: "Số lệnh vẽ nhiều nhất trong một khung", num: true, value: (c) => c.calls.max, cell: (c) => int(c.calls.max) },
      { id: "triangles", label: "Tam giác", title: "Số tam giác nhiều nhất trong một khung", num: true, value: (c) => c.triangles.max, cell: (c) => int(c.triangles.max) },
      { id: "programs", label: "Shader", title: "Chương trình shader mới trong lúc chiêu chạy; phải là 0", num: true, value: (c) => c.programs, cell: (c) => int(c.programs) },
    ],
    flag: (c) => [c.programs > 0 && `${c.programs} shader mới`, c.slow > 0 && `${c.slow} khung quá 17 ms`].filter(Boolean).join(", ") || null,
    title: (c) => `${c.label}: ${c.frames} khung, ${c.seconds} s, p50 ${c.ms.p50} ms, lệnh vẽ trung bình ${int(c.calls.mean)}`,
  });
  const foot = h("p", { class: "st-soon" }, "Bấm một chiêu trong danh sách chiêu (workspace Kỹ năng VFX) hoặc Đo tất cả: số đo hiện ở đây khi chiêu kết thúc. Chương trình shader mới trong lúc đánh phải là 0.");
  pane.append(head, now, table.root, foot);
  // The seven live numbers: fixed nodes, each a text effect on its own signal.
  const meters = (
    [
      ["fps", "FPS"],
      ["p95", "p95"],
      ["calls", "Lệnh vẽ"],
      ["triangles", "Tam giác"],
      ["programs", "Shader"],
      ["geometries", "Hình học"],
      ["textures", "Texture"],
    ] as const
  ).map(([k, label]) => {
    const sig = signal(0),
      dd = h("dd", null, "—");
    now.append(h("dt", null, label), dd);
    text(dd.firstChild as Text, () => (k === "p95" ? measure(sig(), 1, "ms") : int(sig())));
    return [k, sig] as const;
  });
  /** A button in the drawer's head, as a command (Studio v2 L1). */
  const add = (id: string, text: string, title: string, act: () => void) => {
    commands.add({ id, title, group: "Hiệu năng", run: act });
    const b = button({ variant: "bare", cmd: id, attrs: { title } }, text);
    head.append(b);
    return b;
  };
  const draw = () => table.set(costs);
  return {
    begin,
    live,
    /** The renderer of the main pass and the camera of its last frame (src/studio/vfx/player.ts warms with them). */
    get device() {
      return device && eye ? { gl: device, camera: eye } : null;
    },
    watch,
    cost,
    /** Every finished record, newest first. */
    get costs() {
      return costs.slice();
    },
    /** Measuring now. */
    get busy() {
      return !!run;
    },
    button: add,
    clear() {
      costs.length = 0;
      draw();
    },
    /** The records as a JSON file. */
    save() {
      const blob = new Blob([JSON.stringify({ written: new Date().toISOString(), costs }, null, 1)], { type: "application/json" });
      const a = h("a", { href: URL.createObjectURL(blob), download: "studio-cost.json" });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  };
}
