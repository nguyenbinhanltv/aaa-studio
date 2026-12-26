// The studio's before/after view (plan C3): keep a move's pictures at a few fixed steps as a baseline, then play it
// again after a change and see baseline, now and the difference side by side. Runs in fixed steps (apps/studio/replay.ts),
// so the same frame is compared. Baselines stay in this browser (IndexedDB), raw pixels, no compression noise.
// See docs/studio/guide.md.
// Studio v2 L6: "Lưu ảnh mốc" on a move that has a baseline asks first, in a dialog that gives the old one's date (an
// overwrite is the one thing the history cannot take back); "Ghi đè" keeps the old one as "<key>|trước", "Hủy" leaves
// it untouched. A script's compare.save() still saves at once.
// Studio v2 L7: a baseline keeps the Studio's state (apps/studio/state.ts), its steps, the picture size, its date and the
// version of the 16:9 frame (`rev`, apps/studio/replay.ts). The steps come from the move itself: the frames where it
// hits and its marks, and steps spaced evenly to its end (host.plan scouts it once in fixed steps), in place of the old
// fixed 15, 30, 45, 60. "Thêm frame này" adds the frame the move is held at. A baseline of another `rev` (all those
// saved before L7) is shown as old, with its date, and is not compared.
// UX10: the picture is one step at a time, the baseline ("Ảnh mốc") and now under a divider.
// U2.2: the entries are every effect source of the item, grouped: its game moves and the pure or resim sources (HIYUKI's
// takes, the frame-contract sample; apps/studio/vfx/sources.ts). A source is played from its first frame on the bar, its
// steps are its marks and its length, and "Thêm frame này" takes the frame the stopped bar stands at.
import { t, when } from "./lang";
import "./lab.css";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button, lookAs } from "./ui/button";
import { effect, type Read } from "./ui/store";
import { asks, job, startTask, type Task } from "./ui/tasks";
import { lockWhileBusy } from "./ui/progress";
import { dialog } from "./ui/dialog";
import { dataTable, measure } from "./ui/table";
import { pressed, selectField } from "./ui/field";
import { icon } from "./ui/icons";
import { slider } from "./ui/slider";
import { REV, type Difference, type Frame } from "./replay";
import type { StudioState } from "./state";
import { adoptDatabase, projectDatabase } from "./project/storage";

// One database per project (apps/studio/project/storage.ts); tools/studio/golden.mjs reads it by the same name.
const DB = projectDatabase("baselines"),
  STORE = "frames";
// The steps baselines had before L7, in their key.
const OLD_STEPS = [15, 30, 45, 60],
  // U2.2: the picker's empty state and the reason its commands are off.
  NOTHING = t("This item has no move or effect source to compare"),
  // What to do, until something was done: beside the buttons, and in the table of numbers.
  HOW = t("Not compared yet. Press Save baseline, make your change, then Compare with baseline."),
  REST = 1500,
  // Under this share of pixels changed, a step is the same as its baseline (tests/studio-lab.mjs, part compare).
  SAME = 0.02;

interface Replay {
  captureMany(start: () => void, steps: number[]): Promise<Frame[]>;
  compare(a: Frame, b: Frame): Difference;
}
/** A row of the step list. */
const STEP =
  "flex min-h-7 w-full flex-none cursor-pointer items-center justify-between gap-2 rounded-lg border border-solid border-transparent bg-transparent px-2 py-0.5 font-sans text-sm text-fg hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-accent aria-pressed:bg-tint aria-pressed:text-accent";

interface CompareHost {
  /** The entries of the item on stage; `group` heads them in the picker (U2.2). */
  entries(): { id: string; name: string; group?: string }[];
  item(): string;
  /** The entry of the source on the bar now, if it is one. */
  now?(): string | undefined;
  /** Play one from the stance every entry starts from. */
  run(id: string): void;
  /** Before the runs: the fight loaded, a source warmed and on the bar (U2.2). */
  ready?(id: string): Promise<unknown>;
  /** Play it twice and compare (apps/studio/mount/runs.ts). */
  twice(id: string, t?: Task): Promise<{ runs: Difference; still: Difference[] } | null>;
  /** The move's own steps: its hits and marks, and steps spaced to its end (one scouting run in fixed steps). */
  plan(id: string): Promise<number[]>;
  /** The Studio's state now (apps/studio/state.ts), kept with a baseline. */
  state(): StudioState;
  /** The step the entry `id` stands at now: a move held by "Về khung" (or a link with step), a source on the stopped bar;
   *  null otherwise. */
  heldAt(id: string): number | null;
}
interface Baseline {
  key: string;
  at: string;
  steps: number[];
  frames: { width: number; height: number; data: ArrayBuffer }[];
  /** Since L7: the frame's version, the picture size and the Studio's state when it was saved. */
  rev?: number;
  size?: [number, number];
  state?: StudioState;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "key" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
/** Baselines saved before projects (database "studio-baselines") are copied into studio-demo's once, on first use. */
let adopted: Promise<void> | undefined;
async function open(): Promise<IDBDatabase> {
  const db = await openDb();
  await (adopted ??= adoptDatabase("baselines", STORE, db).catch((e) => console.warn(t("The old baseline has not arrived:"), e)));
  return db;
}
async function put(b: Baseline) {
  const db = await open();
  await new Promise<void>((ok, fail) => {
    const t = db.transaction(STORE, "readwrite");
    t.objectStore(STORE).put(b);
    t.oncomplete = () => ok();
    t.onerror = () => fail(t.error);
  });
  db.close();
}
async function get(key: string): Promise<Baseline | undefined> {
  const db = await open();
  const b = await new Promise<Baseline | undefined>((ok, fail) => {
    const r = db.transaction(STORE).objectStore(STORE).get(key);
    r.onsuccess = () => ok(r.result as Baseline | undefined);
    r.onerror = () => fail(r.error);
  });
  db.close();
  return b;
}

/** `shown`: the drawer section is on screen; `stage`: the item on stage changed (apps/studio/studio.ts). */
export function studioCompare(pane: HTMLElement, shown: Read<boolean>, stage: Read<string>, replay: Replay, host: CompareHost) {
  const head = h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto" });
  /** The user picked an entry by hand on this item: the picker stops following the source on the bar. */
  let byHand = "";
  const pickField = selectField({ label: t("Effect sources"), class: "ui-numfield lab-body [&>.ui-label]:flex-none", options: [], onChange: () => ((byHand = host.item()), next()) });
  const pick = pickField.select;
  const status = h("p", { class: "m-0 w-full text-xs text-dim", "aria-live": "polite" });
  /** The source, the buttons and what they say: a narrow column beside the pictures, a row as long as there are none. */
  const tools = h("div", { class: "flex w-56 flex-none flex-col gap-2 data-alone:w-full data-alone:flex-row data-alone:flex-wrap data-alone:items-center", data: { alone: "" } }, pickField.root, head, status);
  // UX10: one step at a time, the baseline and now in one picture with a divider to drag (keys: arrows), the difference
  // on a button; the steps in a list beside it with how much each changed, the numbers folded below.
  const view = h("div", { data: { hook: "compare-view" }, class: "lab-view min-w-0 flex-none", hidden: true });
  const stepList = h("div", { data: { hook: "compare-steps" }, class: "lab-steps flex max-h-44 min-w-40 flex-1 flex-col gap-0.5 overflow-y-auto", role: "group", "aria-label": t("Steps") });
  const diffB = button({ variant: "secondary", size: "sm", cmd: "compare.diff", attrs: { title: t("Differences, 4 times brighter"), "aria-pressed": "false" } }, t("Differences")),
    zoomB = button({ variant: "secondary", size: "sm", cmd: "compare.zoom", attrs: { title: t("See this step large") } }, icon("zoomIn"), t("Enlarge"));
  const side = h("div", { class: "flex min-w-40 flex-1 flex-col gap-2" }, stepList, h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto" }, diffB, zoomB));
  const grid = h("div", { data: { hook: "compare" }, class: "lab-compare flex min-w-0 flex-wrap gap-3", hidden: true }, view, side);
  const table = dataTable<{ step: number; changed: number; mean: number }>({
    id: "compare",
    label: t("Difference from the baseline by step"),
    class: "lab-table",
    empty: asks(HOW),
    columns: [
      { id: "step", label: t("Step"), title: t("Fixed 1/60 s steps since the move began"), num: true, value: (r) => r.step, cell: (r) => String(r.step) },
      { id: "t", label: t("Time"), title: t("Seconds since the move began"), num: true, value: (r) => r.step, cell: (r) => measure(r.step / 60, 2, "s") },
      { id: "changed", label: t("Changed pixels"), title: t("Share of pixels more than 8/255 from the baseline in one channel, %"), num: true, value: (r) => r.changed, cell: (r) => measure(r.changed * 100, 1, "%") },
      { id: "mean", label: t("Mean difference"), title: t("Mean difference over all channels, 0 to 255"), num: true, value: (r) => r.mean, cell: (r) => r.mean.toFixed(2) },
    ],
    flag: (r) => (r.changed > SAME ? t("{measure} from the baseline", { measure: measure(r.changed * 100, 1, "%") }) : null),
  });
  const numbers = h("details", { class: "basis-full", data: { fold: "compare" }, hidden: true }, h("summary", null, t("Table of numbers")), table.root);
  pane.append(h("div", { class: "flex flex-wrap items-start gap-4" }, tools, h("div", { class: "min-w-0 flex-1" }, grid), numbers));
  const key = (id: string) => `${host.item()}|${id}|r${REV}`;
  /** The baseline of a move: this version's, else one saved before L7 (old: shown, not compared). */
  const find = async (id: string) => (await get(key(id))) ?? (await get(`${host.item()}|${id}|${OLD_STEPS.join(",")}`));
  const old = (b: Baseline) => b.rev !== REV;
  let busy = false;
  /** A button in the head, as a command (Studio v2 L1): one run at a time, on the picked move, as a task of `total`
   *  items (Studio v2 L3b: a bar with "Dừng", checked between the items). */
  const add = (id: string, text: string, title: string, total: number, act: (t: Task) => Promise<unknown>, ask?: () => Promise<boolean>) => {
    // U1.4: exclusive jobs (they play the move): off while another runs.
    commands.add(job({
      id,
      title,
      group: t("Compare"),
      // U2.2: off for an item with nothing to compare (a weapon, a VRM character without takes), saying why.
      enabled: () => host.entries().length > 0,
      why: () => NOTHING,
      async run() {
        if (busy || !pick.value) return;
        // A question first (an overwrite); busy only once it is answered yes.
        if (ask) {
          busy = true;
          const yes = await ask().finally(() => (busy = false));
          if (!yes || busy) return false;
        }
        busy = true;
        const t = startTask(text, total);
        return act(t)
          .catch((e) => (status.textContent = String(e)))
          .finally(() => {
            busy = false;
            t.end();
          });
      },
    }));
    const b = button({ variant: id === "compare.save" ? "default" : "outline", size: "sm", cmd: id, attrs: { title } }, text);
    lockWhileBusy(b);
    head.append(b);
    buttons.push(b);
  };
  const buttons: HTMLButtonElement[] = [];
  /** A stop between two items: says so and ends the job. */
  const stopped = (job?: Task) => {
    if (job?.signal.aborted) status.textContent = t("Stopped.");
    return !!job?.signal.aborted;
  };

  let listed: string | undefined;
  function entries() {
    const list = host.entries(),
      was = pick.value,
      ids = JSON.stringify(list.map((e) => e.id));
    if (ids !== listed) {
      listed = ids;
      // U2.2: one group per kind of entry (game moves, takes, test sources), in the order they come.
      const groups = new Map<string, HTMLElement>();
      pick.replaceChildren(
        ...list.flatMap((e) => {
          const o = new Option(e.name, e.id);
          if (!e.group) return [o];
          const g = groups.get(e.group);
          if (g) {
            g.append(o);
            return [];
          }
          const made = h("optgroup", { label: e.group }, o);
          groups.set(e.group, made);
          return [made];
        }),
      );
      for (const b of buttons) b.disabled = !list.length;
      if (!list.length) status.textContent = NOTHING + ".";
      else if (!status.textContent || status.textContent === NOTHING + ".") status.textContent = HOW;
    }
    const now = byHand === host.item() ? undefined : host.now?.();
    if (now && list.some((e) => e.id === now)) pick.value = now;
    else if (list.some((e) => e.id === was)) pick.value = was;
    next();
  }
  let asked = 0;
  /** The main button is the next step: Save baseline until the source picked has one to compare with. */
  function next() {
    const n = ++asked;
    find(pick.value).then(
      (b) => {
        if (n !== asked) return;
        const ready = !!b && !old(b);
        for (const x of buttons) lookAs(x, x.dataset.cmd === (ready ? "compare.against" : "compare.save") ? "default" : "outline");
      },
      () => {}, // No store: the buttons say so when they are pressed.
    );
  }
  const name = (id: string) => host.entries().find((e) => e.id === id)?.name ?? id;
  /** Show the move in the picker: a call from a script names its own. */
  function select(id: string) {
    entries();
    if ([...pick.options].some((o) => o.value === id)) pick.value = id;
  }
  const rest = (t?: Task) => new Promise((r) => setTimeout(r, REST)).then(() => !stopped(t));
  /** From rest, as the two runs of "Phát hai lần": a run never starts inside the tail of the last one. */
  async function shoot(id: string, steps: number[], job?: Task) {
    select(id);
    status.textContent = t("Playing {id}…", { id: name(id) });
    await host.ready?.(id);
    if (!(await rest(job))) return null;
    const frames = await replay.captureMany(() => host.run(id), steps);
    job?.step();
    return frames;
  }
  const raw = (f: Frame) => ({ width: f.width, height: f.height, data: f.data.slice().buffer });
  const frameOf = (f: Baseline["frames"][number]): Frame => ({ width: f.width, height: f.height, data: new Uint8ClampedArray(f.data) });

  async function save(id: string, job?: Task) {
    select(id);
    status.textContent = t("Finding the frames of {id}…", { id: name(id) });
    if (!(await rest(job))) return null;
    const steps = await host.plan(id);
    if (stopped(job)) return null;
    // The state as the move was picked; the steps are its own, so the state's own frame is left out.
    const state = { ...host.state(), clip: undefined, t: undefined, step: undefined, fx: id };
    const frames = await shoot(id, steps, job);
    if (!frames || stopped(job)) return null;
    await put({ key: key(id), at: new Date().toISOString(), steps, frames: frames.map(raw), rev: REV, size: [frames[0].width, frames[0].height], state });
    next();
    status.textContent = t("{id}: baseline saved, {n} frames (steps {steps}).", { id: name(id), n: frames.length, steps: steps.join(", ") });
    job?.step();
    draw(steps, frames.map((f) => [f, null, null]));
    table.set([]);
    return frames.length;
  }
  async function against(id: string, job?: Task) {
    select(id);
    const base = await find(id);
    job?.step();
    if (!base) {
      status.textContent = t("{id}: no baseline yet, press Save baseline before you change anything.", { id: name(id) });
      return null;
    }
    if (old(base)) {
      status.textContent = t("{id}: the old baseline of {base} was taken with the earlier frames, so it cannot be compared. Press Save baseline to save it again.", { id: name(id), base: when(base.at) });
      draw(base.steps, base.frames.map((f) => [frameOf(f), null, null]), t("Old baseline"));
      table.set([]);
      return null;
    }
    if (stopped(job)) return null;
    const now = await shoot(id, base.steps, job);
    if (!now || stopped(job)) return null;
    const was = base.frames.map(frameOf);
    const diffs = now.map((f, i) => replay.compare(was[i], f));
    status.textContent = t("{id} against the baseline saved {base}.", { id: name(id), base: when(base.at) });
    draw(base.steps, now.map((f, i) => [was[i], f, diffs[i]]));
    table.set(diffs.map((d, i) => ({ step: base.steps[i], ...d })));
    job?.step();
    return diffs.map((d, i) => ({ step: base.steps[i], ...d }));
  }
  /** "Thêm frame này": the step the move is held at joins its baseline, with its picture. */
  async function addFrame(id: string, job?: Task) {
    select(id);
    const step = host.heldAt(id);
    if (step === null || step < 1) {
      status.textContent = t("Stop {id} at a frame first (Go to frame for a fight move, stop the time bar for a source that scrubs, or a link with step), then press Add this frame.", { id: name(id) });
      return null;
    }
    const base = await find(id);
    if (!base || old(base)) {
      status.textContent = t("{id}: {x}, press Save baseline first.", { id: name(id), x: base ? t("the old baseline cannot take more frames") : t("there is no baseline yet") });
      return null;
    }
    job?.step();
    if (base.steps.includes(step)) {
      status.textContent = t("{id}: the baseline already has step {step}.", { id: name(id), step });
      return base.steps.length;
    }
    const frames = await shoot(id, [step], job);
    if (!frames || stopped(job)) return null;
    const rows = base.steps.map((s, i) => [s, base.frames[i]] as const).concat([[step, raw(frames[0])]]).sort((a, b) => a[0] - b[0]);
    await put({ ...base, steps: rows.map((r) => r[0]), frames: rows.map((r) => r[1]) });
    status.textContent = t("{id}: step {step} is added to the baseline ({n} steps).", { id: name(id), step, n: rows.length });
    draw(rows.map((r) => r[0]), rows.map((r) => [frameOf(r[1]), null, null]));
    table.set([]);
    return rows.length;
  }
  /** A move's baseline as saved: its steps, version, date and size, and whether it is old; null with none. */
  async function info(id: string) {
    const b = await find(id);
    return b ? { key: b.key, steps: b.steps, rev: b.rev ?? 1, at: b.at, size: b.size ?? [b.frames[0]?.width, b.frames[0]?.height], old: old(b), state: b.state ?? null } : null;
  }
  async function twice(id: string, job?: Task) {
    select(id);
    status.textContent = t("Playing {id} twice…", { id: name(id) });
    const r = await host.twice(id, job);
    if (stopped(job) || !r) return null;
    const floor = Math.max(...r.still.map((s) => s.changed));
    status.textContent = t("{id}: the two plays differ in {changed}% of the pixels (a still frame changes by {floor}% on its own): {x}.", { id: name(id), changed: (r.runs.changed * 100).toFixed(2), floor: (floor * 100).toFixed(2), x: r.runs.changed <= 2 * floor + 0.002 ? t("the same") : t("not the same") });
    return r;
  }
  /** Before "Lưu ảnh mốc" over a baseline: a dialog with the old one's date. Yes keeps the old one as the one before. */
  async function overwrite(id: string) {
    const old = await find(id);
    if (!old) return true;
    return new Promise<boolean>((answer) => {
      let said = false;
      const say = (yes: boolean) => {
        said = true;
        d.close();
        answer(yes);
      };
      const d = dialog({
        kind: "alert",
        title: t("Replace the baseline?"),
        description: t("{id} already has a baseline saved {when}. A new one replaces it; the old one is kept as the version before.", { id: name(id), when: when(old.at) }),
        name: "baseline-overwrite",
        className: "lab-overwrite",
        footer: [
          button({ variant: "outline", onClick: () => say(false) }, t("Cancel")),
          button({ variant: "destructive", onClick: () => void put({ ...old, key: key(id) + "|trước" }).then(() => say(true)) }, t("Replace")), // words: name
        ],
        onClose: () => said || answer(false),
      });
      d.open();
    });
  }
  add("compare.save", t("Save baseline"), t("Play the move in fixed steps and save pictures at the hit frames, the marks and evenly spaced steps to its end"), 2, (t) => save(pick.value, t), () => overwrite(pick.value));
  add("compare.against", t("Compare with baseline"), t("Play again and compare with the saved baseline"), 3, (t) => against(pick.value, t));
  add("compare.twice", t("Play twice"), t("Play twice in a row and compare: is the move the same each time?"), 2, (t) => twice(pick.value, t));
  add("compare.addFrame", t("Add this frame"), t("Add the frame the move is stopped at to the baseline"), 2, (t) => addFrame(pick.value, t));

  /** A frame on a canvas of its own size, over the whole of its box. */
  function paint(f: Frame) {
    const c = h("canvas", { class: "pointer-events-none absolute inset-0 block size-full" });
    c.width = f.width;
    c.height = f.height;
    c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(f.data), f.width, f.height), 0, 0);
    return c;
  }
  /** What the view shows: per step its caption, the baseline, now and the difference (made when asked for). */
  let groups: { step: number; caption: string; was: Frame; now: Frame | null; diff: Frame | null }[] = [];
  let at = 0,
    differ = false,
    first = t("Baseline"),
    split = 50;
  /** One step's picture: the baseline left of the divider, now right of it; or the difference; or the baseline alone. */
  function picture(i: number, cls: string) {
    const g = groups[i];
    const tag = (text: string, side: string) => h("span", { class: "pointer-events-none absolute top-2 rounded-pill bg-panel px-2 py-0.5 text-xs text-fg " + side }, text);
    const box = h("div", { class: "relative aspect-video overflow-hidden rounded-lg border border-solid border-line bg-inset focus-within:outline-2 focus-within:outline-focus " + cls, data: { compare: differ && g.now ? "diff" : g.now ? "split" : "one" } });
    if (!g.now) box.append(paint(g.was), tag(first, "left-2"));
    else if (differ) box.append(paint((g.diff ??= diff(g.was, g.now))), tag(t("Differences"), "left-2"));
    else {
      const now = paint(g.now),
        line = h("span", { class: "pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-fill shadow-mark" });
      const move = (v: number) => {
        split = v;
        now.style.clipPath = `inset(0 0 0 ${v}%)`;
        line.style.left = v + "%";
      };
      const bar = slider({ label: t("Divider: the baseline on the left, now on the right"), look: "native", min: 0, max: 100, step: 1, value: split, place: true, say: (v) => v + "%", onInput: move, attrs: { class: "absolute inset-0 m-0 size-full cursor-ew-resize opacity-0", data: { act: "split" } } });
      box.append(paint(g.was), now, line, tag(first, "left-2"), tag(t("Now"), "right-2"), bar.root);
      move(split);
    }
    return box;
  }
  function show(i: number) {
    at = Math.max(0, Math.min(groups.length - 1, i));
    const some = groups.length > 0;
    grid.hidden = view.hidden = !some;
    tools.toggleAttribute("data-alone", !some);
    if (!some) return;
    view.replaceChildren(picture(at, "h-44"));
    for (const [k, b] of [...stepList.children].entries()) pressed(b as HTMLElement, k === at);
    diffB.disabled = !groups[at].now;
    pressed(diffB, differ && !diffB.disabled);
  }
  /** The steps of a baseline, with now beside each when there is one. Opens on the step that changed most. */
  function draw(steps: number[], rows: [Frame, Frame | null, Difference | null][], name = t("Baseline")) {
    first = name;
    groups = rows.map(([was, now, d], i) => ({ step: steps[i], caption: t("Step {steps}{x}", { steps: steps[i], x: d ? t(" · {measure} different", { measure: measure(d.changed * 100, 1, "%") }) : "" }), was, now, diff: null }));
    const most = rows.reduce((best, [, , d], i) => ((d?.changed ?? 0) > (rows[best][2]?.changed ?? 0) ? i : best), 0);
    stepList.replaceChildren(
      ...rows.map(([, , d], i) =>
        button(
          { variant: "bare", cmd: "compare.step", args: i, attrs: { class: STEP, data: { step: steps[i] } } },
          h("span", null, t("Step {steps}", { steps: steps[i] })),
          h("small", { class: d && d.changed > SAME ? "text-xs text-danger" : "text-xs text-dim" }, d ? (d.changed > SAME ? t("{measure} different", { measure: measure(d.changed * 100, 1, "%") }) : t("same")) : measure(steps[i] / 60, 2, "s")),
        ),
      ),
    );
    numbers.hidden = !rows.some((x) => x[2]);
    show(most);
  }
  commands.add(
    { id: "compare.step", title: t("See a step in Compare"), group: t("Compare"), enabled: () => groups.length > 0, why: () => t("there are no pictures yet"), run: (i) => show(typeof i === "number" ? i : at + 1 < groups.length ? at + 1 : 0) },
    {
      id: "compare.diff",
      title: t("See the differences between the baseline and now"),
      group: t("Compare"),
      enabled: () => !!groups[at]?.now,
      why: () => t("not compared with a baseline yet"),
      run() {
        differ = !differ;
        show(at);
      },
    },
    {
      id: "compare.zoom",
      title: t("Enlarge the step on view in Compare"),
      group: t("Compare"),
      enabled: () => groups.length > 0,
      why: () => t("there are no pictures yet"),
      run() {
        if (!groups.length) return false;
        // Wide as the window lets it, and never taller than it.
        dialog({ title: groups[at].caption, name: "compare-zoom", className: "lab-zoom", body: picture(at, "mx-auto w-[min(88vw,calc((100vh-10rem)*16/9),1280px)]") }).open();
        return true;
      },
    },
  );
  function diff(a: Frame, b: Frame): Frame {
    const out = new Uint8ClampedArray(a.data.length);
    for (let i = 0; i < out.length; i += 4) {
      const d = (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2])) * 4 / 3;
      out[i] = d;
      out[i + 1] = d * 0.3;
      out[i + 2] = d * 0.2;
      out[i + 3] = 255;
    }
    return { width: a.width, height: a.height, data: out };
  }
  // The item's entries, when the section opens or the item changes while it shows (a store effect, no polling).
  effect(() => {
    if (!shown()) return;
    stage();
    entries();
  });

  return { save, against, twice, addFrame, info, rev: REV };
}
