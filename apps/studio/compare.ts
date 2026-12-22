// The studio's before/after view (plan C3): keep a move's pictures at a few fixed steps as a baseline, then play it
// again after a change and see baseline, now and the difference side by side. Runs in fixed steps (apps/studio/replay.ts),
// so the same frame is compared. Baselines stay in this browser (IndexedDB), raw pixels, no compression noise.
// See docs/studio/guide.md.
// Studio v2 L6: "Lưu mốc" on a move that has a baseline asks first, in a dialog that gives the old one's date (an
// overwrite is the one thing the history cannot take back); "Ghi đè" keeps the old one as "<key>|trước", "Hủy" leaves
// it untouched. A script's compare.save() still saves at once.
// Studio v2 L7: a baseline keeps the Studio's state (apps/studio/state.ts), its steps, the picture size, its date and the
// version of the 16:9 frame (`rev`, apps/studio/replay.ts). The steps come from the move itself: the frames where it
// hits and its marks, and steps spaced evenly to its end (host.plan scouts it once in fixed steps), in place of the old
// fixed 15, 30, 45, 60. "Thêm frame này" adds the frame the move is held at. A baseline of another `rev` (all those
// saved before L7) is shown as old, with its date, and is not compared.
// U2.2: the entries are every effect source of the item, grouped: its game moves and the pure or resim sources (HIYUKI's
// takes, the frame-contract sample; apps/studio/vfx/sources.ts). A source is played from its first frame on the bar, its
// steps are its marks and its length, and "Thêm frame này" takes the frame the stopped bar stands at.
import "./lab.css";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { effect, type Read } from "./ui/store";
import { job, startTask, type Task } from "./ui/tasks";
import { lockWhileBusy } from "./ui/progress";
import { dialog } from "./ui/dialog";
import { dataTable, measure } from "./ui/table";
import { selectField } from "./ui/field";
import { REV, type Difference, type Frame } from "./replay";
import type { StudioState } from "./state";
import { adoptDatabase, projectDatabase } from "./project/storage";

// One database per project (apps/studio/project/storage.ts); tools/studio/golden.mjs reads it by the same name.
const DB = projectDatabase("baselines"),
  STORE = "frames";
// The steps baselines had before L7, in their key.
const OLD_STEPS = [15, 30, 45, 60],
  // U2.2: the picker's empty state and the reason its commands are off.
  NOTHING = "Mục này không có chiêu hay nguồn hiệu ứng để so",
  REST = 1500,
  // Under this share of pixels changed, a step is the same as its baseline (tests/studio-lab.mjs, part compare).
  SAME = 0.02;

interface Replay {
  captureMany(start: () => void, steps: number[]): Promise<Frame[]>;
  compare(a: Frame, b: Frame): Difference;
}
interface CompareHost {
  /** The entries of the item on stage; `group` heads them in the picker (U2.2). */
  entries(): { id: string; name: string; group?: string }[];
  item(): string;
  /** Play one from the stance every entry starts from. */
  run(id: string): void;
  /** Before the runs: the fight loaded, a source warmed and on the bar (U2.2). */
  ready?(id: string): Promise<unknown>;
  /** Play it twice and compare (apps/studio/studio.ts). */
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
  await (adopted ??= adoptDatabase("baselines", STORE, db).catch((e) => console.warn("Chưa nhận được mốc cũ:", e)));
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
  const head = h("div", { class: "chips" });
  const pickField = selectField({ label: "Nguồn hiệu ứng", class: "ui-numfield lab-body", options: [] });
  const pick = pickField.select;
  const status = h("p", { class: "st-soon" });
  // Studio v2 L5: the steps in one row that scrolls sideways inside the dock, each picture 160 x 90 or more and a
  // button that opens it large; then a table of what changed at each step (apps/studio/ui/table.ts).
  const grid = h("div", { class: "lab-compare" });
  const table = dataTable<{ step: number; changed: number; mean: number }>({
    id: "compare",
    label: "Khác biệt so với mốc theo bước",
    class: "lab-table",
    empty: "Chưa so. Bấm Lưu mốc, sửa, rồi So với mốc.",
    columns: [
      { id: "step", label: "Bước", title: "Bước cố định 1/60 s từ lúc chiêu bắt đầu", num: true, value: (r) => r.step, cell: (r) => String(r.step) },
      { id: "t", label: "Thời điểm", title: "Giây từ lúc chiêu bắt đầu", num: true, value: (r) => r.step, cell: (r) => measure(r.step / 60, 2, "s") },
      { id: "changed", label: "Điểm ảnh đổi", title: "Phần điểm ảnh khác mốc hơn 8/255 ở một kênh, %", num: true, value: (r) => r.changed, cell: (r) => measure(r.changed * 100, 1, "%") },
      { id: "mean", label: "Lệch trung bình", title: "Độ lệch trung bình trên mọi kênh, 0 đến 255", num: true, value: (r) => r.mean, cell: (r) => r.mean.toFixed(2) },
    ],
    flag: (r) => (r.changed > SAME ? `khác mốc ${measure(r.changed * 100, 1, "%")}` : null),
  });
  pane.append(pickField.root, head, status, grid, table.root);
  const key = (id: string) => `${host.item()}|${id}|r${REV}`;
  /** The baseline of a move: this version's, else one saved before L7 (old: shown, not compared). */
  const find = async (id: string) => (await get(key(id))) ?? (await get(`${host.item()}|${id}|${OLD_STEPS.join(",")}`));
  const old = (b: Baseline) => b.rev !== REV;
  const when = (b: Baseline) => new Date(b.at).toLocaleString("vi-VN");
  let busy = false;
  /** A button in the head, as a command (Studio v2 L1): one run at a time, on the picked move, as a task of `total`
   *  items (Studio v2 L3b: a bar with "Dừng", checked between the items). */
  const add = (id: string, text: string, title: string, total: number, act: (t: Task) => Promise<unknown>, ask?: () => Promise<boolean>) => {
    // U1.4: exclusive jobs (they play the move): off while another runs.
    commands.add(job({
      id,
      title,
      group: "So sánh",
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
    const b = button({ variant: "bare", cmd: id, attrs: { title } }, text);
    lockWhileBusy(b);
    head.append(b);
    buttons.push(b);
  };
  const buttons: HTMLButtonElement[] = [];
  /** A stop between two items: says so and ends the job. */
  const stopped = (t?: Task) => {
    if (t?.signal.aborted) status.textContent = "Đã dừng.";
    return !!t?.signal.aborted;
  };

  function entries() {
    const list = host.entries(),
      was = pick.value;
    if (pick.options.length !== list.length || [...pick.options].some((o, i) => o.value !== list[i]?.id)) {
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
      else if (status.textContent === NOTHING + ".") status.textContent = "";
    }
    if (list.some((e) => e.id === was)) pick.value = was;
  }
  const name = (id: string) => host.entries().find((e) => e.id === id)?.name ?? id;
  /** Show the move in the picker: a call from a script names its own. */
  function select(id: string) {
    entries();
    if ([...pick.options].some((o) => o.value === id)) pick.value = id;
  }
  const rest = (t?: Task) => new Promise((r) => setTimeout(r, REST)).then(() => !stopped(t));
  /** From rest, as the two runs of "Phát hai lần": a run never starts inside the tail of the last one. */
  async function shoot(id: string, steps: number[], t?: Task) {
    select(id);
    status.textContent = `Đang phát ${name(id)}…`;
    await host.ready?.(id);
    if (!(await rest(t))) return null;
    const frames = await replay.captureMany(() => host.run(id), steps);
    t?.step();
    return frames;
  }
  const raw = (f: Frame) => ({ width: f.width, height: f.height, data: f.data.slice().buffer });
  const frameOf = (f: Baseline["frames"][number]): Frame => ({ width: f.width, height: f.height, data: new Uint8ClampedArray(f.data) });

  async function save(id: string, t?: Task) {
    select(id);
    status.textContent = `Đang tìm các frame của ${name(id)}…`;
    if (!(await rest(t))) return null;
    const steps = await host.plan(id);
    if (stopped(t)) return null;
    // The state as the move was picked; the steps are its own, so the state's own frame is left out.
    const state = { ...host.state(), clip: undefined, t: undefined, step: undefined, fx: id };
    const frames = await shoot(id, steps, t);
    if (!frames || stopped(t)) return null;
    await put({ key: key(id), at: new Date().toISOString(), steps, frames: frames.map(raw), rev: REV, size: [frames[0].width, frames[0].height], state });
    status.textContent = `${name(id)}: đã lưu mốc, ${frames.length} khung (bước ${steps.join(", ")}).`;
    t?.step();
    draw(steps, frames.map((f) => [f, null, null]));
    table.set([]);
    return frames.length;
  }
  async function against(id: string, t?: Task) {
    select(id);
    const base = await find(id);
    t?.step();
    if (!base) {
      status.textContent = `${name(id)}: chưa có mốc, bấm Lưu mốc trước khi sửa.`;
      return null;
    }
    if (old(base)) {
      status.textContent = `${name(id)}: mốc cũ lưu lúc ${when(base)}, chụp theo khung trước đây nên không so được. Bấm Lưu mốc để lưu lại.`;
      draw(base.steps, base.frames.map((f) => [frameOf(f), null, null]), "Mốc cũ");
      table.set([]);
      return null;
    }
    if (stopped(t)) return null;
    const now = await shoot(id, base.steps, t);
    if (!now || stopped(t)) return null;
    const was = base.frames.map(frameOf);
    const diffs = now.map((f, i) => replay.compare(was[i], f));
    status.textContent = `${name(id)} so với mốc lưu lúc ${when(base)}.`;
    draw(base.steps, now.map((f, i) => [was[i], f, diffs[i]]));
    table.set(diffs.map((d, i) => ({ step: base.steps[i], ...d })));
    t?.step();
    return diffs.map((d, i) => ({ step: base.steps[i], ...d }));
  }
  /** "Thêm frame này": the step the move is held at joins its baseline, with its picture. */
  async function addFrame(id: string, t?: Task) {
    select(id);
    const step = host.heldAt(id);
    if (step === null || step < 1) {
      status.textContent = `Dừng ${name(id)} ở một frame trước (Về khung với chiêu trận đấu, dừng thanh thời gian với nguồn tua được, hoặc một liên kết có step), rồi bấm Thêm frame này.`;
      return null;
    }
    const base = await find(id);
    if (!base || old(base)) {
      status.textContent = `${name(id)}: ${base ? "mốc cũ không thêm được frame" : "chưa có mốc"}, bấm Lưu mốc trước.`;
      return null;
    }
    t?.step();
    if (base.steps.includes(step)) {
      status.textContent = `${name(id)}: mốc đã có bước ${step}.`;
      return base.steps.length;
    }
    const frames = await shoot(id, [step], t);
    if (!frames || stopped(t)) return null;
    const rows = base.steps.map((s, i) => [s, base.frames[i]] as const).concat([[step, raw(frames[0])]]).sort((a, b) => a[0] - b[0]);
    await put({ ...base, steps: rows.map((r) => r[0]), frames: rows.map((r) => r[1]) });
    status.textContent = `${name(id)}: đã thêm bước ${step} vào mốc (${rows.length} bước).`;
    draw(rows.map((r) => r[0]), rows.map((r) => [frameOf(r[1]), null, null]));
    table.set([]);
    return rows.length;
  }
  /** A move's baseline as saved: its steps, version, date and size, and whether it is old; null with none. */
  async function info(id: string) {
    const b = await find(id);
    return b ? { key: b.key, steps: b.steps, rev: b.rev ?? 1, at: b.at, size: b.size ?? [b.frames[0]?.width, b.frames[0]?.height], old: old(b), state: b.state ?? null } : null;
  }
  async function twice(id: string, t?: Task) {
    select(id);
    status.textContent = `Đang phát ${name(id)} hai lần…`;
    const r = await host.twice(id, t);
    if (stopped(t) || !r) return null;
    const floor = Math.max(...r.still.map((s) => s.changed));
    status.textContent = `${name(id)}: hai lần phát khác nhau ${(r.runs.changed * 100).toFixed(2)}% điểm ảnh (khung đứng yên tự đổi ${(floor * 100).toFixed(2)}%): ${r.runs.changed <= 2 * floor + 0.002 ? "giống nhau" : "không giống nhau"}.`;
    return r;
  }
  /** Before "Lưu mốc" over a baseline: a dialog with the old one's date. Yes keeps the old one as the one before. */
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
      const when = new Date(old.at).toLocaleString("vi-VN");
      const d = dialog({
        kind: "alert",
        title: "Ghi đè mốc?",
        description: `${name(id)} đã có mốc lưu lúc ${when}. Lưu mốc mới sẽ thay mốc đó; mốc cũ được giữ lại làm mốc trước.`,
        className: "lab-overwrite",
        footer: [
          button({ variant: "outline", onClick: () => say(false) }, "Hủy"),
          button({ variant: "destructive", onClick: () => void put({ ...old, key: key(id) + "|trước" }).then(() => say(true)) }, "Ghi đè"),
        ],
        onClose: () => said || answer(false),
      });
      d.open();
    });
  }
  add("compare.save", "Lưu mốc", "Phát chiêu theo bước cố định và lưu ảnh ở các frame trúng đòn, các mốc và các bước cách đều tới hết chiêu", 2, (t) => save(pick.value, t), () => overwrite(pick.value));
  add("compare.against", "So với mốc", "Phát lại và so với mốc đã lưu", 3, (t) => against(pick.value, t));
  add("compare.twice", "Phát hai lần", "Phát hai lần liền và so: chiêu có giống nhau mỗi lần không", 2, (t) => twice(pick.value, t));
  add("compare.addFrame", "Thêm frame này", "Thêm vào mốc frame mà chiêu đang dừng ở đó", 2, (t) => addFrame(pick.value, t));

  /** A frame on a canvas of its own size. */
  function paint(f: Frame, cls: string) {
    const c = h("canvas", { class: cls });
    c.width = f.width;
    c.height = f.height;
    c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(f.data), f.width, f.height), 0, 0);
    return c;
  }
  let KIND = ["Mốc", "Bây giờ", "Khác (sáng gấp 4)"];
  // What the row shows, for the large view: per step its caption and its pictures.
  let groups: { caption: string; frames: Frame[] }[] = [];
  /** One group per step, in a row: baseline, now, and the difference (four times brighter); any number of steps. */
  function draw(steps: number[], rows: [Frame, Frame | null, Difference | null][], first = "Mốc") {
    KIND = [first, "Bây giờ", "Khác (sáng gấp 4)"];
    groups = rows.map(([a, b, d], i) => ({
      caption: `Bước ${steps[i] ?? i + 1}${d ? ` · ${measure(d.changed * 100, 1, "%")}` : ""}`,
      frames: b ? [a, b, diff(a, b)] : [a],
    }));
    grid.replaceChildren(
      ...groups.map((s, i) =>
        h(
          "figure",
          { class: "lab-step" },
          h("figcaption", null, s.caption),
          h(
            "div",
            { class: "lab-shots" },
            s.frames.map((f, k) =>
              button({ variant: "bare", cmd: "compare.zoom", args: [i, k], attrs: { class: "lab-shot", title: `${s.caption} · ${KIND[k]}: bấm để phóng to` } }, paint(f, "lab-thumb"), h("span", null, KIND[k])),
            ),
          ),
        ),
      ),
    );
  }
  commands.add({
    id: "compare.zoom",
    title: "Phóng to một ảnh So sánh",
    group: "So sánh",
    run(args) {
      const [i, k] = args as [number, number];
      const s = groups[i],
        f = s?.frames[k];
      if (!f) return false;
      dialog({ title: `${s.caption} · ${KIND[k]}`, className: "lab-zoom", body: paint(f, "lab-big") }).open();
      return true;
    },
  });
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
