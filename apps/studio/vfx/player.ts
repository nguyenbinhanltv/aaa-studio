// The Studio's effect player (docs/roadmap.md loop V1): one frame clock for every effect source (source.ts). It is
// ticked from studio.ts each(), right after replay.step(), so in fixed-step mode it moves exactly 1/60 s a frame. Pure and
// resim sources not tied to a fighter's clip show on the timeline as a clip of their own; game moves are live and can only
// be played again; clips with effects are scrubbed through the timeline as before. Until the docked shell (L4) the
// sources and their controls live at the top of the VFX drawer and in window.__studio.vfx. Rooms (labhost.ts, V2) draw in
// their own viewport and hand the player their sources; while one is open the game stands still and the timeline's
// play, pause and speed drive the room's clock instead.
import * as T from "three";
import "./vfx.css";
import type { Cast, CastRoom, EffectsCapability, Fx, RoomInfo } from "../../../packages/project-api/effects";
import type { Clip } from "../timeline";
import type { Frame } from "../replay";
import type { EffectSource, Layer, Outcome, Scrub, SeekState } from "./source";
import { gameSources } from "./adapters/game";
import { refusal } from "./sources";
import { clipSources } from "./adapters/clip";
import { takeBrowser } from "./browser";
import { sample } from "./adapters/frame";
import { labShell, type LabHost } from "./labhost";
import { bind, commands } from "../ui/commands";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { effect, signal, text, type Read } from "../ui/store";
import { lazyPart } from "../ui/lazy";
import type { EffectCost } from "../perf";

/** The slice of the timeline the player drives (apps/studio/timeline.ts). */
interface Timeline {
  pick(name: string): boolean;
  seek(t: number): void;
  reset(): void;
  readonly clip: string | null;
  readonly stopped: boolean;
}
export interface VfxHost {
  scene: T.Scene;
  /** The project's rooms and the rooms it supplies (its effects capability), and the items whose takes the take list
   *  shows. */
  rooms: readonly RoomInfo[];
  castRoom?(id: string): Promise<CastRoom | undefined>;
  takes?: EffectsCapability["takes"];
  /** The project declares the reference library ("vfx-library"). */
  library?: boolean;
  /** The item on the stage. */
  item(): string;
  /** Its VFX drawer entries. */
  fx(): Fx[];
  /** The fighter's clips whose effects run on the clip's time. */
  clips(): Clip[];
  run(f: Fx): void;
  /** Play `f` again in fixed steps and hold after `frames` (apps/studio/replay.ts holdAt). */
  hold(f: Fx, frames: number): Promise<void>;
  /** Fixed steps left before the hold, while one runs. */
  holding(): number | null;
  release(): void;
  playClip(name: string): void;
  seekClip(t: number): void;
  /** Where the subject stands: a scene source is put there. */
  at(): T.Vector3;
  timeline(): Timeline | null;
  /** The main renderer and the camera of its last frame (apps/studio/perf.ts). */
  device(): { gl: T.WebGLRenderer; camera: T.Camera } | null;
  grab(): Promise<Frame>;
  /** The game's playback rate (0 stops time); without an argument, just read it. */
  rate(r?: number): number;
  /** The stage area left free by the panels, where a room shows until the docked shell (L4). */
  safe(): { left: number; top: number; right: number; bottom: number };
  /** Sample a room's frames in the Lab's cost meter (apps/studio/perf.ts watch); returns the undo. */
  watch(scene: T.Scene): () => void;
  compare(a: Frame, b: Frame): { mean: number; changed: number };
  toast(text: string, o?: { error?: boolean; action?: { label: string; run(): void } }): void;
  // Studio v2 V4: the anchors of "Đặt vào cảnh" (apps/studio/vfx/place.ts) and the cost meter (apps/studio/perf.ts cost()).
  /** The fight's weapon point (first three numbers) and head. */
  tip?(): number[];
  /** The active fighter's sword hilt, world position. */
  hilt?(): number[];
  /** The subject's bones (apps/studio/rig.ts bones()). */
  bones?(): T.Object3D[];
  /** The clip on the timeline: seconds in. */
  now?(): { t: number } | null;
  /** What `root` adds to the frame on screen; with null, the whole frame's numbers. */
  cost?(root: T.Object3D | null): EffectCost | null;
  /** Studio v2 A4: the layers of the game's moves (apps/studio/vfx/layers.ts). */
  layers?(): Layer[];
  setLayer?(id: string, on: boolean): void;
  /** Studio v3 W6: a room is about to open; the rooms belong to the Thư viện VFX, which shows their panel. */
  toRoom?(): void;
  /** U1.7: the Kỹ năng VFX workspace is on screen. A "back to frame N" hold ends when it closes. */
  shown?: Read<boolean>;
  /** U2.2: a scrubbable source (a take, the sample, a room's) starts from its first frame (apps/studio/vfx/sources.ts). */
  began?(s: EffectSource): void;
}

/** One outcome of the source (hit, miss, cancelled). */
const OUTCOME =
  "inline-flex h-6 min-h-6 w-auto cursor-pointer items-center rounded-pill border border-solid border-line bg-transparent px-2.5 py-0 font-sans text-xs text-dim hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-accent aria-pressed:bg-tint aria-pressed:text-accent";
const SCRUB_NOTE: Record<Scrub, string> = {
  pure: "Tua tự do",
  resim: "Mô phỏng lại: lùi là đặt lại rồi chạy tới",
  live: "Chiêu này chạy bằng trận đấu: chỉ phát lại từ đầu",
};
const ORIGIN: Record<EffectSource["origin"], string> = {
  game: "Của game",
  spec: "Hợp đồng khung hình",
  library: "Thư viện VFX",
  vendor: "Tham khảo, không phải hiệu ứng của Vesper",
};
const OUTCOMES: Record<Outcome, string> = { hit: "Trúng", miss: "Trượt", cancel: "Hủy", block: "Đỡ" };
/** Sources shown as a clip of their own on the timeline. */
const own = (s: EffectSource | null) => !!s && s.scrub !== "live" && !s.id.startsWith("clip:");
const describe = (s: EffectSource) => ({
  id: s.id,
  name: s.name,
  origin: s.origin,
  stage: s.stage,
  scrub: s.scrub,
  fps: s.fps,
  frames: s.frames,
  loop: s.loop,
  markers: s.markers,
  outcomes: s.outcomes,
  licence: s.licence,
});

export function studioVfx(host: VfxHost) {
  let active: EffectSource | null = null,
    time = 0,
    shown = -1,
    item = "",
    game: EffectSource[] = [],
    clips: EffectSource[] = [];
  const state0: SeekState = { outcome: "hit", cancelAt: 0 };
  const spec: EffectSource[] = [];
  /** Sources that come and go with a room (V2) or a reference effect (V3). */
  const extra = new Set<EffectSource>();
  let warmed = new WeakSet<EffectSource>();
  // A room's clock: the timeline's rate while a room is open (the game's own stays at 0), and the wall time of the last tick.
  let roomRate = 1,
    wall = 0;
  // A long resim source is moved only when the scrub bar is let go (stepping hundreds of frames per drag event stalls).
  let dragging = false,
    pending: number | null = null;
  addEventListener("pointerdown", (e) => (dragging = (e.target as HTMLElement | null)?.classList?.contains("st-scrub") ?? false), true);
  addEventListener(
    "pointerup",
    () => {
      dragging = false;
      if (pending !== null && active) {
        const t = pending;
        pending = null;
        draw(Math.max(0, Math.min(active.frames - 1, t * active.fps)));
      }
    },
    true,
  );
  // The game is held on a frame by "back to frame N" (live sources): only the player lets it go again. U1.7: the frame
  // asked for (null while the game runs) and whether the fixed steps have reached it, as signals: the transport's chip
  // "Đang giữ khung N · Tiếp" and vfx.resume follow them. The hold ends on Tiếp, on another source or clip, on another
  // item (refresh) and when the Kỹ năng VFX workspace closes (host.shown).
  const heldAt = signal<number | null>(null),
    landed = signal(false);
  // Each hold's ticket: a release while the steps still run bumps it, so that hold is let go once it lands.
  let holds = 0;
  // The replay's own promise of the hold the game adapter just asked for (gameSources' hold, below).
  let asked: Promise<void> | null = null;
  const release = () => {
    if (heldAt.peek() !== null) host.release();
    heldAt.set(null);
    landed.set(false);
    holds++;
  };

  // ---- Drawer ------------------------------------------------------------------
  const root = h("div", { data: { hook: "source-panel" }, class: "vx-panel" }),
    head = h("div", { data: { hook: "source" }, class: "vx-source flex flex-col gap-2 rounded-xl border border-solid border-line bg-inset p-3" }),
    name = h("strong", { class: "vx-name" }),
    origin = h("em", { class: "vx-origin text-xs text-dim not-italic" }),
    note = h("span", { data: { hook: "scrub-note" }, class: "vx-scrubnote text-xs text-dim" }),
    live = h("div", { data: { hook: "source-live" }, class: "vx-live flex flex-wrap items-center gap-2 [&>button]:w-auto" }),
    goto = h("input", { class: "vx-goto ui-input ui-number w-16", "aria-label": "Khung cần về" }),
    gotoB = button({ variant: "outline", size: "sm", cmd: "vfx.goto", attrs: { title: "Phát lại từ đầu rồi chạy đúng N bước cố định 1/60 giây, rồi giữ" } }, "Về khung"),
    resume = button({ variant: "outline", size: "sm", cmd: "vfx.resume", attrs: { title: "Thôi giữ khung, chạy tiếp" } }, "▶ Tiếp"),
    progress = h("output", { data: { hook: "progress" }, class: "vx-progress text-xs text-dim tabular-nums" }),
    // The countdown "12/30": one text node, written only when the count changes.
    count = progress.appendChild(document.createTextNode("")),
    outcomes = h("div", { class: "vx-outcomes flex flex-wrap gap-1 empty:hidden", role: "group", "aria-label": "Kết cục" }),
    layers = h("div", { class: "vx-layers flex flex-wrap gap-x-4 gap-y-1 empty:hidden", role: "group", "aria-label": "Lớp" }),
    rooms = h("div", { class: "vx-rooms" }),
    list = h("div", { class: "chips vx-sources" });
  goto.type = "number";
  goto.min = "0";
  goto.value = "30";
  goto.title = "Số khung (60 khung một giây)";
  goto.onkeydown = (e) => e.stopPropagation();
  const say = (s: string) => {
    if (count.data !== s) count.data = s;
  };
  // Studio v2 L1: the player's controls are commands (apps/studio/ui/commands.ts).
  const group = "Nguồn hiệu ứng";
  commands.add(
    { id: "vfx.goto", title: "Về khung N (nguồn chạy thật)", group, enabled: () => active?.scrub === "live", why: () => refusal("goto", active?.scrub) ?? "", run: (n) => seek(Number(n ?? goto.value) || 0) },
    { id: "vfx.resume", title: "Thôi giữ khung, chạy tiếp", group, enabled: () => heldAt() !== null, why: () => "không có khung nào đang giữ", run: release },
    { id: "vfx.outcome", title: "Kết cục: trúng, trượt, bị ngắt", group, enabled: () => !!active, run: (o) => active?.outcomes.includes(o as Outcome) && setOutcome(o as Outcome) },
    { id: "vfx.layer", title: "Bật hoặc tắt một lớp", group, enabled: () => !!active, run: (a) => setLayer((a as { id: string; on: boolean }).id, (a as { id: string; on: boolean }).on) },
    { id: "vfx.pick", title: "Chọn nguồn hiệu ứng", group, run: (id) => pick(String(id)) },
  );
  live.append(goto, gotoB, resume, progress);
  // U1.7: while the game is held, the transport says so with its own Tiếp (studio.ts puts the chip in the row), so a
  // hold is never out of sight of the scrub bar it stops.
  const holdText = h("span", { data: { hook: "hold-text" }, class: "vx-hold-text" }),
    holdChip = h(
      "div",
      { class: "vx-hold", role: "group", "aria-label": "Khung đang giữ", data: { ui: "hold" }, hidden: true },
      holdText,
      button({ variant: "outline", size: "sm", cmd: "vfx.resume", attrs: { title: "Thôi giữ khung, chạy tiếp" } }, "Tiếp"),
    );
  effect(() => {
    const n = heldAt();
    if (holdChip.hidden !== (n === null)) holdChip.hidden = n === null;
    if (n === null) delete holdChip.dataset.hold;
    else holdChip.dataset.hold = String(n);
    resume.disabled = n === null;
  });
  text(holdText, () => {
    const n = heldAt();
    return n === null ? "" : landed() ? `Đang giữ khung ${n}` : `Đang về khung ${n}`;
  });
  // U1.7: leaving the Kỹ năng VFX workspace lets the game run again.
  let inWs = false;
  if (host.shown)
    effect(() => {
      const on = host.shown!();
      if (inWs && !on) release();
      inWs = on;
    });
  head.append(name, origin, note, live, outcomes, layers);
  const swords = takeBrowser();
  // Studio v3 W6: the Kỹ năng VFX keeps the move's head and the item's takes; the open room's panel and the test sources
  // (the frame-contract sample, a room's own) are the Thư viện VFX's (`library` below, under its card's details).
  root.append(head, swords.root);
  const libraryPart = h("div", { data: { hook: "source-panel" }, class: "vx-panel vx-libpart" }, rooms, h("details", { data: { fold: "sources" } }, h("summary", null, "Nguồn thử"), list));
  head.hidden = true;

  /** The timeline's scrub bar, marked with how the active source scrubs. */
  function markScrub() {
    const bar = document.querySelector<HTMLInputElement>("#studio .st-scrub");
    if (!bar) return;
    const kind = active?.scrub ?? "";
    if ((bar.dataset.scrub ?? "") === kind) return;
    if (kind) bar.dataset.scrub = kind;
    else delete bar.dataset.scrub;
    bar.title = kind ? SCRUB_NOTE[kind] : "";
  }
  function drawHead() {
    swords.mark(active?.id);
    head.hidden = !active;
    markScrub();
    if (!active) return;
    head.dataset.src = active.id;
    head.dataset.scrub = active.scrub;
    // Only when the words change: a text write, even of the same words, is a DOM mutation, and the head is drawn
    // again each time a looped game clip comes round.
    for (const [el, text] of [[name, active.name], [origin, ORIGIN[active.origin]], [note, SCRUB_NOTE[active.scrub]]] as const)
      if (el.textContent !== text) el.textContent = text;
    live.hidden = active.scrub !== "live";
    outcomes.replaceChildren();
    if (active.outcomes.length > 1)
      for (const o of active.outcomes) {
        outcomes.append(button({ variant: "bare", cmd: "vfx.outcome", args: o, attrs: { class: OUTCOME, "aria-pressed": String(state0.outcome === o), data: { outcome: o } } }, OUTCOMES[o]));
      }
    layers.replaceChildren();
    for (const l of active.layers()) {
      const row = h("label", { data: { hook: "layer-row" }, class: "vx-layer flex min-h-6 min-w-0 cursor-pointer items-center gap-2 text-sm" }),
        box = h("input");
      row.dataset.layer = l.id;
      if (l.hint) row.title = l.hint;
      box.type = "checkbox";
      box.checked = l.on;
      box.dataset.cmd = "vfx.layer";
      box.onchange = () => void commands.run("vfx.layer", { id: l.id, on: box.checked });
      row.append(box, h("span", { class: "min-w-0 truncate" }, l.name));
      // A layer simulated on in a pure source (Nguyệt Môn's embers) says so: going back runs it again from its seed.
      if (l.resim) row.append(h("small", { class: "vx-resim flex-none text-xs text-dim", data: { hook: "resim", scrub: "resim" }, title: SCRUB_NOTE.resim }, "mô phỏng lại"));
      layers.append(row);
    }
  }
  // Studio v2 A3: a looping clip played again each round leaves the list as it was: no nodes rebuilt for nothing.
  let listKey = "";
  function drawList() {
    const all = [...spec, ...extra],
      key = all.map((s) => s.id + (active === s ? "*" : "")).join("|");
    if (key === listKey && list.childElementCount === all.length) return;
    listKey = key;
    list.replaceChildren();
    for (const s of all) {
      const b = h("button", { class: "vx-src" }, s.name);
      b.dataset.src = s.id;
      b.title = `${ORIGIN[s.origin]} · ${SCRUB_NOTE[s.scrub]}`;
      b.classList.toggle("on", active === s);
      bind(b, "vfx.pick", s.id);
      list.append(b);
    }
  }

  // ---- Sources -----------------------------------------------------------------
  function refresh(reloadClips = false) {
    const now = host.item();
    if (now === item && !reloadClips) return;
    // U1.7: a hold belongs to the item it was asked on.
    if (item && now !== item) release();
    item = now;
    // A source drawn on the stage belongs to the item it was opened on.
    if (active && active.stage === "scene" && own(active) && !extra.has(active)) leave();
    game = gameSources(item, host.fx(), {
      run: host.run,
      // The replay's promise is kept: seek() counts down until the hold has truly landed (not before the fight loads).
      hold: (f, n) => (asked = host.hold(f, n)),
      layers: host.layers,
      setLayer: host.setLayer,
    });
    const takes = host.clips();
    clips = clipSources(item, takes, { playClip: host.playClip, seek: host.seekClip });
    const owner = host.takes?.find((t) => t.item === item);
    swords.populate(owner, owner ? takes : []);
    if (active && !own(active) && !extra.has(active)) active = null;
    drawHead();
  }
  function all() {
    refresh();
    if (!spec.length) spec.push(sample());
    return [...game, ...clips, ...spec, ...extra];
  }
  /** Take the active own-clip source off the stage. */
  function leave() {
    if (!active) return;
    active.transport?.(time, 0);
    if (own(active) && active.stage === "scene") active.root?.removeFromParent();
    active = null;
    shown = -1;
  }
  async function activate(s: EffectSource) {
    release();
    if (active !== s) leave();
    if (s.stage === "scene" && s.root) {
      s.root.position.copy(host.at());
      host.scene.add(s.root);
    }
    // A room's source warms on the room's renderer; a scene source on the main pass, once it has drawn a frame.
    const d = host.device();
    if (!warmed.has(s) && (d || s.stage === "room")) {
      await s.warm(d?.gl as T.WebGLRenderer, d?.camera as T.Camera, host.scene);
      warmed.add(s);
    }
    active = s;
    time = 0;
    shown = -1;
    // A source with its own cancel moment (a library spell) brings it; the others keep the player's.
    state0.cancelAt = s.cancelAt ?? Math.min(state0.cancelAt || Math.floor(s.frames / 3), s.frames - 1);
    draw(0);
    host.timeline()?.pick(s.id);
    // Compile and synthesize before starting the real-time soundtrack clock.
    if (s.transport) wall = performance.now();
    drawHead();
    drawList();
  }
  async function pick(id: string) {
    const s = all().find((x) => x.id === id);
    if (!s) return false;
    if (s.stage === "scene" && shell.room) await shell.close();
    if (s.scrub === "live") {
      const f = host.fx().find((x) => `game:${item}:${x.id}` === id);
      if (f) host.run(f);
    } else if (s.id.startsWith("clip:")) host.timeline()?.pick(s.id.slice(`clip:${item}:`.length));
    else await activate(s);
    return true;
  }
  function draw(frame: number) {
    if (!active || frame === shown) return;
    shown = frame;
    active.seek(frame, state0);
  }
  function setOutcome(o: Outcome, cancelAt?: number) {
    state0.outcome = o;
    if (cancelAt !== undefined) state0.cancelAt = cancelAt;
    const f = shown;
    shown = -1;
    draw(Math.max(0, f));
    drawHead();
  }
  function setLayer(id: string, on: boolean) {
    active?.setLayer(id, on);
    // Studio v2 A4: a live move goes on playing; its layers are hidden at the draw (layers.ts), not seeked again.
    if (active?.scrub === "live") return drawHead();
    const f = shown;
    shown = -1;
    draw(Math.max(0, f));
  }
  /** Go to a frame: through the timeline for clips and own-clip sources, by a fixed-step replay for live ones. */
  async function seek(frame: number) {
    refresh();
    if (!active) return;
    frame = Math.max(0, Math.min(active.frames - 1, frame));
    if (active.scrub === "live") {
      frame = Math.round(frame);
      release();
      asked = null;
      if (frame > 0) heldAt.set(frame);
      const ticket = holds;
      active.seek(frame, state0);
      // Frame 0 plays the move again from its start: nothing is held.
      const run = asked ?? Promise.resolve();
      let settled = false;
      run.then(
        () => void (settled = true),
        () => void (settled = true),
      );
      // Count the fixed steps down while the replay runs. Before the fight has loaded, holding() is still null: the
      // count stays at 0 and waits for the hold itself (it used to end at once and resolve before the hold began).
      const look = () => {
        if (ticket !== holds) return;
        const left = host.holding();
        say(`${left ? frame - left : settled ? frame : 0}/${frame}`);
        if (!settled) requestAnimationFrame(look);
      };
      look();
      try {
        await run;
      } catch (e) {
        if (ticket === holds) release();
        say("");
        throw e;
      }
      if (ticket !== holds) {
        // Let go while the steps still ran (Tiếp, another workspace or item): the replay ignores a release until the
        // hold has landed, so it is let go now, unless a newer hold has taken over.
        if (heldAt.peek() === null) host.release();
        return;
      }
      if (frame > 0) landed.set(true);
      say(`${frame}/${frame}`);
      return;
    }
    host.timeline()?.seek(frame / active.fps);
  }

  // ---- Rooms -----------------------------------------------------------------------
  const shell = labShell({
    rooms: host.rooms,
    castRoom: host.castRoom,
    library: host.library,
    safe: host.safe,
    panel: rooms,
    rate: host.rate,
    toast: host.toast,
    watch: host.watch,
    add: (s) => player.add(s),
    remove: (s) => player.remove(s),
    activate,
    current: () => active,
    clock: { frame: () => Math.max(0, shown), playing: () => roomRate > 0 },
    seek: (frame) => void seek(frame),
    outcome: (o) => setOutcome(o),
    layer(id, on) {
      setLayer(id, on);
      drawHead();
    },
    refresh: drawHead,
    leaving: (id, canvas) => page?.leaving(id, canvas),
    changed: (id) => page?.roomChanged(id),
  });
  /** Open a room in the Thư viện VFX (Studio v3 W6). */
  // Rooms on their way in: the transport row is theirs from the start, so a room is measured in the cell it keeps.
  let coming = 0;
  async function openRoom(id: string, state?: unknown) {
    coming++;
    try {
      host.toRoom?.();
      await shell.open(id, state);
    } finally {
      coming--;
    }
  }
  /** Where the player is: the source, its frame, outcome and layers, and the room with its own state. */
  function state() {
    if (!active) return null;
    return {
      src: active.id,
      frame: own(active) ? Math.max(0, shown) : null,
      outcome: state0.outcome,
      cancelAt: state0.cancelAt,
      off: active.layers().filter((l) => !l.on).map((l) => l.id),
      room: shell.room ? { id: shell.room.id, state: shell.room.state?.() ?? null } : null,
    };
  }
  /** Back to a saved state (a note's): the room first, then the source, its layers, outcome and frame. */
  async function restore(saved: unknown) {
    const s = saved as ReturnType<typeof state>;
    if (!s?.src) return false;
    if (s.room) await openRoom(s.room.id, s.room.state);
    else if (shell.room) await shell.close();
    // A fighter clip's source follows the clip the note already restored (picking it again would restart the clip at 0).
    if (active?.id !== s.src && (s.src.startsWith("clip:") || !(await pick(s.src)))) return false;
    if (!active || active.id !== s.src) return false;
    for (const l of active.layers()) active.setLayer(l.id, !s.off?.includes(l.id));
    setOutcome(s.outcome ?? "hit", s.cancelAt);
    // Only a source with its own clock owns the frame; a fighter clip's frame is the note's own clip and t.
    if (own(active) && s.frame != null) {
      host.timeline()?.seek(s.frame / active.fps);
      shown = -1;
      draw(s.frame);
    }
    drawHead();
    return true;
  }

  /** The room canvas's pixels now (qa.mjs's numbers): a hash, mean and near-white share of display values, GL error. */
  function probe() {
    const r = shell.gl();
    if (!r) return null;
    const g = r.getContext(),
      w = g.drawingBufferWidth,
      h = g.drawingBufferHeight,
      px = new Uint8Array(w * h * 4);
    g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px);
    let sum = 0,
      white = 0,
      bright = 0,
      hash = 2166136261;
    for (let i = 0; i < px.length; i += 4) {
      const y = 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
      sum += y;
      white += +(y > 250);
      bright += +(y > 65);
      hash = Math.imul(hash ^ ((px[i] << 16) | (px[i + 1] << 8) | px[i + 2]), 16777619);
    }
    return { hash: hash >>> 0, mean: sum / (w * h), white: white / (w * h), bright, glError: g.getError(), width: w, height: h };
  }

  // ---- Frames kept for the tests' picture checks ----------------------------------
  const frames: Frame[] = [];

  // ---- The card grid of the "Thư viện VFX" workspace (V4) -----------------------------
  /** Called every frame with the frame's time: a placed reference effect's own clock. */
  const tickers = new Set<(raw: number) => void>();
  const placeHost = { scene: host.scene, device: host.device, at: host.at, tip: host.tip, hilt: host.hilt, bones: host.bones, now: host.now };
  let page: ReturnType<(typeof import("./library"))["libraryPanel"]> | null = null;
  /** The active source's own cost, measured where it is drawn (a room's renderer, or the Studio's); a room draws again. */
  function cost() {
    if (!active || !host.cost) return null;
    const c = host.cost(active.root);
    if (active.stage === "room") {
      const f = shown;
      shown = -1;
      draw(Math.max(0, f));
    }
    return c;
  }
  const shelf = async (id: string) => {
    const r = shell.room as (LabHost & { select?(id: string): Promise<void> }) | null;
    if (r?.id === "vendor" && r.select) await r.select(id);
    else await openRoom("vendor", { id });
    return true;
  };

  all();
  drawList();
  const player = {
    root,
    /** U1.7: the transport's chip "Đang giữ khung N · Tiếp" ([data-ui="hold"]), shown while a hold lasts. */
    holdChip,
    clipsReady: () => refresh(true),
    /** Each frame, after replay.step(): move an own-clip source by the frame's time. */
    tick(raw: number, fixed = false) {
      refresh();
      const now = performance.now(),
        real = wall ? (now - wall) / 1000 : 0;
      wall = now;
      for (const f of tickers) f(raw);
      if (!own(active) || !active) return;
      // A room runs on its own clock: the game under it stands still. Fixed steps (the replay check) step it too.
      if (shell.room && active.stage === "room" && !fixed)
        raw = active.transport ? (document.hidden ? 0 : real * roomRate) : Math.min(1 / 24, real) * roomRate;
      if (raw > 0) time = (time + raw) % (active.frames / active.fps);
      const frame = Math.min(active.frames - 1, Math.floor(time * active.fps + 1e-6));
      // Standing still, a seek between frames (1.34 s is frame 80.4) keeps its picture: flooring it on the next tick
      // would show another one than the seek drew.
      if (raw > 0 || shown < 0 || Math.floor(shown + 1e-6) !== frame) draw(frame);
      active.transport?.(time, fixed || document.hidden ? 0 : roomRate);
    },
    /** UX5: the transport row is ours: a source of our own on it, a room open, or one on its way in. */
    onRow: () => !!own(active) || !!shell.room || coming > 0,
    /** For the timeline (studio.ts): the own-clip source playing, as the fighter's clip would be. */
    now() {
      if (!own(active) || !active) return null;
      return { name: active.id, t: Math.max(0, shown) / active.fps, dur: active.frames / active.fps };
    },
    clip(name: string): Clip | undefined {
      const s = active && own(active) && active.id === name ? active : null;
      if (!s) return undefined;
      return { name: s.id, label: s.name, dur: s.frames / s.fps, fps: s.fps, hits: s.markers.filter((m) => /impact|hit/.test(m.kind)).map((m) => m.frame / s.fps) };
    },
    /** The timeline starts `name`: true when it is the own-clip source (from its first frame) or another source id. */
    play(name: string) {
      // A live move's own strike starts its clip while its fixed steps run ("back to frame N"): that keeps the hold.
      if (!host.holding()) release();
      if (active && own(active) && active.id === name) {
        if (active.transport) wall = performance.now();
        time = 0;
        shown = -1;
        draw(0);
        host.began?.(active);
        return true;
      }
      if (/^(spec|lib|vendor):/.test(name)) return true;
      // A fighter clip: its effects are the source now, or none.
      leave();
      active = clips.find((c) => c.id === `clip:${item}:${name}`) ?? null;
      drawHead();
      drawList();
      if (active) host.began?.(active);
      return false;
    },
    /** The timeline moved to `t` seconds: true when the own-clip source took it. */
    seekTime(t: number) {
      if (!own(active) || !active) return false;
      time = t;
      if (dragging && active.scrub === "resim" && active.frames > 120) pending = t;
      else draw(Math.max(0, Math.min(active.frames - 1, t * active.fps)));
      return true;
    },
    /** The timeline's rate while a room is open; undefined otherwise (the game's own rate applies). */
    rate(r?: number) {
      if (!shell.room) return undefined;
      if (r !== undefined) {
        if (active?.transport && roomRate !== r) {
          wall = performance.now();
          if (!r) active.transport(time, 0);
        }
        roomRate = r;
      }
      return roomRate;
    },
    /** The canvas showing: a room's while one is open (notes and the replay check read it). */
    canvas: () => shell.canvas(),
    /** Where the player is, for a note. */
    state,
    restore,
    /** A VFX drawer entry was played (studio.ts runFx). */
    ran(f: Fx) {
      if (!host.holding()) release();
      refresh();
      leave();
      active = game.find((g) => g.id === `game:${item}:${f.id}`) ?? null;
      drawHead();
      drawList();
    },
    /** Studio v2 A4: a move's layers changed elsewhere (the Kỹ năng tab): its rows show them again. */
    layersChanged() {
      if (active?.scrub === "live") drawHead();
    },
    /** Sources a room or the reference list adds (V2, V3). */
    add(s: EffectSource) {
      extra.add(s);
      drawList();
    },
    remove(s: EffectSource) {
      if (active === s) leave();
      extra.delete(s);
      warmed.delete(s);
      drawHead();
      drawList();
    },
    activate,
    get active() {
      return active;
    },
    /** Take the source playing on its own clock, or the open room, off the stage. */
    async stop() {
      if (shell.room) await shell.close();
      if (own(active)) leave();
      drawHead();
      drawList();
    },
    /** The Thư viện VFX's page (Studio v2 V4, UX11): the grid of effects and rooms in `main`, its groups in `browser`, the
     *  chosen card in `inspector` over the open room's panel and the test sources (Studio v3 W6). Built (with its chunk
     *  loaded) the first time `shown` is true, so a Studio that never opens the workspace asks for none of it. U1.2: a
     *  chunk that does not load says so in the page, with Thử lại (command lib.load, apps/studio/ui/lazy.ts). */
    library(o: { main: HTMLElement; browser: HTMLElement; inspector: HTMLElement; shown: Read<boolean>; casts: readonly Cast[]; reference: boolean; stage(): void }) {
      o.inspector.append(libraryPart);
      return lazyPart({
        pane: o.main,
        shown: o.shown,
        what: "lưới hiệu ứng",
        cmd: "lib.load",
        group: "Thư viện VFX",
        load: () => import("./library").then((m) => {
          page = m.libraryPanel({
            main: o.main,
            browser: o.browser,
            inspector: o.inspector,
            rooms: host.rooms,
            casts: o.casts,
            reference: o.reference,
            room: () => shell.room?.id ?? null,
            stage: o.stage,
            place: placeHost,
            shelf: async (id) => void (await shelf(id)),
            closeRoom: async () => void (shell.room?.id === "vendor" && (await shell.close())),
            roomCost: cost,
            cost: (root) => host.cost?.(root) ?? null,
            ticker(fn) {
              tickers.add(fn);
              return () => void tickers.delete(fn);
            },
            toast: host.toast,
          });
        }),
      });
    },
    api: {
      /** Effect sources of the item: "fx" (default, the game's moves), "clip", "spec", or "all". */
      sources(group: "fx" | "clip" | "spec" | "all" = "fx") {
        const every = all();
        const pickOut =
          group === "fx" ? game : group === "clip" ? clips : group === "spec" ? spec : every;
        return pickOut.map(describe);
      },
      active: () => (active ? { ...describe(active), frame: shown, state: { ...state0 } } : null),
      pick,
      seek,
      /** U1.7: the frame "back to frame N" holds (or is counting to), null while the game runs. */
      held: () => heldAt.peek(),
      layers: () => active?.layers() ?? [],
      setLayer,
      outcome: setOutcome,
      seekCheck: () => {
        const s = active as (EffectSource & { seekCheck?: () => unknown }) | null;
        return s?.seekCheck ? s.seekCheck() : null;
      },
      /** Shader programs the main renderer has linked. */
      programs: () => host.device()?.gl.info.programs?.length ?? 0,
      /** Take the picture on screen now; returns its index for diff(). */
      async shot() {
        frames.push(await host.grab());
        return frames.length - 1;
      },
      diff: (a: number, b: number) => host.compare(frames[a], frames[b]),
      forget: () => {
        frames.length = 0;
        warmed = new WeakSet();
      },
      /** The 98 reference effects of 00GameDevs (V3; loaded on first call). The searchable list waits for the shell (L4). */
      catalog: async () => (await import("./library")).list(),
      /** Show one reference effect: opens the reference room on it, or switches the open one. */
      shelf,
      /** Studio v2 V4: the card grid's test handle, once the "Thư viện VFX" workspace has been shown (else null). */
      library: () => page?.api ?? null,
      /** What the active source adds to its frame (perf.ts cost()): draw calls, triangles, programs; `whole` for a live
       *  source, which has no root of its own. */
      cost,
      /** One reference effect put in the Studio's scene, warmed and played twice (tests/vfx-vendor-all.mjs). */
      sceneCheck: async (id: string) => (await import("./library")).sceneCheck(id, placeHost),
      /** For the tests, in the reference room: whether the effect's group is the app's own Object3D, and the hash of
       *  the room drawn without it. */
      vendor: () => {
        const r = shell.room as (LabHost & { own?(): { group: boolean }; blank?(on: boolean): void }) | null;
        if (r?.id !== "vendor" || !r.own || !r.blank) return null;
        r.blank(true);
        const empty = probe()?.hash ?? 0;
        r.blank(false);
        return { ...r.own(), empty };
      },
      /** The library's rooms (apps/studio/vfx/rooms.ts, loaded on first call). */
      rooms: async () => host.rooms,
      /** Open a room ("eclipse"), optionally with its saved state. */
      open: async (id: string, state?: unknown) => {
        await openRoom(id, state);
        return true;
      },
      close: () => shell.close(),
      /** The open room: id and its state. */
      room: () => (shell.room ? { id: shell.room.id, state: shell.room.state?.() ?? null } : null),
      /** Shader programs the room's renderer has linked. */
      roomPrograms: () => shell.gl()?.info.programs?.length ?? 0,
      /** The room closed last and what its renderer still held then (geometries, textures): 0 and 0 when it cleaned up. */
      left: () => shell.left(),
      /** The game's own playback rate (read only): 0 while a room is open, back to what it was once none is, even when
       *  the room failed to open (tests/vfx-prism.mjs part fail). */
      gameRate: () => host.rate(),
      /** The comparison with the sealed labs (tests/vfx-rooms-frozen.mjs): rooms opened while it is on are drawn on
       *  their lab's own backdrop instead of the shared stage, so only their content differs. */
      frozen: (on: boolean) => shell.frozen(on),
      /** In that comparison, Tam Ấn's lab background ("#080c20", "#868699", "#ecdcca"). */
      labBackground: (color: string) => shell.labBackground(color),
      /** The shared stage's mode in the rooms: "dark" (Tối) or "light" (Sáng). */
      stageMode: () => shell.mode(),
      /** How the open room's scenes are dressed: per scene { kind: "look" (the shared stage through stagekit's look),
       *  "plain" (its colour as a background) or "lab" (the comparison's lab backdrop), mode, floor, root }; null with
       *  no room open (tests/studio-stagekit.mjs part 7). */
      roomStage: () => shell.stages(),
      /** The open room's paint pad (paintpad.ts): size, a hash of its pixels, undo steps kept, tool, or null. */
      pad: () => shell.pad(),
      /** The room canvas's pixels now: a hash, mean and near-white share of display values, and the GL error. */
      probe,
      /** The picture on screen against an image (a note's shot), both at 320x180. */
      /** The room's picture now against an image (a note's JPEG shot): both through the same JPEG encoding (0.85, the
       *  note's), then compared at 320x180, so only a different picture counts, not the compression. */
      async against(url: string) {
        const canvas = shell.canvas();
        if (!canvas) return null;
        const load = async (src: string) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          return img;
        };
        const small = (img: CanvasImageSource) => {
          const c = document.createElement("canvas");
          c.width = 320;
          c.height = 180;
          const g = c.getContext("2d", { willReadFrequently: true })!;
          g.drawImage(img, 0, 0, 320, 180);
          return { width: 320, height: 180, data: g.getImageData(0, 0, 320, 180).data };
        };
        const theirs = await load(url);
        const now = document.createElement("canvas");
        now.width = theirs.naturalWidth;
        now.height = theirs.naturalHeight;
        now.getContext("2d")!.drawImage(canvas, 0, 0, now.width, now.height);
        const ours = await load(now.toDataURL("image/jpeg", 0.85));
        return host.compare(small(ours), small(theirs));
      },
    },
  };
  return player;
}
