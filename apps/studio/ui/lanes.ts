// Studio v2 L5: the dock's "Dòng thời gian" tab. One labelled lane per kind of mark the scrub bar draws (Trúng đòn,
// Vung, Hit-stop, Hủy đòn, Cắt máy, Ghi chú, and a long move's Nhịp when it has them), each kind its own shape, over a
// ruler in seconds and in frames at the clip's own rate (Clip.fps); then a table of every mark, a button each that
// goes there. Ctrl+→ and Ctrl+← go to the next and the previous mark, in time order, one at a time when two share a
// frame. A mark is `.ui-lane-mark[data-kind]`, never a `.st-tl-*` class (tests count those on the whole page).
// Rule R2: the lanes and the table are drawn when the clip or its notes change; per frame only the playhead's one
// CSS variable is written, only while the tab is on screen and the frame shown changed.
// Studio v2 A3 adds two lanes that show only when they have marks: "Khóa chân", the planted stretches the inspector's
// foot-lock markers measured (apps/studio/inspect.ts), and "Khóa khai báo", the plants a clip declares (its
// footLocks); each a span on the left foot's half of the lane (blue) or the right's (orange, dashed).
// Studio U3.3: the ruler and the lanes scrub. One range input in frames lies over the ruler and the tracks, under the
// marks: a press anywhere off a mark goes to that frame, a drag scrubs (one seek per animation frame), and with the
// focus on it the arrows step one frame (Shift ten, Home and End the ends). It is the timeline's one Tab stop; the
// marks on the lanes take no Tab (the table below has a button per mark). A clip with no combat mark (an idle, a walk)
// shows no empty combat lanes: only the lanes that have marks, and one line when none has.
// The effects and the sounds placed on the clip stand first, a row each with a bar that can be moved (./bars.ts); beside
// them the empty combat lanes stay away too, so that both fit.
import { t, tn } from "../lang";
import "../styles/dock.css";
import { h } from "./dom";
import { barRows, type BarHost } from "./bars";
import { button } from "./button";
import { emptyState, kbd } from "./bits";
import { keyText } from "./keymap";
import { icon } from "./icons";
import { slider } from "./slider";
import { commands } from "./commands";
import type { Read } from "./store";
import { dataTable, int, measure } from "./table";
import { fpsOf, type Clip } from "../timeline";

type MarkKind = "hit" | "swing" | "stop" | "cancel" | "cut" | "note" | "phase" | "lock" | "declared";
interface Mark {
  kind: MarkKind;
  /** Seconds into the clip. */
  at: number;
  /** A span's end (a swing, a hit-stop). */
  end?: number;
  /** What the mark is, beyond its kind: "120 ms", a beat's name. */
  detail: string;
  /** Its place in time order. */
  i: number;
  /** A foot lock's foot: 0 left, 1 right. */
  foot?: 0 | 1;
}
/** The foot locks measured on the clip (apps/studio/inspect.ts): foot, from and to (seconds), slide while planted (cm). */
export type MeasuredLocks = readonly (readonly [foot: 0 | 1, from: number, to: number, slide: number])[];
/** The lanes, top to bottom; each kind's place breaks ties between marks on one frame. */
const LANES: [MarkKind, string][] = [
  ["hit", t("Hit")],
  ["swing", t("Swing")],
  ["stop", "Hit-stop"],
  ["cancel", t("Cancel", "move")],
  ["cut", t("Camera cut")],
  ["note", t("Notes")],
  ["phase", t("Beat")],
  ["lock", t("Foot lock")],
  ["declared", t("Declared lock")],
];
/** The lanes of a fight move (U3.3): with one of the combat kinds the six named lanes show, empty or not, so one move
 *  reads like the next; a clip with none of them (an idle, a walk, an expression) shows only the lanes that have marks. */
const COMBAT: MarkKind[] = ["hit", "swing", "stop", "cancel", "cut"];
const CORE: MarkKind[] = [...COMBAT, "note"];
const FOOT = [t("left"), t("right")];
const NAME = Object.fromEntries(LANES) as Record<MarkKind, string>;

/** Every mark of `clip`, as the scrub bar draws its ticks (apps/studio/timeline.ts), in time order. */
function marksOf(clip: Clip, notes: number[], locks: MeasuredLocks | null): Mark[] {
  const out: Omit<Mark, "i">[] = [];
  const s = (t: number) => measure(t, 2, "s");
  for (const t of clip.hits ?? []) out.push({ kind: "hit", at: t, detail: "" });
  for (const [from, to] of clip.swings ?? []) out.push({ kind: "swing", at: from, end: to, detail: t("to {to}", { to: s(to) }) });
  for (const [at, long] of clip.stops ?? []) out.push({ kind: "stop", at, end: at + long, detail: `${int(long * 1000)} ms` });
  if (clip.cancel !== undefined && clip.cancel < clip.dur - 1e-3) out.push({ kind: "cancel", at: clip.cancel, detail: t("the next move can start") });
  for (const t of clip.cuts ?? []) out.push({ kind: "cut", at: t, detail: "" });
  for (const t of notes) out.push({ kind: "note", at: t, detail: "" });
  (clip.phases ?? []).forEach(([at, name], k) => out.push({ kind: "phase", at, detail: `${k + 1}. ${name}` }));
  for (const [foot, from, to, slide] of locks ?? []) out.push({ kind: "lock", at: from, end: to, foot, detail: t("{FOOT}, slides {measure}", { FOOT: FOOT[foot], measure: measure(slide, 1, "cm") }) });
  for (const [foot, from, to] of clip.footLocks ?? []) out.push({ kind: "declared", at: from, end: to, foot, detail: t("{FOOT}, to {to}", { FOOT: FOOT[foot], to: s(to) }) });
  const rank = (k: MarkKind) => LANES.findIndex(([x]) => x === k);
  return out.sort((a, b) => a.at - b.at || rank(a.kind) - rank(b.kind)).map((m, i) => ({ ...m, i }));
}

/** Ruler steps, in frames: the first that leaves at most eight labels across the clip. */
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600];

export function timelineLanes(
  pane: HTMLElement,
  host: {
    /** The clip on the timeline (tl.current). */
    clip(): Clip | null;
    /** Seconds into it, when it is the one playing. */
    t(): number | undefined;
    /** Hold it at `t` seconds (the timeline's seek: it stops the clip). */
    seek(t: number): void;
    /** The tab is on screen. */
    shown: Read<boolean>;
    /** Studio v2 A3: the foot locks measured on the clip on the bar (null: none); a new array when they change. */
    feet?(): MeasuredLocks | null;
    /** Why the item has no clip to choose; "" when it has one, or may still get one. */
    none?(): string;
    /** What is placed on it, effects and sounds, and the button that puts one more there where their library opens. */
    laid?: readonly (BarHost & { add?: HTMLButtonElement })[];
  },
) {
  let clip: Clip | null = null,
    feet: MeasuredLocks | null = null,
    notes: number[] = [],
    list: Mark[] = [],
    // The mark the keys last went to; -1 when none (or the clip moved off it).
    cursor = -1;
  const fps = () => fpsOf(clip);

  const placed = host.laid ?? [];
  const words = h("p", { class: "m-0 min-w-0 flex-1" }),
    head = h("div", { class: "ui-lanes-head" }, words, placed.map((p) => p.add));
  const ruler = h("div", { data: { hook: "ruler" }, class: "ui-ruler", "aria-hidden": "true" });
  const tracks = new Map<MarkKind, HTMLElement>();
  const rows = LANES.map(([kind, label]) => {
    const track = h("div", { data: { hook: "lane-track" }, class: "ui-lane-track" });
    tracks.set(kind, track);
    return h("div", { class: "ui-lane", role: "group", "aria-label": label, data: { hook: "lane", kind } }, h("span", { data: { hook: "lane-label" }, class: "ui-lane-label" }, h("i", { class: "ui-lane-key", data: { hook: "lane-key", kind } }), label), track);
  });
  const playhead = h("div", { data: { hook: "playhead" }, class: "ui-playhead", "aria-hidden": "true" });
  // U3.3: the scrub, in frames, over the ruler and the tracks (under the marks, styles/dock.css). A drag sends many
  // input events between two frames: only the last is sought, once, in the next animation frame.
  let pending = -1;
  const scrub = slider({
    label: t("Time on the timeline (frame)"),
    look: "native",
    min: 0,
    max: 1,
    step: 1,
    place: true,
    thumb: 12, // styles/dock.css
    attrs: { class: "ui-lanes-scrub", data: { act: "lane-scrub" }, title: t("Click or drag to scrub; ← → step one frame") },
    onInput: (f) => {
      if (pending < 0)
        requestAnimationFrame(() => {
          const at = pending;
          pending = -1;
          if (clip) host.seek(at / fps());
        });
      pending = f;
    },
  });
  const lastFrame = () => Math.max(1, Math.round((clip?.dur ?? 0) * fps()));
  const bars = placed.map((p) => barRows(p, { fps, frames: lastFrame, seek: (f) => host.seek(f / fps()), leave: () => (p.add ?? scrub.root).focus() }));
  const some = () => bars.some((b) => b.count > 0);
  const grid = h(
    "div",
    { class: "ui-lanes" },
    h("div", { data: { hook: "lane-ruler" }, class: "ui-lane ui-lane-ruler" }, h("span", { data: { hook: "lane-label" }, class: "ui-lane-label" }, t("Seconds · frame")), ruler),
    bars.map((b) => b.root),
    rows,
    scrub.root,
    h("div", { class: "ui-lanes-over" }, playhead),
  );
  const none = emptyState({ compact: true, hook: "lanes-none", class: "ui-lanes-none", say: t("This clip has no marks: drag on the ruler to scrub.") });
  const table = dataTable<Mark>({
    id: "marks",
    label: t("The clip's marks"),
    empty: t("This clip has no marks."),
    columns: [
      {
        id: "kind",
        label: t("Mark"),
        value: (m) => LANES.findIndex(([k]) => k === m.kind),
        cell: (m) => button({ variant: "bare", cmd: "time.mark", args: m.i, attrs: { class: "ui-mark-go", title: t("Go to this mark ({NAME}, frame {at})", { NAME: NAME[m.kind], at: frameOf(m.at) }) } }, h("i", { class: "ui-lane-key", data: { hook: "lane-key", kind: m.kind } }), NAME[m.kind]),
      },
      { id: "frame", label: "Frame", title: t("The frame at the clip's own rate"), num: true, value: (m) => m.at, cell: (m) => int(frameOf(m.at)) },
      { id: "at", label: t("Time"), title: t("Seconds from the start of the clip"), num: true, value: (m) => m.at, cell: (m) => measure(m.at, 2, "s") },
      { id: "detail", label: t("Details"), value: (m) => m.detail },
    ],
    current: (m) => m.i === cursor,
  });
  const choose = t("Choose a clip in the clip list, or a move: its marks show here."),
    say = document.createTextNode(choose),
    empty = emptyState({ hook: "lanes-empty", icon: icon("film"), say });
  // A clip with no marks says how to scrub above, and has none to go to.
  const forMarks = h("span", null, kbd(keyText("Ctrl+←")), " ", kbd(keyText("Ctrl+→")), t(" previous and next mark (on the picture) · click a mark to go to it · click or drag to scrub, "));
  const forBars = h("span", null, t("Drag a bar to move its start (← → one frame), Enter opens its settings, Delete takes it out · "));
  const hint = h("p", { data: { hook: "lanes-hint" }, class: "ui-lanes-hint" }, forBars, forMarks, h("span", { class: "whitespace-nowrap" }, kbd("←"), " ", kbd("→"), t(" one frame (on the ruler)")));
  pane.append(head, empty, grid, none, hint, table.root);

  const frameOf = (t: number) => Math.round(t * fps());

  /** Lanes, ruler and table for the clip and notes now. */
  function draw() {
    const c = clip;
    pane.dataset.state = c ? "ready" : "empty";
    empty.hidden = !!c;
    grid.hidden = hint.hidden = !c;
    for (const t of tracks.values()) t.replaceChildren();
    ruler.replaceChildren();
    list = c ? marksOf(c, notes, feet) : [];
    cursor = -1;
    shownFrame = -2;
    drawBars();
    const barred = some();
    none.hidden = !c || list.length > 0 || barred;
    forBars.hidden = !barred || !!placed[0].locked();
    head.hidden = !c;
    forMarks.hidden = !list.length;
    table.root.hidden = !c || !list.length;
    if (!c) {
      table.set([]);
      return;
    }
    const f = fps(),
      frames = lastFrame();
    scrub.range(0, frames, 1);
    words.textContent = [c.label ?? c.name.replace(/_/g, " "), measure(c.dur, 2, "s"), t("{frames} frames at {f} fps", { frames: int(frames), f }), tn("{n} mark", "{n} marks", list.length)].join(" · ");
    const step = STEPS.find((n) => frames / n <= 8) ?? STEPS[STEPS.length - 1];
    for (let n = 0; n <= frames; n += step) {
      const at = n / f;
      ruler.append(h("span", { data: { hook: "ruler-tick" }, class: "ui-tick", style: `--at: ${at / c.dur}` }, h("b", null, measure(at, 2, "s")), h("small", null, "f" + n)));
    }
    // A fight move shows the six named lanes, empty or not; Nhịp, the two foot-lock lanes, and every lane of a clip
    // with no combat mark, only when they have marks (U3.3: an idle shows no empty combat lanes).
    const combat = list.some((m) => COMBAT.includes(m.kind));
    LANES.forEach(([kind], k) => (rows[k].hidden = !(combat && !barred && CORE.includes(kind)) && !list.some((m) => m.kind === kind)));
    for (const m of list) {
      const b = button(
        {
          variant: "bare",
          cmd: "time.mark",
          args: m.i,
          label: `${NAME[m.kind]}${m.detail ? " " + m.detail : ""} · frame ${frameOf(m.at)} · ${measure(m.at, 2, "s")}`,
          // Custom properties go in as a style string: set as fields of el.style they are dropped.
          attrs: { class: "ui-lane-mark", data: { hook: "lane-mark", kind: m.kind, foot: m.foot }, style: `--at: ${m.at / c.dur}` + (m.end !== undefined ? `; --long: ${Math.max(0, Math.min(m.end, c.dur) - m.at) / c.dur}` : "") },
        },
        m.kind === "phase" ? String(m.detail.split(".")[0]) : "",
      );
      b.title = b.getAttribute("aria-label")!;
      // One Tab stop per mark is the table's button; the lane's is for the pointer (U3.3).
      b.tabIndex = -1;
      tracks.get(m.kind)!.append(b);
    }
    table.set(list);
  }

  /** What is placed on it as it was drawn last. */
  let drawn: ReturnType<BarHost["list"]>[] = [];
  function drawBars() {
    for (const b of bars) b.draw();
    drawn = placed.map((p) => p.list());
  }
  // The playhead: one CSS variable and the scrub's value (a property), written only while the tab is on screen and only
  // when the frame changes; the value waits while a drag's seek is pending.
  let shownFrame = -2;
  function frame() {
    const now = host.feet?.() ?? null;
    if (host.clip() !== clip || now !== feet) {
      clip = host.clip();
      feet = now;
      draw();
    } else if (placed.some((p, i) => p.list() !== drawn[i])) {
      // Only the bars moved: the marks, and the one the keys stand on, stay as they are.
      const barred = some();
      drawBars();
      if (barred !== some()) draw();
    }
    if (!host.shown.peek()) return;
    if (!clip) {
      const why = host.none?.() || choose;
      if (say.data !== why) say.data = why;
      return;
    }
    const t = host.t() ?? 0,
      f = frameOf(t);
    if (f === shownFrame) return;
    shownFrame = f;
    playhead.style.setProperty("--at", String(Math.min(1, t / clip.dur)));
    if (pending < 0) scrub.root.value = String(f);
  }

  /** Go to mark `i`: hold the clip there and mark the table's row. */
  function go(i: number) {
    const m = list[i];
    if (!m) return false;
    host.seek(m.at);
    cursor = i;
    table.redraw();
    return true;
  }
  /** The next (1) or previous (-1) mark from where the clip stands. */
  function step(by: 1 | -1) {
    if (!clip || !list.length) return false;
    const t = host.t() ?? 0,
      half = 0.5 / fps(),
      end = clip.dur - 1e-3,
      // Still on that mark: the timeline holds a clip just short of its end, so a mark there counts as reached.
      near = (m: Mark) => Math.abs(Math.min(m.at, end) - t) < half;
    let i: number;
    if (cursor >= 0 && near(list[cursor])) i = cursor + by;
    // From the clip's first frame the first mark counts, even one on frame 0.
    else if (by > 0) i = t < half ? 0 : list.findIndex((m) => m.at > t + half);
    else {
      i = -1;
      for (const m of list) if (m.at < t - half) i = m.i;
    }
    return i >= 0 && i < list.length ? go(i) : false;
  }
  const time = { group: t("Timeline"), scope: "viewport" as const, enabled: () => list.length > 0 };
  commands.add(
    { ...time, id: "time.markNext", title: t("Next mark"), keys: ["Ctrl+ArrowRight"], repeat: true, run: () => step(1) },
    { ...time, id: "time.markPrev", title: t("Previous mark"), keys: ["Ctrl+ArrowLeft"], repeat: true, run: () => step(-1) },
    { id: "time.mark", title: t("Go to a mark of the clip"), group: t("Timeline"), run: (i) => go(Number(i)) },
  );
  draw();

  return {
    /** The notes on the clip changed (their times, seconds). */
    refresh(times: number[]) {
      notes = times.slice();
      clip = host.clip();
      draw();
    },
    frame,
    /** Every mark, in time order, and the one the keys stand on (-1: none). */
    marks: () => list.map(({ kind, at, end, detail }) => ({ kind, at, end, detail, frame: frameOf(at) })),
    get cursor() {
      return cursor;
    },
  };
}
