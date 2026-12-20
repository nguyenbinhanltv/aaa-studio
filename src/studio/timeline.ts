// Studio timeline (step 4): the clip list of the fighter on the stage, a
// scrub bar with frame steps, speed, loop and "in place", and ticks where the
// clip swings, hits or cuts.
import { commands } from "./ui/commands";
import { icon, setIcon } from "./ui/icons";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { slider } from "./ui/slider";
import { pressed } from "./ui/field";
import { history } from "./ui/history";
/** A clip without its own rate (`Clip.fps`) runs at this one. */
const FPS = 30;
/** The clip's own frame rate: frame numbers, the step of the arrows and the scrub bar follow it (Studio v2 L5). */
export const fpsOf = (c: Clip | null | undefined) => c?.fps ?? FPS;

export interface Clip {
  name: string;
  dur: number;
  /** What the list calls it, when not by its name. */
  label?: string;
  /** Heading it stands under in the list. */
  group?: string;
  /** Seconds into it: blows landing, the blade moving, camera cuts. */
  hits?: number[];
  swings?: [from: number, to: number][];
  cuts?: number[];
  /** Seconds into it from which the next move may start (src/studio/ticks.ts). */
  cancel?: number;
  /** Each hit's hit-stop: when it lands and how long the fight freezes, in seconds. */
  stops?: [at: number, long: number][];
  /** The effect cues of the clip's events (seconds, kind), as the game fires them. */
  cues?: [at: number, kind: string][];
  /** Named beats of a long move (src/studio/ticks.ts), drawn as labelled ticks. */
  phases?: [at: number, label: string][];
  /** The clip's own frame rate, 30 when left out (Studio v2 V1 adds the field; L5 fills it: Rin04's are 60, src/studio/ticks.ts). */
  fps?: number;
  /** Where the clip says a foot is planted (Qingxiao's QClipMeta.footLocks, src/stringblade.ts): foot (0 left, 1 right),
   *  from and to in seconds. Studio v2 A3 draws them on the "Khóa khai báo" lane beside the measured ones. */
  footLocks?: [foot: 0 | 1, from: number, to: number][];
  /** Optional per-take controls. Interactive takes can change length and markers while running. */
  tools?: { panel: HTMLElement; revision: number };
}
export interface TimelineHost {
  /** The clips on the list, in its order. */
  clips(): Clip[];
  /** Start a clip from its first frame. */
  play(name: string): void;
  /** A clip the list leaves out (an old note's). */
  hidden(name: string): Clip | undefined;
  /** A cutscene: plays once unless told to loop, and stops on its last frame. */
  scene(): boolean;
  /** It has reached that frame. */
  over(): boolean;
  /** What is playing: name, seconds in, length (none for loops and gait). */
  now(): { name: string; t?: number; dur?: number };
  /** Move the playing clip to `t` seconds. */
  seek(t: number): void;
  rate(r?: number): number;
  /** Hold the fighter on the spot (no root motion). */
  inPlace(on: boolean): void;
}

export function timeline(host: TimelineHost, list: HTMLElement, bar: HTMLElement) {
  let clip: Clip | null = null,
    speed = 1,
    stopped = false,
    loop = true,
    loopScene = false,
    still = true,
    filter = "";

  // ---- Clip list ------------------------------------------------------------
  const search = h("input", { class: "st-search" });
  search.placeholder = "Tìm clip…";
  search.oninput = () => {
    filter = search.value.toLowerCase();
    drawList();
  };
  search.onkeydown = (e) => e.stopPropagation();
  const rows = h("div", { class: "st-clips" });
  list.prepend(search, rows);
  const shown = () => host.clips().filter((c) => !filter || (c.name + " " + (c.label ?? "") + " " + (c.group ?? "")).toLowerCase().includes(filter));
  function drawList() {
    rows.replaceChildren();
    let group = "";
    for (const c of shown()) {
      if (c.group && c.group !== group) rows.append(h("h4", { class: "st-clipgroup" }, (group = c.group)));
      const b = button(
        { variant: "bare", cmd: "clip.play", args: c.name, attrs: { class: "st-clip", data: { clip: c.name } } },
        h("span", null, c.label ?? c.name.replace(/_/g, " ")),
        h("em", null, c.dur.toFixed(2) + " s · " + Math.round(c.dur * fpsOf(c)) + "f"),
      );
      b.classList.toggle("on", clip?.name === c.name);
      // The clip on the bar (Studio v2 L6): a selection, so aria-current, not a toggle.
      if (clip?.name === c.name) b.setAttribute("aria-current", "true");
      rows.append(b);
    }
  }

  // ---- Bar ------------------------------------------------------------------
  const play = button({ variant: "bare", cmd: "play.toggle", attrs: { class: "st-tl-play", data: { act: "play" }, title: "Dừng hoặc chạy tiếp (Space)" } }),
    back = button({ variant: "bare", cmd: "time.back", attrs: { data: { act: "back" }, title: "Lùi 1 frame (←)" } }),
    fwd = button({ variant: "bare", cmd: "time.forward", attrs: { data: { act: "fwd" }, title: "Tới 1 frame (→)" } }),
    // Rule R2: per frame only the scrub's value (a property, no attribute) and this one text node are written, and
    // only when the frame shown changes (drawTime below); everything else waits for a change of state (sync).
    scrub = slider({
      label: "Thời điểm trong clip",
      look: "native",
      min: 0,
      max: 1,
      step: 1 / FPS,
      attrs: { class: "st-scrub" },
      onInput: (v) => {
        if (!stopped) stop(true);
        seek(v);
      },
    }),
    timeText = document.createTextNode("—"),
    label = h("span", { class: "st-tl-time" }, timeText),
    speeds = h("div", { class: "st-tl-speed" }),
    // On a narrow window only the icon shows (studio.css).
    barToggle = (cmd: string, act: string, pic: "repeat" | "inPlace", word: string, what: string) =>
      button({ variant: "bare", cmd, label: what, attrs: { data: { act }, title: what } }, icon(pic), h("span", { class: "st-word" }, word)),
    loopB = barToggle("play.loop", "loop", "repeat", "Lặp", "Lặp lại clip"),
    stillB = barToggle("play.still", "still", "inPlace", "Tại chỗ", "Giữ nhân vật đứng yên một chỗ");
  setIcon(back, "stepBack", "Lùi 1 frame");
  setIcon(fwd, "stepForward", "Tới 1 frame");
  for (const [r, text] of [
    [1, "1x"],
    [0.5, "½"],
    [0.25, "¼"],
  ] as [number, string][])
    speeds.append(button({ variant: "bare", cmd: "play.speed", args: r, label: `Tốc độ ${text}`, attrs: { data: { speed: r }, title: `Tốc độ ${text}` } }, text));
  function setSpeed(r: number) {
    speed = r;
    if (!stopped) host.rate(speed);
    sync();
  }
  const track = h("div", { class: "st-track" }, scrub.root);
  bar.append(play, back, track, fwd, label, speeds, loopB, stillB);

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
    if (clip && (stopped ? host.over() : host.now().name !== clip.name)) pick(clip);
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

  // Studio v2 L1: the timeline's keys are commands (src/studio/ui/keymap.ts), with the stage focused.
  const time = { group: "Dòng thời gian", scope: "viewport" as const, enabled: () => !!clip };
  commands.add(
    { id: "play.toggle", title: "Dừng hoặc chạy tiếp", group: time.group, scope: time.scope, keys: ["Space"], run: toggle },
    { ...time, id: "time.back", title: "Lùi 1 frame", keys: ["ArrowLeft"], repeat: true, run: () => step(-1) },
    { ...time, id: "time.forward", title: "Tới 1 frame", keys: ["ArrowRight"], repeat: true, run: () => step(1) },
    { ...time, id: "time.back10", title: "Lùi 10 frame", keys: ["[", ","], repeat: true, run: () => step(-10) },
    { ...time, id: "time.forward10", title: "Tới 10 frame", keys: ["]", "."], repeat: true, run: () => step(10) },
    { ...time, id: "time.start", title: "Frame đầu", keys: ["Home"], run: () => (stop(true), seek(0)) },
    { ...time, id: "time.end", title: "Frame cuối", keys: ["End"], run: () => (stop(true), seek(clip!.dur)) },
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
      title: "Tốc độ 1x, ½, ¼",
      group: time.group,
      run(r) {
        const to = Number(r),
          was = speed;
        if (![1, 0.5, 0.25].includes(to)) return false;
        setSpeed(to);
        if (to !== was) history.push({ label: `Tốc độ ${to}x`, undo: () => setSpeed(was), redo: () => setSpeed(to) });
        return true;
      },
    },
    {
      id: "play.loop",
      title: "Lặp lại clip",
      group: time.group,
      run() {
        const flip = () => {
          if (host.scene()) loopScene = !loopScene;
          else loop = !loop;
          sync();
        };
        flip();
        history.push({ label: "Lặp", undo: flip, redo: flip });
      },
    },
    {
      id: "play.still",
      title: "Giữ nhân vật đứng yên một chỗ",
      group: time.group,
      enabled: () => !host.scene(),
      run() {
        const flip = () => {
          still = !still;
          host.inPlace(still);
          sync();
        };
        flip();
        history.push({ label: "Tại chỗ", undo: flip, redo: flip });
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
    attr(label, "title", clip ? null : "Chọn một clip ở ngăn Hoạt ảnh");
    setIcon(play, stopped ? "play" : "pause", stopped ? "Chạy" : "Dừng");
    for (const b of speeds.children) pressed(b as HTMLElement, Number((b as HTMLElement).dataset.speed) === speed);
    const round = host.scene() ? loopScene : loop;
    loopB.classList.toggle("on", round);
    attr(loopB, "aria-pressed", String(round));
    if (stillB.disabled !== host.scene()) stillB.disabled = host.scene();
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
    const s = clip ? `${t.toFixed(2)} s · frame ${f}/${Math.round(clip.dur * fpsOf(clip))}` : "Chưa chọn clip";
    if (timeText.data !== s) timeText.data = s;
  }
  /** A mark on the track at `at` seconds; a click goes there. */
  function mark(cls: string, at: number, title: string) {
    const m = h("i", { class: cls });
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
      mark("st-tl-tick st-tl-swing", from, "Vung vũ khí").style.setProperty("--long", String((to - from) / clip.dur));
    for (const t of clip.cuts ?? []) mark("st-tl-tick st-tl-cut", t, "Đổi góc máy");
    for (const [at, long] of clip.stops ?? []) mark("st-tl-tick st-tl-stop", at, `Hit-stop ${Math.round(long * 1000)} ms`).style.setProperty("--long", String(long / clip.dur));
    if (clip.cancel !== undefined && clip.cancel < clip.dur - 1e-3) mark("st-tl-tick st-tl-cancel", clip.cancel, "Hủy đòn được từ đây");
    for (const t of clip.hits ?? []) mark("st-tl-tick st-tl-hit", t, "Trúng đòn");
    // Numbered on the bar (the beats of a move sit close together), named in the tooltip.
    (clip.phases ?? []).forEach(([at, name], i) => (mark("st-tl-tick st-tl-phase", at, `${i + 1}. ${name}`).dataset.phase = String(i + 1)));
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
      if (host.scene()) {
        if (!stopped && host.over()) loopScene ? host.play(clip.name) : stop(true);
      } else if (n.name !== clip.name && loop && !stopped) host.play(clip.name);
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
      for (const t of times) mark("st-tl-mark", t, "Ghi chú");
    },
  };
}
