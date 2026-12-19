// The studio's cost meter: frame time, draw calls, triangles, shader programs, geometries and textures,
// live and per move. It reads the renderer through the scene's own render callbacks, so the game needs no hook.
// Plan: STUDIO_PLAN.md, loop 2.
import * as T from "three";
import "./lab.css";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { signal, text, type Read } from "./ui/store";
import { button } from "./ui/button";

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

const pct = (sorted: number[], p: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] : 0);
const round = (n: number, d = 2) => +n.toFixed(d);

/** `shown`: the drawer section is on screen (src/studio/studio.ts); the live numbers are worked out only then. */
export function studioPerf(scene: T.Scene, pane: HTMLElement, shown: Read<boolean>) {
  let device: T.WebGLRenderer | null = null,
    eye: T.Camera | null = null;
  // A room's renderer (Studio v2 V2): while one is watched, its frames are the ones measured.
  let watched: { renderer: T.WebGLRenderer | null } | null = null;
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
    if (!watched) sample(renderer);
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
    const w: { renderer: T.WebGLRenderer | null } = { renderer: null };
    finish();
    watched = w;
    last = 0;
    recent.length = 0;
    room.onAfterRender = (renderer) => {
      w.renderer = renderer;
      sample(renderer);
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
  const table = h("table", { class: "lab-table" });
  const foot = h("p", { class: "st-soon" }, "Bấm một chiêu ở ngăn VFX: số đo của nó hiện ở đây khi chiêu kết thúc. Chương trình shader mới trong lúc đánh phải là 0.");
  pane.append(head, now, h("div", { class: "lab-scroll" }, table), foot);
  // The seven live numbers: fixed nodes, each a text effect on its own signal.
  const meters = (
    [
      ["fps", "FPS"],
      ["p95", "ms p95"],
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
    text(dd.firstChild as Text, () => (k === "triangles" ? sig().toLocaleString("vi") : sig()));
    return [k, sig] as const;
  });
  /** A button in the drawer's head, as a command (Studio v2 L1). */
  const add = (id: string, text: string, title: string, act: () => void) => {
    commands.add({ id, title, group: "Hiệu năng", run: act });
    const b = button({ variant: "bare", cmd: id, attrs: { title } }, text);
    head.append(b);
    return b;
  };
  function draw() {
    table.replaceChildren();
    if (!costs.length) return;
    const row = (cells: (string | number)[], th = false) => {
      const tr = h("tr", null, cells.map((c) => h(th ? "th" : "td", null, String(c))));
      table.append(tr);
      return tr;
    };
    row(["Chiêu", "p95", "max", ">17", "vẽ", "tam giác", "shader"], true);
    for (const c of costs) {
      // The item is in the title: the drawer is narrow.
      const tr = row([c.label.split(" · ").slice(1).join(" · ") || c.label, c.ms.p95, c.ms.max, c.slow, c.calls.max, (c.triangles.max / 1000).toFixed(0) + "k", c.programs]);
      tr.classList.toggle("lab-bad", c.programs > 0 || c.slow > 0);
      tr.title = `${c.label}: ${c.frames} khung, ${c.seconds} s, p50 ${c.ms.p50} ms, lệnh vẽ trung bình ${c.calls.mean}`;
    }
  }
  return {
    begin,
    live,
    /** The renderer of the main pass and the camera of its last frame (src/studio/vfx/player.ts warms with them). */
    get device() {
      return device && eye ? { gl: device, camera: eye } : null;
    },
    watch,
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
