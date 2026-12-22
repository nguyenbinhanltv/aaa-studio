// Studio timeline (step 4): the clip list of the fighter on the stage, a
// scrub bar with frame steps, speed, loop and "in place", and ticks where the
// clip swings, hits or cuts.
import { commands, fire } from "./ui/commands";
import { icon, setIcon } from "./ui/icons";
import { h } from "./ui/dom";
import { button, TOOL } from "./ui/button";
import { select } from "./ui/select";
import { slider } from "./ui/slider";
import { history } from "./ui/history";
import { fold } from "./ui/command";
/** A clip without its own rate (`Clip.fps`) runs at this one. */
const FPS = 30;
const SPEEDS: readonly (readonly [number, string])[] = [
  [1, "1x"],
  [0.5, "0,5x"],
  [0.25, "0,25x"],
];
const PLAY =
  "st-tl-play inline-flex size-8 flex-none cursor-pointer items-center justify-center rounded-pill border-0 bg-inset p-0 text-fg hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus";
/** The clip's own frame rate: frame numbers, the step of the arrows and the scrub bar follow it (Studio v2 L5). */
export const fpsOf = (c: Clip | null | undefined) => c?.fps ?? FPS;

import type { Clip } from "../../packages/project-api/scene";
export type { Clip } from "../../packages/project-api/scene";
export interface TimelineHost {
  /** The clips on the list, in its order. */
  clips(): Clip[];
  /** Start a clip from its first frame. */
  play(name: string): void;
  /** A clip the list leaves out (an old note's). */
  hidden(name: string): Clip | undefined;
  /** What is playing: name, seconds in, length (none for loops and gait). */
  now(): { name: string; t?: number; dur?: number };
  /** Move the playing clip to `t` seconds. */
  seek(t: number): void;
  rate(r?: number): number;
  /** Hold the fighter on the spot (no root motion). */
  inPlace(on: boolean): void;
  /** What Space plays in a workspace with something else to play (UX12: the picked sound), or null for the clip. */
  other?(): (() => void) | null;
}

export function timeline(host: TimelineHost, list: HTMLElement, bar: HTMLElement) {
  let clip: Clip | null = null,
    speed = 1,
    stopped = false,
    loop = true,
    still = true,
    filter = "";

  // ---- Clip list ------------------------------------------------------------
  const search = h("input", { class: "st-search" });
  search.placeholder = "Tìm clip…";
  search.oninput = () => {
    // Studio U0.2: "bieu cam" finds "Biểu cảm", as in the tree and the palette.
    filter = fold(search.value.trim());
    drawList();
  };
  search.onkeydown = (e) => e.stopPropagation();
  const rows = h("div", { class: "st-clips" });
  list.prepend(search, rows);
  /** The clips the search keeps, each group's clips together (Studio U0.2: a group whose clips are not next to each
   *  other no longer gets a second header). Groups keep the order of their first clip; clips keep theirs. */
  const shown = () => {
    const by = new Map<string, Clip[]>();
    for (const c of host.clips()) {
      if (filter && !fold(c.name + " " + (c.label ?? "") + " " + (c.group ?? "")).includes(filter)) continue;
      const g = by.get(c.group ?? "");
      if (g) g.push(c);
      else by.set(c.group ?? "", [c]);
    }
    return [...by.values()].flat();
  };
  function drawList() {
    rows.replaceChildren();
    let group = "";
    for (const c of shown()) {
      if (c.group && c.group !== group) rows.append(h("h4", { data: { hook: "clip-group" }, class: "st-clipgroup" }, (group = c.group)));
      const b = button(
        { variant: "bare", cmd: "clip.play", args: c.name, attrs: { class: "st-clip", title: `${Math.round(c.dur * fpsOf(c))} frame ở ${fpsOf(c)} FPS`, data: { clip: c.name } } },
        // Studio v3 F2: a clip code ("Victory Sheathe") is a name, not words to translate or read as Vietnamese.
        c.label ? h("span", null, c.label) : h("span", { translate: "no", lang: "en" }, c.name.replace(/_/g, " ")),
        h("em", { class: "flex-none whitespace-nowrap tabular-nums" }, c.dur.toFixed(2) + " s"),
      );
      b.classList.toggle("on", clip?.name === c.name);
      // The clip on the bar (Studio v2 L6): a selection, so aria-current, not a toggle.
      if (clip?.name === c.name) b.setAttribute("aria-current", "true");
      rows.append(b);
    }
  }

  // ---- Bar ------------------------------------------------------------------
  const play = button({ variant: "bare", cmd: "play.toggle", attrs: { class: PLAY, data: { act: "play" }, title: "Dừng hoặc chạy tiếp (Space)" } }),
    back = button({ variant: "bare", cmd: "time.back", attrs: { class: TOOL, data: { act: "back" }, title: "Lùi 1 frame (←)" } }),
    fwd = button({ variant: "bare", cmd: "time.forward", attrs: { class: TOOL, data: { act: "fwd" }, title: "Tới 1 frame (→)" } }),
    // Rule R2: per frame only the scrub's value (a property, no attribute) and this one text node are written, and
    // only when the frame shown changes (drawTime below); everything else waits for a change of state (sync).
    scrub = slider({
      label: "Thời điểm trong clip",
      look: "native",
      min: 0,
      max: 1,
      step: 1 / FPS,
      attrs: { data: { hook: "scrub" }, class: "st-scrub m-0 w-full" },
      onInput: (v) => {
        if (!stopped) stop(true);
        seek(v);
      },
    }),
    timeText = document.createTextNode("—"),
    // Studio U3.2: the readout is a button (time.goto) that becomes a typed frame field in its place: no width of its
    // own. Its text is two lines, seconds over the frame, so the scrub keeps the row.
    label = button({ variant: "bare", cmd: "time.goto", attrs: { class: "st-tl-time w-24 flex-none cursor-pointer rounded-md border-0 bg-transparent px-1 py-0 text-center font-sans text-xs leading-[14px] whitespace-pre text-dim tabular-nums hover:bg-hover hover:text-fg", data: { act: "frame" } } }, timeText),
    frameBox = h("input", { class: "ui-input st-tl-frame h-7 w-24 flex-none px-1.5 text-xs tabular-nums", type: "text", inputmode: "numeric", autocomplete: "off", "aria-label": "Tới frame", hidden: true, data: { act: "frame-field" } }),
    // UX5: one select. Its options carry [data-speed].
    speeds = select({
      size: "sm",
      label: "Tốc độ",
      look: "min-w-0 rounded-pill pr-7 pl-2.5 tabular-nums",
      yields: true,
      options: SPEEDS.map(([r, text]) => ({ value: String(r), label: text })),
      onChange: (r) => void fire("play.speed", Number(r)),
    }),
    // On a narrow row only the icon shows.
    barToggle = (cmd: string, act: string, pic: "repeat" | "inPlace", word: string, what: string) =>
      button({ variant: "bare", cmd, label: word, attrs: { class: TOOL, data: { act }, title: what } }, icon(pic), h("span", { class: "@max-[719px]/transport:hidden" }, word)),
    loopB = barToggle("play.loop", "loop", "repeat", "Lặp", "Lặp lại clip"),
    stillB = barToggle("play.still", "still", "inPlace", "Tại chỗ", "Giữ nhân vật đứng yên một chỗ");
  setIcon(back, "stepBack", "Lùi 1 frame");
  setIcon(fwd, "stepForward", "Tới 1 frame");
  speeds.select.dataset.act = "speed";
  speeds.select.title = "Tốc độ phát";
  for (const o of speeds.select.options) o.dataset.speed = o.value;
  function setSpeed(r: number) {
    speed = r;
    if (!stopped) host.rate(speed);
    sync();
  }
  const track = h("div", { class: "st-track relative flex min-w-12 flex-1 items-center" }, scrub.root);
  // Studio U3.2: the steps round the play button, the scrub takes what is left of the row, then the frame, then speed,
  // Lặp and Tại chỗ.
  const rate = h("div", { data: { hook: "rate" }, class: "st-tl-rate flex flex-none items-center gap-1", role: "group", "aria-label": "Tốc độ, Lặp và Tại chỗ" }, speeds.root, loopB, stillB);
  bar.append(back, play, fwd, track, label, frameBox, rate);
  /** The typed frame field (U3.2): in the readout's place, the frame shown, selected. */
  function openFrame() {
    if (!clip) return false;
    frameBox.value = String(Math.max(0, shownFrame));
    label.hidden = true;
    frameBox.hidden = false;
    frameBox.focus();
    frameBox.select();
    return true;
  }
  function closeFrame() {
    if (frameBox.hidden) return;
    frameBox.hidden = true;
    label.hidden = false;
  }
  /** Hold the clip on frame `f` of its own rate. */
  function goFrame(f: number) {
    if (!clip || !Number.isFinite(f)) return false;
    stop(true);
    seek(Math.round(f) / fpsOf(clip));
    return true;
  }
  // Enter goes there; leaving the field (Tab, a click away, Esc through ui.escape) puts the readout back.
  frameBox.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const f = parseInt(frameBox.value.trim(), 10);
    frameBox.blur();
    if (Number.isFinite(f)) void fire("time.goto", f);
  });
  frameBox.addEventListener("blur", closeFrame);

  let panel: HTMLElement | undefined;
  let revision = -1;
  function updateTools() {
    const next = clip?.tools?.panel;
    if (panel !== next) {
      panel?.remove();
      panel = next;
      if (panel) rows.before(panel);
    }
    revision = clip?.tools?.revision ?? -1;
  }
  function pick(c: Clip) {
    clip = c;
    stopped = false;
    host.play(c.name);
    updateTools();
    host.rate(speed);
    drawList();
    ticks();
    sync();
  }
  /** The clip before or after this one on the list, round its ends. */
  function next(by: number) {
    const all = shown();
    if (!all.length) return;
    const at = all.findIndex((c) => c.name === clip?.name);
    pick(all[at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length]);
    rows.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  }
  /** Play or pause; a clip that has run out starts again. */
  function toggle() {
    if (clip && !stopped && host.now().name !== clip.name) pick(clip);
    else stop(!stopped);
  }
  function stop(on: boolean) {
    stopped = on;
    host.rate(on ? 0 : speed);
    sync();
  }
  function step(frames: number) {
    if (!clip) return;
    if (!stopped) stop(true);
    const n = host.now(),
      t = n.name === clip.name && n.t !== undefined ? n.t : 0;
    seek(t + frames / fpsOf(clip));
  }
  function seek(t: number) {
    if (!clip) return;
    t = Math.min(Math.max(0, t), clip.dur - 1e-3);
    if (host.now().name !== clip.name) host.play(clip.name);
    host.seek(t);
    sync();
  }
  host.inPlace(still);
  queueMicrotask(() => sync());

  // Studio v2 L1: the timeline's keys are commands (apps/studio/ui/keymap.ts), with the stage focused.
  const time = { group: "Dòng thời gian", scope: "viewport" as const, enabled: () => !!clip };
  commands.add(
    { id: "play.toggle", title: "Dừng hoặc chạy tiếp", group: time.group, scope: time.scope, enabled: () => !!clip || !!host.other?.(), keys: ["Space"], run: () => (host.other?.() ?? toggle)() },
    { ...time, id: "time.back", title: "Lùi 1 frame", keys: ["ArrowLeft"], repeat: true, run: () => step(-1) },
    { ...time, id: "time.forward", title: "Tới 1 frame", keys: ["ArrowRight"], repeat: true, run: () => step(1) },
    { ...time, id: "time.back10", title: "Lùi 10 frame", keys: ["[", ","], repeat: true, run: () => step(-10) },
    { ...time, id: "time.forward10", title: "Tới 10 frame", keys: ["]", "."], repeat: true, run: () => step(10) },
    { ...time, id: "time.start", title: "Frame đầu", keys: ["Home"], run: () => (stop(true), seek(0)) },
    { ...time, id: "time.end", title: "Frame cuối", keys: ["End"], run: () => (stop(true), seek(clip!.dur)) },
    // Studio U3.2: with a frame number, hold the clip there; without one (the readout, the palette), the typed field.
    { ...time, id: "time.goto", title: "Tới frame…", run: (f) => (f === undefined ? openFrame() : goFrame(Number(f))) },
    { id: "clip.prev", title: "Clip trước", group: time.group, scope: time.scope, keys: ["PageUp"], run: () => next(-1) },
    { id: "clip.next", title: "Clip sau", group: time.group, scope: time.scope, keys: ["PageDown"], run: () => next(1) },
    {
      id: "clip.play",
      title: "Phát clip từ frame đầu",
      group: time.group,
      run(name) {
        const c = host.clips().find((x) => x.name === name) ?? host.hidden(String(name));
        if (c) pick(c);
        return !!c;
      },
    },
    // Studio v2 L6: speed, loop and "Tại chỗ" go through the history as the command that takes them back.
    {
      id: "play.speed",
      title: "Tốc độ 1x, 0,5x, 0,25x",
      group: time.group,
      run(r) {
        const to = Number(r),
          was = speed;
        if (!SPEEDS.some(([s]) => s === to)) return false;
        setSpeed(to);
        if (to !== was) history.push({ label: `Tốc độ ${to}x`, by: "workspace", undo: () => setSpeed(was), redo: () => setSpeed(to) });
        return true;
      },
    },
    {
      id: "play.loop",
      title: "Lặp lại clip",
      group: time.group,
      run() {
        // U4.4: a bar setting is the workspace's; undone to the value before, not pressed again.
        const set = (on: boolean) => {
          loop = on;
          sync();
        };
        const was = loop;
        set(!was);
        history.push({ label: "Lặp", by: "workspace", undo: () => set(was), redo: () => set(!was) });
      },
    },
    {
      id: "play.still",
      title: "Giữ nhân vật đứng yên một chỗ",
      group: time.group,
      run() {
        const set = (on: boolean) => {
          still = on;
          host.inPlace(on);
          sync();
        };
        const was = still;
        set(!was);
        history.push({ label: "Tại chỗ", by: "workspace", undo: () => set(was), redo: () => set(!was) });
      },
    },
  );

  /** Attribute writes only when the value changes: an unchanged setAttribute is still a DOM mutation. */
  const attr = (n: Element, a: string, v: string | null) => {
    if (n.getAttribute(a) === v) return;
    if (v === null) n.removeAttribute(a);
    else n.setAttribute(a, v);
  };
  /** After a change of state: the ends of the bar, its buttons, then the time. */
  function sync() {
    const dur = clip?.dur ?? 0;
    scrub.range(0, dur || 1, 1 / fpsOf(clip));
    if (scrub.root.disabled !== !clip) scrub.root.disabled = !clip;
    attr(label, "title", clip ? "Gõ số frame để tới (Enter)" : "Chọn một clip ở ngăn Hoạt ảnh");
    if (!clip) closeFrame();
    setIcon(play, stopped ? "play" : "pause", stopped ? "Chạy" : "Dừng");
    if (speeds.select.value !== String(speed)) speeds.select.value = String(speed);
    loopB.classList.toggle("on", loop);
    attr(loopB, "aria-pressed", String(loop));
    stillB.classList.toggle("on", still);
    attr(stillB, "aria-pressed", String(still));
    const name = clip?.name ?? "";
    if (document.documentElement.dataset.studioClip !== name) document.documentElement.dataset.studioClip = name;
    drawTime(true);
  }
  // The frame the bar and the time show; -1 with no clip.
  let shownFrame = -2;
  // Studio v2 A3: the frame box is written at most once per animation frame. A drag of the scrub bar sends several input
  // events between two frames; the first writes, the rest wait for the next frame, which writes where the last one left.
  let wroteAt = -1,
    waiting = false;
  /** Each frame (and after sync): the scrub's value and the time, only when the rounded frame changed. */
  function drawTime(force = false) {
    const n = host.now(),
      t = clip && n.name === clip.name && n.t !== undefined ? n.t : 0,
      f = clip ? Math.round(t * fpsOf(clip)) : -1;
    if (f === shownFrame && !force) return;
    const stamp = Number(document.timeline.currentTime ?? -1);
    if (f !== shownFrame && stamp === wroteAt) {
      if (!waiting) {
        waiting = true;
        requestAnimationFrame(() => {
          waiting = false;
          drawTime(true);
        });
      }
      return;
    }
    if (f !== shownFrame) wroteAt = stamp;
    shownFrame = f;
    scrub.root.value = String(t);
    // Two lines (U3.2): the seconds over the frame; read as one ("1.51 s frame 91/736") by the tests and a screen reader.
    const s = clip ? `${t.toFixed(2)} s\nframe ${f}/${Math.round(clip.dur * fpsOf(clip))}` : "Chưa chọn clip";
    if (timeText.data !== s) timeText.data = s;
  }
  /** A mark on the track at `at` seconds, `kind` its data-tick; a click goes there. */
  function mark(kind: "swing" | "cut" | "stop" | "cancel" | "hit" | "phase" | "note", at: number, title: string) {
    const m = h("i", { class: kind === "note" ? "st-tl-mark" : `st-tl-tick st-tl-${kind}`, data: { tick: kind } });
    m.style.setProperty("--at", String(at / clip!.dur));
    m.title = `${title} · ${at.toFixed(2)} s · frame ${Math.round(at * fpsOf(clip))}`;
    m.onclick = () => {
      stop(true);
      seek(at);
    };
    track.append(m);
    return m;
  }
  function ticks() {
    track.querySelectorAll(".st-tl-tick").forEach((m) => m.remove());
    if (!clip) return;
    for (const [from, to] of clip.swings ?? [])
      mark("swing", from, "Vung vũ khí").style.setProperty("--long", String((to - from) / clip.dur));
    for (const t of clip.cuts ?? []) mark("cut", t, "Đổi góc máy");
    for (const [at, long] of clip.stops ?? []) mark("stop", at, `Hit-stop ${Math.round(long * 1000)} ms`).style.setProperty("--long", String(long / clip.dur));
    if (clip.cancel !== undefined && clip.cancel < clip.dur - 1e-3) mark("cancel", clip.cancel, "Hủy đòn được từ đây");
    for (const t of clip.hits ?? []) mark("hit", t, "Trúng đòn");
    // Numbered on the bar (the beats of a move sit close together), named in the tooltip.
    (clip.phases ?? []).forEach(([at, name], i) => (mark("phase", at, `${i + 1}. ${name}`).dataset.phase = String(i + 1)));
  }

  return {
    /** The fighter changed: new clip list, nothing selected. */
    reset() {
      clip = null;
      updateTools();
      stopped = false;
      host.rate(speed);
      drawList();
      ticks();
      sync();
    },
    /** Each frame: keep the clip looping and the bar in step. */
    frame() {
      if (!clip) return;
      const n = host.now();
      if (clip.tools && revision !== clip.tools.revision) {
        updateTools();
        ticks();
        drawList();
      }
      // The game ends a clip by going back to its idle: start it again.
      if (n.name !== clip.name && loop && !stopped) host.play(clip.name);
      sync();
    },
    pick: (name: string) => {
      const c = host.clips().find((x) => x.name === name) ?? host.hidden(name);
      if (c) pick(c);
      return !!c;
    },
    /** The clips on the list now, in its order (Studio v2 A3: the inspector's clip refs). */
    list: () => host.clips(),
    /** The list's clips changed under the same item (Studio v2 A3: their frame rates came in): the list again, and the
     *  clip on the bar taken anew by its name, where it stands, playing or not. */
    refresh() {
      const c = clip && (host.clips().find((x) => x.name === clip!.name) ?? host.hidden(clip.name));
      if (c) clip = c;
      drawList();
      ticks();
      sync();
    },
    seek: (t: number) => (stop(true), seek(t)),
    stop,
    step,
    toggle,
    setSpeed,
    /** Studio v2 G5: the Phòng tập turns loop and "Tại chỗ" off and back on. */
    setLoop(on: boolean) {
      loop = on;
      sync();
    },
    setStill(on: boolean) {
      still = on;
      host.inPlace(on);
      sync();
    },
    get loop() {
      return loop;
    },
    get clip() {
      return clip?.name ?? null;
    },
    /** The clip on the bar, with its ticks (Studio v2 L5: the dock's lanes read it). */
    get current() {
      return clip;
    },
    /** Its frame rate (30 with no clip). */
    get fps() {
      return fpsOf(clip);
    },
    get stopped() {
      return stopped;
    },
    /** "Tại chỗ": the fighter is held where the clip started. */
    get still() {
      return still;
    },
    get speed() {
      return speed;
    },
    markers(times: number[]) {
      // Notes on this clip, as ticks above the bar.
      track.querySelectorAll(".st-tl-mark").forEach((m) => m.remove());
      if (!clip) return;
      for (const t of times) mark("note", t, "Ghi chú");
    },
  };
}
