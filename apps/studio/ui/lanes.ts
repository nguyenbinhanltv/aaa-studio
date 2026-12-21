// Studio v2 L5: the dock's "Dòng thời gian" tab. One labelled lane per kind of mark the scrub bar draws (Trúng đòn,
// Vung, Hit-stop, Hủy đòn, Cắt máy, Ghi chú, and a long move's Nhịp when it has them), each kind its own shape, over a
// ruler in seconds and in frames at the clip's own rate (Clip.fps); then a table of every mark, a button each that
// goes there. Ctrl+→ and Ctrl+← go to the next and the previous mark, in time order, one at a time when two share a
// frame. A mark is `.ui-lane-mark[data-kind]`, never a `.st-tl-*` class (tests count those on the whole page).
// Rule R2: the lanes and the table are drawn when the clip or its notes change; per frame only the playhead's one
// CSS variable is written, only while the tab is on screen and the frame shown changed.
// Studio v2 A3 adds two lanes that show only when they have marks: "Khóa chân", the planted stretches the inspector's
// foot-lock markers measured (apps/studio/inspect.ts), and "Khóa khai báo", the plants a clip declares (Qingxiao's
// footLocks); each a span on the left foot's half of the lane (blue) or the right's (orange, dashed).
import "../styles/dock.css";
import { h } from "./dom";
import { button } from "./button";
import { kbd } from "./bits";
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
  ["hit", "Trúng đòn"],
  ["swing", "Vung"],
  ["stop", "Hit-stop"],
  ["cancel", "Hủy đòn"],
  ["cut", "Cắt máy"],
  ["note", "Ghi chú"],
  ["phase", "Nhịp"],
  ["lock", "Khóa chân"],
  ["declared", "Khóa khai báo"],
];
/** Lanes that show only when the clip has marks of their kind. */
const OPTIONAL: MarkKind[] = ["phase", "lock", "declared"];
const FOOT = ["trái", "phải"];
const NAME = Object.fromEntries(LANES) as Record<MarkKind, string>;

/** Every mark of `clip`, as the scrub bar draws its ticks (apps/studio/timeline.ts), in time order. */
function marksOf(clip: Clip, notes: number[], locks: MeasuredLocks | null): Mark[] {
  const out: Omit<Mark, "i">[] = [];
  const s = (t: number) => measure(t, 2, "s");
  for (const t of clip.hits ?? []) out.push({ kind: "hit", at: t, detail: "" });
  for (const [from, to] of clip.swings ?? []) out.push({ kind: "swing", at: from, end: to, detail: `tới ${s(to)}` });
  for (const [at, long] of clip.stops ?? []) out.push({ kind: "stop", at, end: at + long, detail: `${int(long * 1000)} ms` });
  if (clip.cancel !== undefined && clip.cancel < clip.dur - 1e-3) out.push({ kind: "cancel", at: clip.cancel, detail: "đòn sau bắt đầu được" });
  for (const t of clip.cuts ?? []) out.push({ kind: "cut", at: t, detail: "" });
  for (const t of notes) out.push({ kind: "note", at: t, detail: "" });
  (clip.phases ?? []).forEach(([at, name], k) => out.push({ kind: "phase", at, detail: `${k + 1}. ${name}` }));
  for (const [foot, from, to, slide] of locks ?? []) out.push({ kind: "lock", at: from, end: to, foot, detail: `${FOOT[foot]}, trượt ${measure(slide, 1, "cm")}` });
  for (const [foot, from, to] of clip.footLocks ?? []) out.push({ kind: "declared", at: from, end: to, foot, detail: `${FOOT[foot]}, tới ${s(to)}` });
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
  },
) {
  let clip: Clip | null = null,
    feet: MeasuredLocks | null = null,
    notes: number[] = [],
    list: Mark[] = [],
    // The mark the keys last went to; -1 when none (or the clip moved off it).
    cursor = -1;
  const fps = () => fpsOf(clip);

  const head = h("p", { class: "ui-lanes-head" });
  const ruler = h("div", { class: "ui-ruler", "aria-hidden": "true" });
  const tracks = new Map<MarkKind, HTMLElement>();
  const rows = LANES.map(([kind, label]) => {
    const track = h("div", { class: "ui-lane-track" });
    tracks.set(kind, track);
    return h("div", { class: "ui-lane", role: "group", "aria-label": label, data: { kind } }, h("span", { class: "ui-lane-label" }, h("i", { class: "ui-lane-key", data: { kind } }), label), track);
  });
  const playhead = h("div", { class: "ui-playhead", "aria-hidden": "true" });
  const grid = h("div", { class: "ui-lanes" }, h("div", { class: "ui-lane ui-lane-ruler" }, h("span", { class: "ui-lane-label" }, "Giây · frame"), ruler), rows, h("div", { class: "ui-lanes-over" }, playhead));
  const table = dataTable<Mark>({
    id: "marks",
    label: "Các mốc của clip",
    empty: "Clip này không có mốc nào.",
    columns: [
      {
        id: "kind",
        label: "Mốc",
        value: (m) => LANES.findIndex(([k]) => k === m.kind),
        cell: (m) => button({ variant: "bare", cmd: "time.mark", args: m.i, attrs: { class: "ui-mark-go", title: `Tới mốc này (${NAME[m.kind]}, frame ${frameOf(m.at)})` } }, h("i", { class: "ui-lane-key", data: { kind: m.kind } }), NAME[m.kind]),
      },
      { id: "frame", label: "Frame", title: "Frame theo tốc độ gốc của clip", num: true, value: (m) => m.at, cell: (m) => int(frameOf(m.at)) },
      { id: "at", label: "Thời điểm", title: "Giây từ đầu clip", num: true, value: (m) => m.at, cell: (m) => measure(m.at, 2, "s") },
      { id: "detail", label: "Chi tiết", value: (m) => m.detail },
    ],
    current: (m) => m.i === cursor,
  });
  const empty = h("p", { class: "st-soon" }, "Chọn một clip ở danh sách clip, hoặc một chiêu: các mốc của nó hiện ở đây.");
  const hint = h("p", { class: "ui-lanes-hint" }, kbd("Ctrl", "←"), kbd("Ctrl", "→"), " mốc trước, mốc sau (khi tiêu điểm ở khung hình) · bấm một mốc để tới đó");
  pane.append(head, empty, grid, hint, table.root);

  const frameOf = (t: number) => Math.round(t * fps());

  /** Lanes, ruler and table for the clip and notes now. */
  function draw() {
    const c = clip;
    pane.dataset.state = c ? "ready" : "empty";
    empty.hidden = !!c;
    grid.hidden = hint.hidden = table.root.hidden = !c;
    for (const t of tracks.values()) t.replaceChildren();
    ruler.replaceChildren();
    list = c ? marksOf(c, notes, feet) : [];
    cursor = -1;
    shownFrame = -2;
    if (!c) {
      head.textContent = "";
      table.set([]);
      return;
    }
    const f = fps(),
      frames = Math.max(1, Math.round(c.dur * f));
    head.textContent = `${c.label ?? c.name.replace(/_/g, " ")} · ${measure(c.dur, 2, "s")} · ${int(frames)} frame ở ${f} fps · ${list.length} mốc`;
    const step = STEPS.find((n) => frames / n <= 8) ?? STEPS[STEPS.length - 1];
    for (let n = 0; n <= frames; n += step) {
      const at = n / f;
      ruler.append(h("span", { class: "ui-tick", style: `--at: ${at / c.dur}` }, h("b", null, measure(at, 2, "s")), h("small", null, "f" + n)));
    }
    // The six lanes always show, empty or not; Nhịp only for a long move that has beats (Xiao's R), the two foot-lock
    // lanes only when there are locks.
    LANES.forEach(([kind], k) => OPTIONAL.includes(kind) && (rows[k].hidden = !list.some((m) => m.kind === kind)));
    for (const m of list) {
      const b = button(
        {
          variant: "bare",
          cmd: "time.mark",
          args: m.i,
          label: `${NAME[m.kind]}${m.detail ? " " + m.detail : ""} · frame ${frameOf(m.at)} · ${measure(m.at, 2, "s")}`,
          // Custom properties go in as a style string: set as fields of el.style they are dropped.
          attrs: { class: "ui-lane-mark", data: { kind: m.kind, foot: m.foot }, style: `--at: ${m.at / c.dur}` + (m.end !== undefined ? `; --long: ${Math.max(0, Math.min(m.end, c.dur) - m.at) / c.dur}` : "") },
        },
        m.kind === "phase" ? String(m.detail.split(".")[0]) : "",
      );
      b.title = b.getAttribute("aria-label")!;
      tracks.get(m.kind)!.append(b);
    }
    table.set(list);
  }

  // The playhead: one CSS variable, written only while the tab is on screen and only when the frame changes.
  let shownFrame = -2;
  function frame() {
    const now = host.feet?.() ?? null;
    if (host.clip() !== clip || now !== feet) {
      clip = host.clip();
      feet = now;
      draw();
    }
    if (!clip || !host.shown.peek()) return;
    const t = host.t() ?? 0,
      f = frameOf(t);
    if (f === shownFrame) return;
    shownFrame = f;
    playhead.style.setProperty("--at", String(Math.min(1, t / clip.dur)));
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
  const time = { group: "Dòng thời gian", scope: "viewport" as const, enabled: () => list.length > 0 };
  commands.add(
    { ...time, id: "time.markNext", title: "Mốc sau", keys: ["Ctrl+ArrowRight"], repeat: true, run: () => step(1) },
    { ...time, id: "time.markPrev", title: "Mốc trước", keys: ["Ctrl+ArrowLeft"], repeat: true, run: () => step(-1) },
    { id: "time.mark", title: "Tới một mốc của clip", group: "Dòng thời gian", run: (i) => go(Number(i)) },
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
