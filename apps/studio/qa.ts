import {projectTool} from "./project/storage"
import { renderHooks } from "./renderhooks";
// Studio v2 A5: the testing tools (docs/studio/guide.md). Hit-stop on or off and the camera shake's gain for
// the fight (studioCtl.stop and studioCtl.shake, through host.tuning); "P", a PNG of the drawing buffer read right
// after the frame was drawn; a run of up to 240 fixed steps, one PNG each; and the QA bundle: the Studio's state, the
// frame's numbers, the pictures with their sha256 and the presets, written out and read back in.
// Pictures go through tools/vite-studio-qa.ts to work/studio-demo/qa/<date>/ when the local Vite server answers, else
// the browser downloads them. Nothing reads the canvas but a press of a button: never once a frame.
import type { StudioHost } from "./studio";
import type { studioPerf } from "./perf";
import type { studioReplay } from "./replay";
import type { StudioState } from "./state";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { numberField, pressed } from "./ui/field";
import { history } from "./ui/history";
import { job, startTask } from "./ui/tasks";
import { lockWhileBusy } from "./ui/progress";
import { toast } from "./toast";

export interface QaShot {
  file: string;
  frame: number;
  fps: number;
  w: number;
  h: number;
  sha256: string;
}
export interface QaBundle {
  schema: "vesper-studio-qa";
  version: 1;
  when: string;
  build: string;
  /** L7's StudioState (apps/studio/state.ts). */
  state: StudioState;
  /** Hit-stop and shake as they were (A5's own; not part of the Studio's state). */
  tuning: { stop: boolean; shake: number };
  perf: { fps: number; calls: number; tris: number; programs: number; gpuBytes: number };
  shots: QaShot[];
  /** A4's SkillPreset files, when that workshop gives them. */
  presets?: unknown[];
}

export interface QaCtx {
  host: StudioHost;
  perf: ReturnType<typeof studioPerf>;
  replay: ReturnType<typeof studioReplay>;
  /** The canvas the subject is drawn on: a room's while one is open. */
  canvas(): HTMLCanvasElement;
  item(): string;
  now(): { name: string; t?: number; dur?: number };
  /** The playing clip's own frame rate. */
  fps(): number;
  /** The Studio's state now and the way back to one (L7, apps/studio/state.ts). */
  snapshot(): StudioState;
  restore(s: Partial<StudioState>): Promise<unknown>;
  /** What a run of fixed steps plays from its first step: the VFX row seen last, else the clip from its start. */
  start(): void;
  /** The fighter's basic attack from a clean stance, the target dummy out (the hit-stop and shake check). Since
   *  2026-12-21 the fighter is the stand-in, which has no attack: the check measures nothing until a new one comes. */
  attack(): void;
  /** The studio camera's eye this frame, before the fight's shake (camera.ts `seen`). */
  eye(): number[];
  /** Hit-stop of each hit of a clip of the item (the clip's own `stops`), [seconds into the clip, seconds]. */
  stops(clip: string): [number, number][];
  /** The inspector pane of the Phòng tập, and the VFX list's head where the target dummy's button is. */
  pane: HTMLElement;
  beside: HTMLElement;
  /** A4's presets, when that workshop exists. */
  presets?(): unknown[];
  loadPresets?(p: unknown[]): void;
}

const STEP = 1 / 60;
const MOST = 240;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60) || "none";
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
async function sha256(bytes: Uint8Array) {
  return crypto.subtle ? hex(await crypto.subtle.digest("SHA-256", bytes as BufferSource)) : "";
}
const rafs = (n: number) => new Promise<void>((r) => {
  const go = () => (n-- > 0 ? requestAnimationFrame(go) : r());
  go();
});

export function studioQa(c: QaCtx) {
  const { host, perf, replay } = c;
  const tuning = host.tuning;
  const shots: QaShot[] = [];

  // ---- After the frame is drawn -------------------------------------------------------------------------------------
  // The main canvas keeps no drawing buffer (preserveDrawingBuffer off): it is read in a microtask queued from the scene's
  // render callback, which runs once the frame's whole rAF callback (scene, post passes) is done and before the
  // browser shows it. A render outside a frame (perf.cost() measuring) would be read too: it is rare, and only matters
  // while a picture is asked for.
  const want: ((canvas: HTMLCanvasElement) => void)[] = [];
  const perFrame = new Set<() => void>();
  let armed = false,
    queued = false;
  renderHooks(host.scene).after("qa.read", () => {
    for (const f of perFrame) f();
    if (armed && want.length && !queued) {
      queued = true;
      queueMicrotask(flush);
    }
  });
  function flush() {
    queued = armed = false;
    const list = want.splice(0);
    const src = c.canvas();
    const copy = document.createElement("canvas");
    copy.width = src.width;
    copy.height = src.height;
    copy.getContext("2d")!.drawImage(src, 0, 0);
    for (const f of list) f(copy);
  }
  /** A copy of the next drawn frame, at the drawing buffer's size; armed at once, so a fixed step started right after
   *  the call is the frame read. A room's canvas keeps its buffer: if the main scene draws nothing for half a second,
   *  the canvas is read as it is. */
  function nextFrame(): Promise<HTMLCanvasElement> {
    return new Promise((resolve) => {
      want.push(resolve);
      armed = true;
      setTimeout(() => {
        if (want.includes(resolve)) flush();
      }, 500);
    });
  }

  // ---- Writing a picture ----------------------------------------------------------------------------------------------
  let server: Promise<boolean> | null = null;
  const local = () =>
    (server ??= fetch(projectTool("qa"), { headers: { "X-Studio": "1" } })
      .then(async (r) => r.ok && (await r.json()).ok === true)
      .catch(() => false));
  function download(name: string, blob: Blob) {
    const a = h("a", { href: URL.createObjectURL(blob), download: name.split("/").pop()! });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  /** To work/studio-demo/qa/<name> through the local server, else a download; the path or file name it went to. */
  async function put(name: string, blob: Blob, type: string) {
    if (await local()) {
      const r = await fetch(projectTool("qa") + "/file?name=" + encodeURIComponent(name), { method: "POST", headers: { "X-Studio": "1", "Content-Type": type }, body: blob });
      if (r.ok) return ((await r.json()) as { file: string }).file;
      toast("Không ghi được " + name + ": " + r.status, { error: true });
    }
    download(name, blob);
    return name.split("/").pop()!;
  }
  /** The next drawn frame as a PNG; `clip` is asked once the frame is drawn (a run names itself after what it started). */
  async function shoot(clip: () => string, frame: number, fps: number, folder = day()): Promise<QaShot> {
    const canvas = await nextFrame();
    const blob = await new Promise<Blob>((r, f) => canvas.toBlob((b) => (b ? r(b) : f(new Error("toBlob"))), "image/png"));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const name = `${folder}/${slug(c.item())}-${slug(clip())}-f${frame}.png`;
    const shot: QaShot = { file: await put(name, blob, "image/png"), frame, fps, w: canvas.width, h: canvas.height, sha256: await sha256(bytes) };
    shots.push(shot);
    if (shots.length > 2000) shots.shift();
    return shot;
  }
  /** "P": the picture on screen now, named after the item, the clip and its frame. */
  async function shot() {
    const n = c.now(),
      fps = c.fps(),
      frame = n.t !== undefined ? Math.round(n.t * fps) : 0;
    const s = await shoot(() => n.name || "none", frame, fps);
    toast("Đã chụp " + s.file);
    return s;
  }
  /** `n` fixed steps (1/60 s) from the start of what start() plays, one picture after each; at most 240. */
  async function sequence(n = 60) {
    const count = Math.max(1, Math.min(MOST, Math.round(Number(n) || 60)));
    const task = startTask("Chuỗi frame", count),
      out: QaShot[] = [];
    // The clip the first step started, read after its frame was drawn: every picture of the run carries it.
    let clip = "";
    const named = () => (clip ||= c.now().name || "none");
    try {
      // The first step starts it; each later one moves the held fight one step on from where it stands. Between steps
      // the studio camera comes to rest on the held pose (replay.ts), the same way every run.
      for (let k = 1; k <= count && !task.signal.aborted; k++) {
        const picture = shoot(named, k, 60);
        void replay.holdAt(k === 1 ? () => c.start() : () => {}, 1);
        out.push(await picture);
        task.step();
      }
    } finally {
      replay.release();
      task.end();
    }
    toast(`Đã chụp ${out.length} frame`);
    return out;
  }

  // ---- Hit-stop and shake --------------------------------------------------------------------------------------------
  const stopButton = button({ variant: "bare", cmd: "arena.hitstop", attrs: { class: "[&.on]:text-fg", title: "Hit-stop: trúng đòn thì trận đấu dừng một chút. Tắt để xem chiêu liền mạch." } }, "Hit-stop");
  const shakeButton = button({ variant: "bare", cmd: "arena.shake", attrs: { class: "[&.on]:text-fg", title: "Rung camera khi trúng đòn: bật (1) hoặc tắt (0)" } }, "Rung");
  const shakeField = numberField({
    label: "Rung camera",
    min: 0,
    max: 1,
    step: 0.05,
    value: tuning.shake,
    reset: { label: "Về 1", cmd: "arena.shake", args: 1 },
    attrs: { data: { qa: "shake" } },
    onInput: (v) => setShake(v, true),
    onCommit: () => history.seal(),
  });
  const paneStop = button({ variant: "bare", cmd: "arena.hitstop", attrs: { class: "[&.on]:text-fg", title: "Hit-stop khi trúng đòn" } }, "Hit-stop");
  function draw() {
    for (const b of [stopButton, paneStop]) pressed(b, tuning.stop);
    pressed(shakeButton, tuning.shake > 0);
    shakeField.set(tuning.shake);
  }
  function setStop(on: boolean) {
    if (tuning.stop === on) return;
    tuning.stop = on;
    draw();
    // U4.4: the fight's tuning is the workspace's; undone to the value before, not pressed again.
    history.push({ label: on ? "Bật hit-stop" : "Tắt hit-stop", by: "workspace", undo: () => setStop(!on), redo: () => setStop(on) });
  }
  function setShake(v: number, drag = false) {
    const was = tuning.shake,
      now = Math.max(0, Math.min(1, v));
    if (was === now) return;
    tuning.shake = now;
    draw();
    history.push({ label: `Rung ${now}`, by: "workspace", undo: () => setShake(was), redo: () => setShake(now), mergeKey: drag ? "qa.shake" : undefined });
  }

  // ---- The hit-stop and shake check ----------------------------------------------------------------------------------
  /** The fighter's basic attack on the target dummy in fixed steps, held in place: how many steps the move lasts, and the
   *  camera at each step. The move is what the fighter plays one step in; it is over when it plays something else.
   *  `max` steps are run whatever happens (a fixed-step run cannot be cut short). The shake is the camera's offset
   *  from the studio camera's eye (camera.position less the eye the Studio set that frame): with shake 0 it is 0. */
  async function probe(o: { clip?: string; max?: number } = {}) {
    const max = o.max ?? 150;
    const log: { step: number; name: string; t?: number; eye: number[]; studio: number[] }[] = [];
    const watch = () => {
      const left = replay.remaining;
      if (left === null) return;
      const n = host.clip();
      log.push({ step: max - left, name: n.name, t: n.t, eye: host.lens().slice(0, 3), studio: c.eye() });
    };
    perFrame.add(watch);
    try {
      await replay.holdAt(() => {
        c.attack();
        host.inPlace(true);
      }, max);
      await rafs(2);
    } finally {
      perFrame.delete(watch);
      host.inPlace(false);
      replay.release();
    }
    // One entry a step: the last drawn frame of each.
    const by = new Map<number, (typeof log)[number]>();
    for (const e of log) if (e.step > 0) by.set(e.step, e);
    const steps = [...by.values()].sort((a, b) => a.step - b.step);
    const name = steps[0]?.name ?? "";
    const over = steps.find((e) => e.name !== name)?.step ?? max + 1;
    const stops = c.stops(name).length || !o.clip ? c.stops(name) : c.stops(o.clip);
    // The hit window: from the step the first hit lands to 0.5 s after it.
    const hitAt = (stops.length && steps.find((e) => e.name === name && (e.t ?? 0) >= stops[0][0])?.step) || 1;
    const window = steps.filter((e) => e.step >= hitAt && e.step <= hitAt + 30);
    const sd = (pts: number[][]) => {
      const mean = [0, 1, 2].map((i) => pts.reduce((s, e) => s + e[i], 0) / Math.max(1, pts.length));
      return Math.sqrt(pts.reduce((s, e) => s + e.reduce((q, x, i) => q + (x - mean[i]) ** 2, 0), 0) / Math.max(1, pts.length));
    };
    return {
      name,
      stop: tuning.stop,
      shake: tuning.shake,
      /** Fixed steps the move lasted. */
      steps: over - 1,
      stops: stops.map(([, x]) => x),
      stopSteps: +(stops.reduce((q, [, x]) => q + x, 0) / STEP).toFixed(3),
      hitAt,
      /** Standard deviation of the camera's position in the hit window (m), and of its offset from the studio eye. */
      eyeSd: sd(window.map((e) => e.eye)),
      shakeSd: sd(window.map((e) => e.eye.map((x, i) => x - e.studio[i]))),
      studioSd: sd(window.map((e) => e.studio)),
      samples: window.length,
      /** Every step: name, clip time (s). */
      log: steps.map((e) => [e.step, e.name, e.t === undefined ? null : +e.t.toFixed(4)]),
    };
  }

  // ---- QA bundle -------------------------------------------------------------------------------------------------------
  const build = () => document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.getAttribute("src") ?? "dev";
  function bundle(): QaBundle {
    const l = perf.live(),
      m = perf.memory();
    const b: QaBundle = {
      schema: "vesper-studio-qa",
      version: 1,
      when: new Date().toISOString(),
      build: build(),
      state: c.snapshot(),
      tuning: { stop: tuning.stop, shake: tuning.shake },
      perf: { fps: l.fps, calls: l.calls, tris: l.triangles, programs: m.programs, gpuBytes: m.gpuBytes },
      shots: shots.slice(),
    };
    const p = c.presets?.();
    if (p?.length) b.presets = p;
    return b;
  }
  async function exportBundle() {
    const b = bundle();
    const at = b.when.slice(11, 19).replace(/:/g, "");
    const file = await put(`${day()}/qa-${slug(c.item())}-${at}.json`, new Blob([JSON.stringify(b, null, 1)], { type: "application/json" }), "application/json");
    toast("Đã xuất gói QA " + file);
    return { file, bundle: b };
  }
  /** Why a file is not a QA bundle this Studio reads; null when it is one. */
  function invalid(v: unknown): string | null {
    const b = v as Partial<QaBundle> | null;
    if (!b || typeof b !== "object") return "Tệp không phải JSON của một gói QA.";
    if (b.schema !== "vesper-studio-qa") return `Sai schema: "${String(b.schema)}", cần "vesper-studio-qa".`;
    if (b.version !== 1) return `Gói phiên bản ${String(b.version)}: Studio này chỉ đọc phiên bản 1.`;
    if (!b.state || typeof b.state !== "object") return "Gói thiếu trạng thái (state).";
    if (!Array.isArray(b.shots)) return "Gói thiếu danh sách ảnh (shots).";
    return null;
  }
  /** Check a bundle, put the Studio back in its state, hit-stop and shake, then hand over its presets. */
  async function load(v: unknown): Promise<{ ok: boolean; reason?: string; presets?: string }> {
    const why = invalid(v);
    if (why) {
      toast("Không nhập được gói QA. " + why, { error: true });
      return { ok: false, reason: why };
    }
    const b = v as QaBundle;
    await c.restore(b.state);
    if (b.tuning) {
      tuning.stop = b.tuning.stop !== false;
      tuning.shake = Math.max(0, Math.min(1, Number(b.tuning.shake ?? 1)));
      draw();
    }
    let presets: string | undefined;
    if (b.presets?.length) {
      if (c.loadPresets) c.loadPresets(b.presets);
      else presets = `${b.presets.length} preset chưa nạp: cần xưởng Kỹ năng VFX (A4).`;
    }
    toast("Đã nhập gói QA" + (presets ? ". " + presets : ""));
    return { ok: true, presets };
  }
  const picker = h("input", { type: "file", accept: "application/json,.json", hidden: true });
  picker.addEventListener("change", async () => {
    const f = picker.files?.[0];
    picker.value = "";
    if (!f) return;
    let v: unknown = null;
    try {
      v = JSON.parse(await f.text());
    } catch {
      // Not JSON: load() says so.
    }
    await load(v);
  });

  // ---- Commands and controls -----------------------------------------------------------------------------------------
  const group = "Kiểm thử";
  commands.add(
    { id: "arena.hitstop", title: "Bật hoặc tắt hit-stop khi trúng đòn", group, run: (on) => setStop(typeof on === "boolean" ? on : !tuning.stop) },
    { id: "arena.shake", title: "Rung camera khi trúng đòn: bật hoặc tắt, hoặc một mức từ 0 đến 1", group, run: (v) => setShake(typeof v === "number" ? v : tuning.shake > 0 ? 0 : 1) },
    { id: "qa.shot", title: "Chụp khung hình thành PNG", group, keys: ["P"], run: () => shot() },
    // U1.4: an exclusive job (it holds the fight step by step): off while Đo tất cả or another such job runs.
    job({ id: "qa.sequence", title: "Chụp chuỗi frame theo bước cố định (tối đa 240)", group, run: (n) => sequence(typeof n === "number" ? n : Number(countBox.value)) }),
    { id: "qa.export", title: "Xuất gói QA (trạng thái, số hiệu năng, ảnh, preset)", group, run: () => exportBundle() },
    { id: "qa.import", title: "Nhập gói QA từ tệp JSON", group, run: () => picker.click() },
  );
  c.beside.append(stopButton, shakeButton);
  const sequenceButton = button({ variant: "bare", cmd: "qa.sequence", attrs: { title: "Phát lại chiêu vừa xem (hoặc clip từ đầu) theo bước 1/60 s, một PNG mỗi bước" } }, "Chuỗi frame");
  lockWhileBusy(sequenceButton);
  const countBox = h("input", { type: "number", class: "ui-input ui-number", min: "1", max: String(MOST), step: "1", value: "60", "aria-label": "Số frame của chuỗi (tối đa 240)" });
  c.pane.append(
    h("div", { data: { hook: "qa" }, class: "lab-section qa-pane [&_.ui-number]:w-16 [&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-xs [&_h3]:font-semibold [&_h3]:text-dim" },
      h("h3", null, "Trận đấu"),
      h("div", { class: "chips" }, paneStop),
      shakeField.root,
      h("h3", null, "Chụp ảnh"),
      h("div", { class: "chips" },
        button({ variant: "bare", cmd: "qa.shot", attrs: { title: "PNG đúng cỡ bộ đệm vẽ (P)" } }, "Chụp ảnh ", h("kbd", null, "P")),
        sequenceButton,
        countBox),
      h("p", { class: "st-soon" }, "Ở máy dev, ảnh vào thư mục QA của dự án theo ngày. Khi mở bản tĩnh, trình duyệt tải về."),
      h("h3", null, "Gói QA"),
      h("div", { class: "chips" },
        button({ variant: "bare", cmd: "qa.export", attrs: { title: "Trạng thái, số hiệu năng, danh sách ảnh kèm sha256, preset" } }, "Xuất gói QA"),
        button({ variant: "bare", cmd: "qa.import", attrs: { title: "Mở một gói QA: kiểm schema và phiên bản, rồi về đúng trạng thái" } }, "Nhập gói"),
        picker),
    ),
  );
  draw();

  return {
    shot,
    sequence,
    probe,
    bundle,
    exportBundle,
    load,
    /** The state a bundle holds now (L7's snapshot()). */
    state: c.snapshot,
    tuning: () => ({ stop: tuning.stop, shake: tuning.shake }),
    shots: () => shots.slice(),
    /** A copy of the next drawn frame (the free request of Xưởng nhân vật sends it, round A7). */
    frame: nextFrame,
    /** The drawing buffer's size now. */
    size: () => {
      const cv = c.canvas();
      return { w: cv.width, h: cv.height };
    },
  };
}
