// The studio's before/after view (plan C3): keep a move's pictures at a few fixed steps as a baseline, then play it
// again after a change and see baseline, now and the difference side by side. Runs in fixed steps (src/studio/replay.ts),
// so the same frame is compared. Baselines stay in this browser (IndexedDB), raw pixels, no compression noise.
// Plan: STUDIO_PLAN.md, post-plan loop.
import "./lab.css";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { effect, type Read } from "./ui/store";
import { startTask, type Task } from "./ui/tasks";
import { lockWhileBusy } from "./ui/progress";
import type { Difference, Frame } from "./replay";

const DB = "studio-baselines",
  STORE = "frames";
const STEPS = [15, 30, 45, 60],
  REST = 1500;

interface Replay {
  captureMany(start: () => void, steps: number[]): Promise<Frame[]>;
  compare(a: Frame, b: Frame): Difference;
}
interface CompareHost {
  /** The entries of the item on stage. */
  entries(): { id: string; name: string }[];
  item(): string;
  /** Play one from the stance every entry starts from. */
  run(id: string): void;
  /** Play it twice and compare (src/studio/studio.ts). */
  twice(id: string, t?: Task): Promise<{ runs: Difference; still: Difference[] } | null>;
}
interface Baseline {
  key: string;
  at: string;
  steps: number[];
  frames: { width: number; height: number; data: ArrayBuffer }[];
}

function open(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "key" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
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

/** `shown`: the drawer section is on screen; `stage`: the item on stage changed (src/studio/studio.ts). */
export function studioCompare(pane: HTMLElement, shown: Read<boolean>, stage: Read<string>, replay: Replay, host: CompareHost) {
  const head = h("div", { class: "chips" });
  const pick = h("select");
  const status = h("p", { class: "st-soon" });
  const grid = h("div", { class: "lab-compare" });
  pane.append(h("div", { class: "lab-row lab-body" }, pick), head, status, grid);
  const key = (id: string) => `${host.item()}|${id}|${STEPS.join(",")}`;
  let busy = false;
  /** A button in the head, as a command (Studio v2 L1): one run at a time, on the picked move, as a task of `total`
   *  items (Studio v2 L3b: a bar with "Dừng", checked between the items). */
  const add = (id: string, text: string, title: string, total: number, act: (t: Task) => Promise<unknown>) => {
    commands.add({
      id,
      title,
      group: "So sánh",
      run() {
        if (busy || !pick.value) return;
        busy = true;
        const t = startTask(text, total);
        return act(t)
          .catch((e) => (status.textContent = String(e)))
          .finally(() => {
            busy = false;
            t.end();
          });
      },
    });
    const b = button({ variant: "bare", cmd: id, attrs: { title } }, text);
    lockWhileBusy(b);
    head.append(b);
  };
  /** A stop between two items: says so and ends the job. */
  const stopped = (t?: Task) => {
    if (t?.signal.aborted) status.textContent = "Đã dừng.";
    return !!t?.signal.aborted;
  };

  function entries() {
    const list = host.entries(),
      was = pick.value;
    if (pick.options.length !== list.length || [...pick.options].some((o, i) => o.value !== list[i]?.id))
      pick.replaceChildren(...list.map((e) => new Option(e.name, e.id)));
    if (list.some((e) => e.id === was)) pick.value = was;
  }
  const name = (id: string) => host.entries().find((e) => e.id === id)?.name ?? id;
  /** Show the move in the picker: a call from a script names its own. */
  function select(id: string) {
    entries();
    if ([...pick.options].some((o) => o.value === id)) pick.value = id;
  }
  /** From rest, as the two runs of "Phát hai lần": a run never starts inside the tail of the last one. */
  async function shoot(id: string, t?: Task) {
    select(id);
    status.textContent = `Đang phát ${name(id)}…`;
    await new Promise((r) => setTimeout(r, REST));
    if (stopped(t)) return null;
    const frames = await replay.captureMany(() => host.run(id), STEPS);
    t?.step();
    return frames;
  }

  async function save(id: string, t?: Task) {
    const frames = await shoot(id, t);
    if (!frames || stopped(t)) return null;
    await put({ key: key(id), at: new Date().toISOString(), steps: STEPS, frames: frames.map((f) => ({ width: f.width, height: f.height, data: f.data.slice().buffer })) });
    status.textContent = `${name(id)}: đã lưu mốc, ${frames.length} khung (bước ${STEPS.join(", ")}).`;
    t?.step();
    draw(frames.map((f) => [f, null, null]));
    return frames.length;
  }
  async function against(id: string, t?: Task) {
    const base = await get(key(id));
    t?.step();
    if (!base) {
      status.textContent = `${name(id)}: chưa có mốc, bấm Lưu mốc trước khi sửa.`;
      return null;
    }
    if (stopped(t)) return null;
    const now = await shoot(id, t);
    if (!now || stopped(t)) return null;
    const old = base.frames.map((f) => ({ width: f.width, height: f.height, data: new Uint8ClampedArray(f.data) }));
    const diffs = now.map((f, i) => replay.compare(old[i], f));
    status.textContent = `${name(id)} so với mốc lúc ${new Date(base.at).toLocaleString("vi-VN")}: ` + diffs.map((d, i) => `bước ${STEPS[i]} ${(d.changed * 100).toFixed(1)}%`).join(" · ");
    draw(now.map((f, i) => [old[i], f, diffs[i]]));
    t?.step();
    return diffs.map((d, i) => ({ step: STEPS[i], ...d }));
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
  add("compare.save", "Lưu mốc", "Phát chiêu theo bước cố định và lưu ảnh ở bước 15, 30, 45, 60 làm mốc", 2, (t) => save(pick.value, t));
  add("compare.against", "So với mốc", "Phát lại và so với mốc đã lưu", 3, (t) => against(pick.value, t));
  add("compare.twice", "Phát hai lần", "Phát hai lần liền và so: chiêu có giống nhau mỗi lần không", 2, (t) => twice(pick.value, t));

  /** One row per step: baseline, now, and the difference (four times brighter). */
  function draw(rows: [Frame, Frame | null, Difference | null][]) {
    grid.replaceChildren();
    rows.forEach(([a, b, d], i) => {
      grid.append(h("small", null, `Bước ${STEPS[i]}${d ? ` · ${(d.changed * 100).toFixed(1)}%` : ""}`));
      for (const f of [a, b, b ? diff(a, b) : null]) {
        const c = h("canvas", { class: "lab-thumb" });
        if (f) {
          c.width = f.width;
          c.height = f.height;
          c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(f.data), f.width, f.height), 0, 0);
        }
        grid.append(c);
      }
    });
  }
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

  return { save, against, twice, steps: STEPS };
}
