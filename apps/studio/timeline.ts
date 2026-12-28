// Studio timeline (step 4): the clip list of the fighter on the stage, a
// scrub bar with frame steps, speed, loop and "in place", and ticks where the
// clip swings, hits or cuts.
import { num, t } from "./lang";
import { commands, fire } from "./ui/commands";
import { icon, setIcon } from "./ui/icons";
import { h } from "./ui/dom";
import { button, offWhy, TOOL } from "./ui/button";
import { emptyState } from "./ui/bits";
import { input, noMatch, searchField } from "./ui/field";
import { select } from "./ui/select";
import { slider } from "./ui/slider";
import { history } from "./ui/history";
import { finds, written } from "./ui/find";
import { refill } from "./ui/refill";
/** A clip without its own rate (`Clip.fps`) runs at this one. */
const FPS = 30;
const SPEEDS: readonly (readonly [number, string])[] = [
  [1, "1x"],
  [0.5, num(0.5) + "x"],
  [0.25, num(0.25) + "x"],
];
const PLAY =
  "st-tl-play inline-flex size-8 flex-none cursor-pointer items-center justify-center rounded-pill border-0 bg-inset p-0 text-fg hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-default disabled:text-off";
/** The clip's own frame rate: frame numbers, the step of the arrows and the scrub bar follow it (Studio v2 L5). */
export const fpsOf = (c: Clip | null | undefined) => c?.fps ?? FPS;
/** From when the clip, or each move in it, may be left: not one that only may at its end. */
export const cancelsOf = ({ cancel, cancels, dur }: Clip) => (cancels ?? (cancel === undefined ? [] : [cancel])).filter((at) => at < dur - 1e-3);

import type { Clip } from "../../packages/project-api/scene";
export type { Clip } from "../../packages/project-api/scene";
export interface TimelineHost {
  /** The clips on the list, in its order. */
  clips(): Clip[];
  /** The item is loaded: with no clip in clips() it has none. */
  whole(): boolean;
  /** The item's file did not come, and its clips are in it. */
  lost(): boolean;
  /** Start a clip from its first frame. */
  play(name: string): void;
  /** A clip the list leaves out (an old note's). */
  hidden(name: string): Clip | undefined;
  /** What is kept with it to compare it with (apps/studio/project/references.ts). */
  reference?(name: string): "video" | "picture" | undefined;
  /** What is playing: name, seconds in, length (none for loops and gait). */
  now(): { name: string; t?: number; dur?: number };
  /** Move the playing clip to `t` seconds. */
  seek(t: number): void;
  rate(r?: number): number;
  /** Hold the fighter on the spot (no root motion). */
  inPlace(on: boolean): void;
  /** What Space plays in a workspace with something else to play (UX12: the picked sound), or null for the clip. */
  other?(): (() => void) | null;
  /** The motions of a character (apps/studio/mount/motions.ts): what stands under the search, the menu of a row, and whether
   *  one can be taken out. */
  motions?: { add: HTMLElement; menu(e: MouseEvent): void; given(name: string): boolean };
}

export function timeline(host: TimelineHost, list: HTMLElement, bar: HTMLElement) {
  let clip: Clip | null = null,
    speed = 1,
    stopped = false,
    // It plays, and stands still for an agent's picture (hold()): nobody is told, and whatever the user does ends it.
    holding = false,
    loop = true,
    still = true,
    filter = "";
  // With Lặp off a clip runs out: the bar then stays at the clip's end with Play on its button, and Play starts it
  // again. Only the bar holds this: the measuring jobs and the moves read the end from the host's now().
  // `once`: a move of the move list played this clip, one round whatever Lặp says (the move has its own Lặp).
  let ran = false,
    ended = false,
    once = false;
  // Another clip came on the bar: its row is to be brought into view, now or when the list shows next.
  let toShow = false;

  // ---- Clip list ------------------------------------------------------------
  const look = () => {
    filter = search.value.trim();
    // The box cleared: the whole list again, at the clip on the bar (the one just found, most often).
    if (!filter) toShow = true;
    drawList();
    sync();
  };
  // Studio U0.2: "bieu cam" finds "Biểu cảm", as in the tree and the palette.
  const search = searchField({ label: t("Find a clip"), placeholder: t("Find a clip…"), class: "st-search", onInput: look, results: () => [...rows.querySelectorAll("button")] });
  search.onkeydown = (e) => e.stopPropagation();
  const clear = () => {
    search.value = "";
    look();
  };
  commands.add({ id: "clip.clearFind", title: t("Clear the clip search"), group: t("Timeline"), enabled: () => !!filter, run: () => (clear(), search.focus()) });
  const rows = h("div", { class: "st-clips" });
  if (host.motions) rows.addEventListener("contextmenu", host.motions.menu);
  // Nothing matches: which words, and a way out. They stay when another item comes on stage, whose clips have other names.
  const none = noMatch({ hook: "clip-none", cmd: "clip.clearFind", say: (text) => t("No clip matches “{text}”.", { text }) });
  // A weapon, an empty stage or a model without animation: no list, so nothing to search either.
  // One whose file did not come has them, but not here.
  const withoutText = document.createTextNode(""),
    without = emptyState({ compact: true, hidden: true, hook: "clip-without", say: withoutText });
  list.prepend(search, ...(host.motions ? [host.motions.add] : []), none.root, without, rows);
  /** The clips the search keeps, each group's clips together (Studio U0.2: a group whose clips are not next to each
   *  other no longer gets a second header). Groups keep the order of their first clip; clips keep theirs. */
  const shown = () => {
    const by = new Map<string, Clip[]>(),
      wanted = finds(filter);
    for (const c of host.clips()) {
      if (filter && !wanted(written(c.name + " " + (c.label ?? "") + " " + (c.group ?? "")))) continue;
      const g = by.get(c.group ?? "");
      if (g) g.push(c);
      else by.set(c.group ?? "", [c]);
    }
    return [...by.values()].flat();
  };
  /** What the library's rules say of a motion on this body: the first fault on the row, all of it in the hint. */
  const unfit = (c: Clip, said: readonly string[] | undefined = c.written?.wrong.slice(0, 1)) => (said?.length ? t("Not made for this body: {why}", { why: said.join(", ") }) : "");
  const missing = (c: Clip) => (c.written?.lost ? t("This motion is missing: {why}", { why: c.written.lost }) : c.written?.broken ? t("This motion could not be read.") : "");
  const warning = (says: string, data: Record<string, string>) => h("span", { class: "st-clipunfit", data }, icon("alert"), h("span", null, says));
  const hint = (c: Clip) =>
    missing(c) ||
    [
      t("{dur} frames at {c} FPS", { dur: Math.round(c.dur * fpsOf(c)), c: fpsOf(c) }),
      unfit(c, c.written?.wrong),
      c.written?.unread.length ? t("Not checked on this body: {what}", { what: c.written.unread.join(", ") }) : "",
    ]
      .filter(Boolean)
      .join("\n");
  const referenceMark = (what: "video" | "picture" | undefined) => {
    if (!what) return [];
    const [label, title] = what === "picture" ? [t("has a reference picture"), t("A reference picture is kept with this clip")] : [t("has a reference video"), t("A reference video is kept with this clip")];
    return [h("i", { class: "ml-auto grid flex-none place-items-center text-dim", role: "img", "aria-label": label, title, data: { hook: "clip-filmed" } }, icon(what === "picture" ? "image" : "video"))];
  };
  function drawList() {
    const list: HTMLElement[] = [];
    let group = "";
    for (const c of shown()) {
      if (c.group && c.group !== group) list.push(h("h4", { data: { hook: "clip-group" }, class: "st-clipgroup [overflow-wrap:anywhere]" }, (group = c.group)));
      const b = button(
        { variant: "bare", cmd: "clip.play", args: c.name, attrs: { class: "st-clip", title: hint(c), data: { clip: c.name } } },
        // Studio v3 F2: a clip code ("Victory Sheathe") is a name, not words to translate or read as Vietnamese.
        c.label ? h("span", null, c.label) : h("span", { translate: "no", lang: "en" }, c.name.replace(/_/g, " ")),
        ...referenceMark(host.reference?.(c.name)),
        ...(missing(c) ? [] : [h("em", { class: "flex-none whitespace-nowrap tabular-nums" }, c.dur.toFixed(2) + " s")]),
        ...(missing(c) ? [warning(missing(c), { hook: "clip-lost" })] : unfit(c) ? [warning(unfit(c), { hook: "clip-unfit" })] : []),
      );
      if (c.written?.dead) offWhy(b, hint(c));
      b.classList.toggle("on", clip?.name === c.name);
      // The clip on the bar (Studio v2 L6): a selection, so aria-current, not a toggle.
      if (clip?.name === c.name) b.setAttribute("aria-current", "true");
      list.push(b);
      // A row that is off takes no menu, so its way out stands under it.
      if (missing(c) && host.motions?.given(c.name)) list.push(button({ variant: "outline", size: "sm", cmd: "clip.takeOut", args: c.name, label: t("Take out {name}", { name: c.label ?? c.name }), attrs: { class: "mb-1 ml-6 w-auto self-start" } }, t("Take out")));
    }
    // Enter on a row plays it and draws the list anew: the keyboard stays on that row.
    refill(rows, list, search);
    const lost = host.lost();
    without.hidden = !!host.clips().length || !(lost || host.whole());
    if (!without.hidden) withoutText.data = lost ? t("Its clips are in its file, which did not load.") : t("This item has no clip.");
    search.hidden = !without.hidden;
    none.show(without.hidden ? filter : "", rows.childElementCount);
  }

  // ---- Bar ------------------------------------------------------------------
  const play = button({ variant: "bare", cmd: "play.toggle", attrs: { class: PLAY, data: { act: "play" }, title: t("Pause or resume (Space)") } }),
    back = button({ variant: "bare", cmd: "time.back", attrs: { class: TOOL, data: { act: "back" }, title: t("Back 1 frame (←)") } }),
    fwd = button({ variant: "bare", cmd: "time.forward", attrs: { class: TOOL, data: { act: "fwd" }, title: t("Forward 1 frame (→)") } }),
    // Rule R2: per frame only the scrub's value (a property, no attribute) and this one text node are written, and
    // only when the frame shown changes (drawTime below); everything else waits for a change of state (sync).
    scrub = slider({
      label: t("Time in the clip"),
      look: "native",
      seeks: true,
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
    frameBox = input({ class: "st-tl-frame h-7 w-24 flex-none px-1.5 text-xs tabular-nums", inputmode: "numeric", "aria-label": t("Go to frame"), hidden: true, data: { act: "frame-field" } }),
    // UX5: one select. Its options carry [data-speed].
    speeds = select({
      size: "sm",
      label: t("Speed"),
      look: "min-w-0 rounded-pill pr-7 pl-2.5 tabular-nums",
      yields: true,
      options: SPEEDS.map(([r, text]) => ({ value: String(r), label: text })),
      onChange: (r) => void fire("play.speed", Number(r)),
    }),
    // On a narrow row only the icon shows.
    barToggle = (cmd: string, act: string, pic: "repeat" | "inPlace", word: string, what: string) =>
      button({ variant: "bare", cmd, label: word, attrs: { class: TOOL, data: { act }, title: what } }, icon(pic), h("span", { class: "@max-[719px]/transport:hidden" }, word)),
    loopB = barToggle("play.loop", "loop", "repeat", t("Loop"), t("Loop the clip")),
    stillB = barToggle("play.still", "still", "inPlace", t("In place"), t("Keep the character on the spot"));
  setIcon(back, "stepBack", t("Back 1 frame"));
  setIcon(fwd, "stepForward", t("Forward 1 frame"));
  speeds.select.dataset.act = "speed";
  speeds.select.title = t("Playback speed");
  for (const o of speeds.select.options) o.dataset.speed = o.value;
  function setSpeed(r: number) {
    speed = r;
    if (!stopped && !holding) host.rate(speed);
    sync();
  }
  const track = h("div", { class: "st-track relative flex min-w-12 flex-1 items-center" }, scrub.root);
  // Studio U3.2: the steps round the play button, the scrub takes what is left of the row, then the frame, then speed,
  // Lặp and Tại chỗ.
  const rate = h("div", { data: { hook: "rate" }, class: "st-tl-rate flex flex-none items-center gap-1", role: "group", "aria-label": t("Speed, Loop and In place") }, speeds.root, loopB, stillB);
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
  function pick(c: Clip, single = false) {
    if (c.written?.dead) return false;
    toShow ||= clip?.name !== c.name;
    clip = c;
    // Chosen elsewhere (Ctrl+K, a link, a note) while the words in the box leave it out: they were for another clip.
    const has = (all: Clip[]) => all.some((x) => x.name === c.name);
    if (filter && has(host.clips()) && !has(shown())) filter = search.value = "";
    stopped = holding = ran = ended = false;
    once = single;
    host.play(c.name);
    updateTools();
    host.rate(speed);
    drawList();
    ticks();
    sync();
    return true;
  }
  /** The clip on the bar was an effect's own (Thư viện VFX), and the effect has left the stage: the bar is about the
   *  item again, on the clip that plays now, held or going as it was left, or on none. */
  function giveBack(name: string) {
    clip = host.clips().find((c) => c.name === name) ?? null;
    ran = ended = once = false;
    stopped = !!clip && !host.rate() && !holding;
    holding = false;
    if (!stopped) host.rate(speed);
    toShow = true;
    updateTools();
    drawList();
    ticks();
    sync();
  }
  /** The clip before or after this one on the list, round its ends. */
  function next(by: number) {
    const all = shown().filter((c) => !c.written?.dead);
    if (!all.length) return;
    const at = all.findIndex((c) => c.name === clip?.name);
    pick(all[at < 0 ? (by > 0 ? 0 : all.length - 1) : (at + by + all.length) % all.length]);
  }
  /** Play or pause; a clip that has run out, or is held on its last frame with Lặp off, starts again. With no clip on the
   *  bar yet (a boss, a model just added), the first of the list plays. */
  function toggle() {
    if (!clip) return next(1);
    const n = host.now(),
      frame = (at: number) => Math.round(at * fpsOf(clip)),
      last = !!clip && stopped && !loop && n.name === clip.name && n.t !== undefined && frame(n.t) >= frame(clip.dur);
    if (clip && (ended || last || (!stopped && host.now().name !== clip.name))) pick(clip);
    else stop(!stopped);
  }
  function stop(on: boolean) {
    stopped = on;
    holding = false;
    host.rate(on ? 0 : speed);
    sync();
  }
  function hold(on: boolean) {
    // What stands still already is somebody else's to let go.
    if (on === holding || (on && (stopped || !host.rate()))) return;
    holding = on;
    host.rate(on ? 0 : speed);
  }
  function step(frames: number) {
    if (!clip) return;
    if (!stopped) stop(true);
    const n = host.now(),
      t = n.name === clip.name && n.t !== undefined ? n.t : ended ? clip.dur : 0;
    seek(t + frames / fpsOf(clip));
  }
  function seek(t: number) {
    if (!clip) return;
    t = Math.min(Math.max(0, t), clip.dur - 1e-3);
    ended = false;
    if (host.now().name !== clip.name) host.play(clip.name);
    host.seek(t);
    // Sought to its last moment and played on, it runs out before the bar's next frame: it has run all the same.
    const n = host.now();
    ran = n.name === clip.name && n.t !== undefined;
    sync();
  }
  host.inPlace(still);
  queueMicrotask(() => sync());

  // Studio v2 L1: the timeline's keys are commands (apps/studio/ui/keymap.ts), with the stage focused.
  const time = { group: t("Timeline"), scope: "viewport" as const, enabled: () => !!clip };
  commands.add(
    { id: "play.toggle", title: t("Pause or resume"), group: time.group, scope: time.scope, enabled: () => !!clip || !!host.other?.() || !!shown().length, keys: ["Space"], run: () => (host.other?.() ?? toggle)() },
    { ...time, id: "time.back", title: t("Back 1 frame"), keys: ["ArrowLeft"], repeat: true, run: () => step(-1) },
    { ...time, id: "time.forward", title: t("Forward 1 frame"), keys: ["ArrowRight"], repeat: true, run: () => step(1) },
    { ...time, id: "time.back10", title: t("Back 10 frames"), keys: ["[", ","], repeat: true, run: () => step(-10) },
    { ...time, id: "time.forward10", title: t("Forward 10 frames"), keys: ["]", "."], repeat: true, run: () => step(10) },
    { ...time, id: "time.start", title: t("First frame"), keys: ["Home"], run: () => (stop(true), seek(0)) },
    { ...time, id: "time.end", title: t("Last frame"), keys: ["End"], run: () => (stop(true), seek(clip!.dur)) },
    // Studio U3.2: with a frame number, hold the clip there; without one (the readout, the palette), the typed field.
    { ...time, id: "time.goto", title: t("Go to frame…"), run: (f) => (f === undefined ? openFrame() : goFrame(Number(f))) },
    { id: "clip.prev", title: t("Previous clip"), group: time.group, scope: time.scope, keys: ["PageUp"], run: () => next(-1) },
    { id: "clip.next", title: t("Next clip"), group: time.group, scope: time.scope, keys: ["PageDown"], run: () => next(1) },
    {
      id: "clip.play",
      title: t("Play the clip from its first frame"),
      group: time.group,
      run(name) {
        const c = host.clips().find((x) => x.name === name) ?? host.hidden(String(name));
        return !!c && pick(c);
      },
    },
    // Studio v2 L6: speed, loop and "Tại chỗ" go through the history as the command that takes them back.
    {
      id: "play.speed",
      title: t("Speed 1x, 0.5x, 0.25x"),
      group: time.group,
      run(r) {
        const to = Number(r),
          was = speed;
        if (!SPEEDS.some(([s]) => s === to)) return false;
        setSpeed(to);
        if (to !== was) history.push({ label: t("Speed {to}x", { to }), by: "workspace", undo: () => setSpeed(was), redo: () => setSpeed(to) });
        return true;
      },
    },
    {
      id: "play.loop",
      title: t("Loop the clip"),
      group: time.group,
      run() {
        // U4.4: a bar setting is the workspace's; undone to the value before, not pressed again.
        const set = (on: boolean) => {
          loop = on;
          sync();
        };
        const was = loop;
        set(!was);
        history.push({ label: t("Loop"), by: "workspace", undo: () => set(was), redo: () => set(!was) });
      },
    },
    {
      id: "play.still",
      title: t("Keep the character on the spot"),
      group: time.group,
      run() {
        const set = (on: boolean) => {
          still = on;
          host.inPlace(on);
          sync();
        };
        const was = still;
        set(!was);
        history.push({ label: t("In place"), by: "workspace", undo: () => set(was), redo: () => set(!was) });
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
    attr(label, "title", clip ? t("Type a frame number to go to it (Enter)") : t("Choose a clip in the Animation panel"));
    if (!clip) closeFrame();
    const waits = !clip || stopped || ended;
    setIcon(play, waits ? "play" : "pause", waits ? t("Play", "button") : t("Pause"));
    // With no clip on the bar Play starts the first of the list, and there is no frame to step to.
    attr(play, "title", clip ? t("Pause or resume (Space)") : t("Play the first clip of the list (Space)"));
    const dead = !clip && !shown().length;
    if (play.disabled !== dead) play.disabled = dead;
    for (const [b, title] of [[back, t("Back 1 frame (←)")], [fwd, t("Forward 1 frame (→)")]] as const) {
      if (b.disabled !== !clip) b.disabled = !clip;
      attr(b, "title", clip ? title : t("Choose a clip in the Animation panel"));
    }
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
      at = clip && n.name === clip.name && n.t !== undefined ? n.t : ended ? clip!.dur : 0,
      f = clip ? Math.round(at * fpsOf(clip)) : -1;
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
    scrub.root.value = String(at);
    // Two lines (U3.2): the seconds over the frame; read as one ("1.51 s frame 91/736") by the tests and a screen reader.
    const s = clip ? `${at.toFixed(2)} s\nframe ${f}/${Math.round(clip.dur * fpsOf(clip))}` : t("No clip chosen");
    if (timeText.data !== s) timeText.data = s;
    // Held, the scrub says it too, not a bare number of seconds; playing, it is told nothing.
    attr(scrub.root, "aria-valuetext", clip && (stopped || ended) ? s.replace("\n", " ") : null);
  }
  /** A mark on the track at `at` seconds, `kind` its data-tick; a click goes there. */
  function mark(kind: "swing" | "cut" | "stop" | "cancel" | "hit" | "phase" | "note" | "foot", at: number, title: string) {
    // For the mouse: a screen reader has them with their names in Dòng thời gian (ui/lanes.ts), here only bare numbers.
    const m = h("i", { class: kind === "note" ? "st-tl-mark" : `st-tl-tick st-tl-${kind}`, "aria-hidden": "true", data: { tick: kind } });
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
    // A motion of the library says when each foot stands: two thin lines under the bar, the left foot's above the right's.
    for (const [foot, from, to] of (clip.written && clip.footLocks) || []) {
      const m = mark("foot", from, foot ? t("Right foot planted") : t("Left foot planted"));
      m.style.setProperty("--long", String((to - from) / clip.dur));
      m.dataset.foot = String(foot);
    }
    for (const [from, to] of clip.swings ?? [])
      mark("swing", from, t("Weapon swing")).style.setProperty("--long", String((to - from) / clip.dur));
    for (const at of clip.cuts ?? []) mark("cut", at, t("Camera change"));
    for (const [at, long] of clip.stops ?? []) mark("stop", at, `Hit-stop ${Math.round(long * 1000)} ms`).style.setProperty("--long", String(long / clip.dur));
    for (const at of cancelsOf(clip)) mark("cancel", at, t("The move can be cancelled from here"));
    for (const at of clip.hits ?? []) mark("hit", at, t("Hit"));
    // Numbered on the bar (the beats of a move sit close together), named in the tooltip.
    (clip.phases ?? []).forEach(([at, name], i) => (mark("phase", at, `${i + 1}. ${name}`).dataset.phase = String(i + 1)));
  }

  return {
    /** The fighter changed: new clip list, nothing selected. */
    reset() {
      clip = null;
      updateTools();
      stopped = holding = ran = ended = false;
      host.rate(speed);
      drawList();
      ticks();
      sync();
    },
    /** Each frame: keep the clip looping and the bar in step. */
    frame() {
      if (!clip || holding) return;
      // Chosen from Ctrl+K, a link, a note or the keys, not only by a click on its row.
      if (toShow && rows.checkVisibility()) {
        toShow = false;
        rows.querySelector(".on")?.scrollIntoView({ block: "nearest" });
      }
      const n = host.now();
      if (n.name !== clip.name && !host.hidden(clip.name)) return giveBack(n.name);
      if (clip.tools && revision !== clip.tools.revision) {
        updateTools();
        ticks();
        drawList();
      }
      // The game ends a clip by going back to its idle, the boss by stopping the clip's clock: start it again.
      const going = n.name === clip.name && n.t !== undefined,
        again = loop && !once && !stopped;
      if (again && (n.name !== clip.name || (ran && !going))) {
        ran = false;
        host.play(clip.name);
      }
      if (going) (ran = true), (ended = false);
      else ended = ran && !again && !stopped;
      sync();
    },
    pick: (name: string, single = false) => {
      const c = host.clips().find((x) => x.name === name) ?? host.hidden(name);
      return !!c && pick(c, single);
    },
    /** The clips on the list now, in its order (Studio v2 A3: the inspector's clip refs). */
    list: () => host.clips(),
    /** The list's clips changed under the same item (Studio v2 A3: their frame rates came in): the list again, and the
     *  clip on the bar taken anew by its name, where it stands, playing or not. An effect's own that has left the stage
     *  gives the bar back now, not at the next frame; so does a motion that turned out to be none for this body. `show`: its
     *  row is new there, and is brought into view. */
    refresh(show = false) {
      toShow ||= show;
      const c = clip && (host.clips().find((x) => x.name === clip!.name) ?? host.hidden(clip.name));
      if (clip && (!c || c.written?.dead)) return giveBack(host.now().name);
      if (c) clip = c;
      drawList();
      ticks();
      sync();
    },
    seek: (t: number) => (stop(true), seek(t)),
    stop,
    hold,
    step,
    toggle,
    setSpeed,
    /** Esc in the find box: true if there was something to clear. */
    clearFind() {
      if (document.activeElement !== search || !filter) return false;
      clear();
      search.blur();
      return true;
    },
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
    /** Where the bar stands: the host's clock, and the end of a clip that ran out with Lặp off. Notes, links and the lanes
     *  keep this place; what waits for a clip to end reads the host. */
    at: (): { name: string; t?: number; dur?: number } => (ended && clip ? { name: clip.name, t: clip.dur, dur: clip.dur } : host.now()),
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
      for (const at of times) mark("note", at, t("Notes"));
    },
  };
}
