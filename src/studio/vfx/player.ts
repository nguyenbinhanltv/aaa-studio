// The Studio's effect player (STUDIO_PLAN_V2.md loop V1): one frame clock for every effect source (source.ts). It is
// ticked from studio.ts each(), right after replay.step(), so in fixed-step mode it moves exactly 1/60 s a frame. Pure and
// resim sources not tied to a fighter's clip show on the timeline as a clip of their own; game moves are live and can only
// be played again; clips with effects are scrubbed through the timeline as before. Until the docked shell (L4) the
// sources and their controls live at the top of the VFX drawer and in window.__studio.vfx.
import * as T from "three";
import "./vfx.css";
import type { Fx } from "../fxlist";
import type { Clip } from "../timeline";
import type { Frame } from "../replay";
import type { EffectSource, Outcome, Scrub, SeekState } from "./source";
import { gameSources } from "./adapters/game";
import { clipSources } from "./adapters/clip";
import { sample } from "./adapters/frame";

/** The slice of the timeline the player drives (src/studio/timeline.ts). */
interface Timeline {
  pick(name: string): boolean;
  seek(t: number): void;
  reset(): void;
  readonly clip: string | null;
  readonly stopped: boolean;
}
export interface VfxHost {
  scene: T.Scene;
  /** The item on the stage. */
  item(): string;
  /** Its VFX drawer entries. */
  fx(): Fx[];
  /** The fighter's clips whose effects run on the clip's time. */
  clips(): Clip[];
  run(f: Fx): void;
  /** Play `f` again in fixed steps and hold after `frames` (src/studio/replay.ts holdAt). */
  hold(f: Fx, frames: number): Promise<void>;
  /** Fixed steps left before the hold, while one runs. */
  holding(): number | null;
  release(): void;
  playClip(name: string): void;
  seekClip(t: number): void;
  /** Where the subject stands: a scene source is put there. */
  at(): T.Vector3;
  timeline(): Timeline | null;
  /** The main renderer and the camera of its last frame (src/studio/perf.ts). */
  device(): { gl: T.WebGLRenderer; camera: T.Camera } | null;
  grab(): Promise<Frame>;
  compare(a: Frame, b: Frame): { mean: number; changed: number };
  toast(text: string): void;
}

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

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

export function studioVfx(host: VfxHost) {
  let active: EffectSource | null = null,
    time = 0,
    shown = -1,
    item = "",
    game: EffectSource[] = [],
    clips: EffectSource[] = [];
  const state: SeekState = { outcome: "hit", cancelAt: 0 };
  const spec: EffectSource[] = [];
  /** Sources that come and go with a room (V2) or a reference effect (V3). */
  const extra = new Set<EffectSource>();
  let warmed = new WeakSet<EffectSource>();
  // The game is held on a frame by "back to frame N" (live sources): only the player lets it go again.
  let held = false;
  const release = () => {
    if (held) host.release();
    held = false;
  };

  // ---- Drawer ------------------------------------------------------------------
  const root = el("div", "vx-panel"),
    head = el("div", "vx-source"),
    name = el("strong", "vx-name"),
    origin = el("em", "vx-origin"),
    note = el("span", "vx-scrubnote"),
    live = el("div", "vx-live"),
    goto = el("input", "vx-goto"),
    gotoB = el("button", "", "Về khung"),
    resume = el("button", "", "▶ Tiếp"),
    progress = el("output", "vx-progress"),
    outcomes = el("div", "chips vx-outcomes"),
    layers = el("div", "vx-layers"),
    list = el("div", "chips vx-sources");
  goto.type = "number";
  goto.min = "0";
  goto.value = "30";
  goto.title = "Số khung (60 khung một giây)";
  goto.onkeydown = (e) => e.stopPropagation();
  gotoB.dataset.cmd = "vfx.goto";
  gotoB.title = "Phát lại từ đầu rồi chạy đúng N bước cố định 1/60 giây, rồi giữ";
  gotoB.onclick = () => void seek(Number(goto.value) || 0);
  resume.dataset.cmd = "vfx.resume";
  resume.title = "Thôi giữ khung, chạy tiếp";
  resume.onclick = release;
  live.append(goto, gotoB, resume, progress);
  head.append(name, origin, note, live, outcomes, layers);
  root.append(head, list);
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
    head.hidden = !active;
    markScrub();
    if (!active) return;
    head.dataset.src = active.id;
    head.dataset.scrub = active.scrub;
    name.textContent = active.name;
    origin.textContent = ORIGIN[active.origin];
    note.textContent = SCRUB_NOTE[active.scrub];
    live.hidden = active.scrub !== "live";
    outcomes.replaceChildren();
    if (active.outcomes.length > 1)
      for (const o of active.outcomes) {
        const b = el("button", "", OUTCOMES[o]);
        b.dataset.cmd = "vfx.outcome";
        b.dataset.outcome = o;
        b.classList.toggle("on", state.outcome === o);
        b.setAttribute("aria-pressed", String(state.outcome === o));
        b.onclick = () => setOutcome(o);
        outcomes.append(b);
      }
    layers.replaceChildren();
    for (const l of active.layers()) {
      const row = el("label", "vx-layer"),
        box = el("input");
      row.dataset.layer = l.id;
      box.type = "checkbox";
      box.checked = l.on;
      box.dataset.cmd = "vfx.layer";
      box.onchange = () => setLayer(l.id, box.checked);
      row.append(box, " " + l.name);
      layers.append(row);
    }
  }
  function drawList() {
    list.replaceChildren();
    for (const s of [...spec, ...extra]) {
      const b = el("button", "vx-src", s.name);
      b.dataset.src = s.id;
      b.dataset.cmd = "vfx.pick";
      b.title = `${ORIGIN[s.origin]} · ${SCRUB_NOTE[s.scrub]}`;
      b.classList.toggle("on", active === s);
      b.onclick = () => void pick(s.id);
      list.append(b);
    }
  }

  // ---- Sources -----------------------------------------------------------------
  function refresh() {
    const now = host.item();
    if (now === item) return;
    item = now;
    // A source drawn on the stage belongs to the item it was opened on.
    if (active && active.stage === "scene" && own(active)) leave();
    game = gameSources(item, host.fx(), {
      run: host.run,
      hold: host.hold,
    });
    clips = clipSources(item, host.clips(), { playClip: host.playClip, seek: host.seekClip });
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
    const d = host.device();
    if (d && !warmed.has(s)) {
      await s.warm(d.gl, d.camera, host.scene);
      warmed.add(s);
    }
    active = s;
    time = 0;
    shown = -1;
    state.cancelAt = Math.min(state.cancelAt || Math.floor(s.frames / 3), s.frames - 1);
    draw(0);
    host.timeline()?.pick(s.id);
    drawHead();
    drawList();
  }
  async function pick(id: string) {
    const s = all().find((x) => x.id === id);
    if (!s) return false;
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
    active.seek(frame, state);
  }
  function setOutcome(o: Outcome, cancelAt?: number) {
    state.outcome = o;
    if (cancelAt !== undefined) state.cancelAt = cancelAt;
    const f = shown;
    shown = -1;
    draw(Math.max(0, f));
    drawHead();
  }
  function setLayer(id: string, on: boolean) {
    active?.setLayer(id, on);
    const f = shown;
    shown = -1;
    draw(Math.max(0, f));
  }
  /** Go to a frame: through the timeline for clips and own-clip sources, by a fixed-step replay for live ones. */
  async function seek(frame: number) {
    if (!active) return;
    frame = Math.max(0, Math.min(active.frames - 1, Math.round(frame)));
    if (active.scrub === "live") {
      release();
      held = true;
      active.seek(frame, state);
      // Count the fixed steps down while the replay runs.
      await new Promise<void>((done) => {
        const look = () => {
          const left = host.holding();
          progress.textContent = left ? `${frame - left}/${frame}` : `${frame}/${frame}`;
          if (left) requestAnimationFrame(look);
          else done();
        };
        requestAnimationFrame(look);
      });
      return;
    }
    host.timeline()?.seek(frame / active.fps);
  }

  // ---- Frames kept for the tests' picture checks ----------------------------------
  const frames: Frame[] = [];

  all();
  drawList();
  const player = {
    root,
    /** Each frame, after replay.step(): move an own-clip source by the frame's time. */
    tick(raw: number) {
      refresh();
      if (!own(active) || !active) return;
      if (raw > 0) time = (time + raw) % (active.frames / active.fps);
      draw(Math.min(active.frames - 1, Math.floor(time * active.fps + 1e-6)));
    },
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
      release();
      if (active && own(active) && active.id === name) {
        time = 0;
        shown = -1;
        draw(0);
        return true;
      }
      if (/^(spec|lib|vendor):/.test(name)) return true;
      // A fighter clip: its effects are the source now, or none.
      leave();
      active = clips.find((c) => c.id === `clip:${item}:${name}`) ?? null;
      drawHead();
      drawList();
      return false;
    },
    /** The timeline moved to `t` seconds: true when the own-clip source took it. */
    seekTime(t: number) {
      if (!own(active) || !active) return false;
      time = t;
      draw(Math.max(0, Math.min(active.frames - 1, Math.round(t * active.fps))));
      return true;
    },
    /** A VFX drawer entry was played (studio.ts runFx). */
    ran(f: Fx) {
      if (!host.holding()) release();
      refresh();
      leave();
      active = game.find((g) => g.id === `game:${item}:${f.id}`) ?? null;
      drawHead();
      drawList();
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
    api: {
      /** Effect sources of the item: "fx" (default, the game's moves), "clip", "spec", or "all". */
      sources(group: "fx" | "clip" | "spec" | "all" = "fx") {
        const every = all();
        const pickOut =
          group === "fx" ? game : group === "clip" ? clips : group === "spec" ? spec : every;
        return pickOut.map(describe);
      },
      active: () => (active ? { ...describe(active), frame: shown, state: { ...state } } : null),
      pick,
      seek,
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
    },
  };
  return player;
}
