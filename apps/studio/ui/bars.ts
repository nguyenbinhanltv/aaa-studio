// What is laid on the clip, as rows under the timeline's ruler (apps/studio/ui/lanes.ts): a row each, with a bar from the
// frame it begins at to its end. A bar is a slider: a drag moves its start, and so do ← → (Shift: ten frames), Home and
// End; Enter or a double click opens its settings, Delete takes it out, and a click goes to its first frame. A drag given
// up (gesture.ts), or one that ends where it began, leaves the start and the history as they were.
import { t } from "../lang";
import { h, keyed } from "./dom";
import { startDrag } from "./gesture";
import { history, type Gesture } from "./history";
import { measure } from "./table";

export interface Bar {
  id: string;
  label: string;
  /** The frame of the clip it begins at, and how many frames it lasts. */
  frame: number;
  frames: number;
  /** Why it stays where it is; empty for one that can be moved. */
  fixed: string;
}
export interface BarHost {
  /** What they are, for the look and the tests. */
  kind: string;
  /** Those on the clip on the bar; a new list when one is another. */
  list(): readonly Bar[];
  move(id: string, frame: number): void;
  /** The key press is over: the next one is another step to undo. */
  settled(): void;
  open(id: string): void;
  remove(id: string): void;
  /** Why nothing here can be changed; empty when it can. */
  locked(): string;
}

export function barRows(host: BarHost, o: { fps(): number; frames(): number; seek(frame: number): void; /** No bar is left. */ leave(): void }) {
  const root = h("div", { data: { hook: "bars", kind: host.kind }, class: "ui-bars" });
  const now = new Map<string, Bar>();
  const held = (b: Bar) => host.locked() || b.fixed;
  /** A drag sends many moves between two pictures: only the last one counts. */
  let want: { id: string; frame: number } | null = null;
  /** The steps of the drag that runs. */
  let step: Gesture | null = null;
  function flush() {
    const w = want;
    want = null;
    if (!w || now.get(w.id)?.frame === w.frame) return;
    const go = () => host.move(w.id, w.frame);
    if (step) step.change(go);
    else go();
    // At once: the next key may come before the next picture, and counts from here.
    draw();
  }
  function move(b: Bar, frame: number) {
    if (!want) requestAnimationFrame(flush);
    want = { id: b.id, frame: Math.max(0, Math.min(o.frames() - 1, frame)) };
  }
  function remove(b: Bar) {
    if (host.locked()) return;
    const ids = [...now.keys()],
      at = ids.indexOf(b.id),
      next = ids[at + 1] ?? ids[at - 1];
    host.remove(b.id);
    draw();
    const to = next && root.querySelector<HTMLElement>(`[data-bar="${next}"]`);
    if (to) to.focus();
    else o.leave();
  }
  function make(first: Bar) {
    const { id } = first,
      bar = () => now.get(id)!;
    const el = h("div", {
      class: "ui-bar",
      role: "slider",
      tabindex: 0,
      data: { hook: "bar", bar: id },
      "aria-valuemin": 0,
      on: {
        pointerdown(e: PointerEvent) {
          if (e.button) return;
          const x = e.clientX,
            from = bar().frame,
            px = (el.parentElement!.clientWidth - 12) / o.frames();
          let on = false;
          const back = () => {
            want = null;
            step?.cancel();
            step = null;
            draw();
          };
          startDrag(e, {
            move(e) {
              const b = now.get(id);
              if (!b || held(b)) return;
              // A click that shakes a little is still a click.
              if (!on && (on = Math.abs(e.clientX - x) > 3)) step = history.begin();
              if (on) move(b, from + Math.round((e.clientX - x) / px));
            },
            end() {
              if (!on) return o.seek(from);
              flush();
              if (now.get(id)?.frame === from) return back();
              step?.end();
              step = null;
            },
            cancel: back,
          });
        },
        dblclick: () => host.open(id),
        keydown(e: KeyboardEvent) {
          if (e.ctrlKey || e.altKey || e.metaKey) return;
          const b = bar(),
            by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
          if (e.key === "Enter") host.open(id);
          else if (e.key === "Delete" || e.key === "Backspace") remove(b);
          else if (by || e.key === "Home" || e.key === "End") {
            if (!held(b)) move(b, by ? (want?.frame ?? b.frame) + by * (e.shiftKey ? 10 : 1) : e.key === "Home" ? 0 : Infinity);
          } else return;
          e.preventDefault();
        },
        keyup: () => (flush(), host.settled()),
      },
    });
    const row = h("div", { class: "ui-lane", data: { hook: "bar-lane" } }, h("span", { class: "ui-lane-label" }, h("i", { class: "ui-lane-key", data: { kind: host.kind } }), h("span", { class: "truncate" })), h("div", { class: "ui-lane-track" }, el));
    update(row, first);
    return row;
  }
  function update(row: HTMLElement, b: Bar) {
    const [name, el] = [row.querySelector<HTMLElement>(".truncate")!, row.querySelector<HTMLElement>(".ui-bar")!],
      all = o.frames(),
      why = held(b),
      at = t("frame {n}", { n: b.frame });
    name.textContent = name.title = b.label;
    el.textContent = String(b.frame);
    el.style.setProperty("--at", String(b.frame / all));
    el.style.setProperty("--long", String(Math.max(0, Math.min(b.frames, all - b.frame)) / all));
    el.setAttribute("aria-label", t("{label} starts at", { label: b.label }));
    el.setAttribute("aria-valuemax", String(all - 1));
    el.setAttribute("aria-valuenow", String(b.frame));
    el.setAttribute("aria-valuetext", `${at}, ${measure(b.frame / o.fps(), 2, "s")}`);
    el.setAttribute("aria-readonly", String(!!why));
    el.title = `${b.label} · ${at}` + (why ? ` · ${why}` : "");
  }
  function draw() {
    const list = host.list();
    now.clear();
    for (const b of list) now.set(b.id, b);
    keyed(root, list, (b) => b.id, make, update);
    root.hidden = !list.length;
  }
  return {
    root,
    draw,
    get count() {
      return now.size;
    },
  };
}
