// Additional rows inside the timeline's own grid. All bars share its ruler and playhead.
import { firstTick, lastTick, tickAt, type Pin } from "../../../packages/animation/edit";
import { t } from "../lang";
import { button } from "../ui/button";
import { fire } from "../ui/commands";
import { h } from "../ui/dom";
import { drag, dragging } from "../ui/gesture";
import { limbs } from "./fields";
import type { Pose } from "./pose";
import type { Gestures } from "./viewport";

export function drawLanes(root: HTMLElement, pose: Pose, gesture: Gestures) {
  const end = lastTick(pose.edit);
  const percent = (f: number) => Math.min(100, f * 100 / end) + "%";
  const rows: HTMLElement[] = [];
  const lane = (label: string) => {
    const track = h("div", { class: "ui-lane-track" });
    rows.push(h("div", { class: "ui-lane", role: "group", "aria-label": label },
      h("span", { class: "ui-lane-label truncate", title: label }, label), track));
    return track;
  };
  const changeRange = (event: PointerEvent, p: Pin, track: HTMLElement, bar: HTMLElement, edge: number) => {
    if (dragging() || event.button || !gesture.valid()) return;
    event.stopPropagation();
    const start = firstTick(p.start), stop = firstTick(p.end), box = track.getBoundingClientRect();
    let lo = start, hi = stop, changed = false;
    const draw = () => {
      bar.style.left = percent(lo);
      bar.style.width = percent(hi - lo);
    };
    gesture.begin();
    drag(event.currentTarget as HTMLElement, event, {
      move(e) {
        const dx = Math.round((e.clientX - event.clientX) / box.width * end);
        const shift = Math.max(-start, Math.min(end + 1 - stop, dx));
        lo = edge === -1 ? Math.max(0, Math.min(stop - 1, start + dx)) : edge === 0 ? start + shift : start;
        hi = edge === 1 ? Math.max(start + 1, Math.min(end + 1, stop + dx)) : edge === 0 ? stop + shift : stop;
        draw();
        changed = (lo !== start || hi !== stop) && gesture.sample({ op: "pinRange", id: p.id, range: [lo, hi] });
      },
      end() {
        if (changed) gesture.finish(true);
        return changed;
      },
      cancel() { lo = start; hi = stop; draw(); gesture.finish(false); },
    });
  };
  const add = (track: HTMLElement, pin: Pin) => {
    const start = firstTick(pin.start), stop = firstTick(pin.end);
    const bar = h("div", { class: "absolute inset-y-0 z-2 flex min-w-3 overflow-hidden rounded-sm bg-tint shadow-mark", data: { pin: pin.id },
      style: { left: percent(start), width: percent(stop - start) } });
    for (const edge of [-1, 0, 1]) {
      const label = edge === -1 ? t("First frame") : edge ? t("First unlocked frame") : t("Move pin");
      bar.append(button({ variant: "bare", label: t("{label} · {bone} · {a}–{b}", { label, bone: limbs[pin.bone], a: start, b: stop - 1 }),
        cmd: "edit.change", args: { op: "goPin", id: pin.id }, attrs: {
          title: label, class: edge ? "w-1.5 shrink-0 touch-none cursor-ew-resize bg-fill" : "min-w-0 flex-1 touch-none cursor-grab overflow-hidden text-xs whitespace-nowrap text-fg",
          data: { edge }, on: { pointerdown: (e: PointerEvent) => changeRange(e, pin, track, bar, edge) },
        } }, edge ? "" : stop - start > end / 12 ? `${start}–${stop - 1}` : "·"));
    }
    track.append(bar);
  };
  for (const bone of new Set(pose.edit.pins.map((p) => p.bone))) {
    const row = lane(limbs[bone]);
    for (const p of pose.edit.pins) if (p.bone === bone) add(row, p);
  }

  if (pose.edit.grips.length) {
    const row = lane(t("Sword grip"));
    for (const g of pose.edit.grips) {
      const frame = tickAt(g.time);
      const name = g.hand === "away" ? t("Hide") : limbs[`${g.hand}Hand`];
      const label = name + " · " + t("Frame {n}", { n: frame });
      row.append(button({ variant: "bare", cmd: "edit.change", args: { op: "goGrip", frame }, label,
        attrs: { title: label, class: "absolute top-1/2 z-3 size-3! min-w-0! -translate-x-1/2 -translate-y-1/2 rounded-full bg-fill p-0!",
          style: { left: percent(frame) } } }));
    }
  }

  const layer = pose.edit.layers[pose.layer], keys = lane(t("Keys"));
  const fromX = (x: number) => {
    const r = keys.getBoundingClientRect();
    return Math.max(0, Math.min(end, Math.round((x - r.left) * end / r.width)));
  };
  const band = h("div", { class: "absolute inset-y-0 bg-tint shadow-mark", hidden: !pose.selection });
  const box = (from: number, to: number) => {
    band.hidden = false;
    band.style.left = percent(Math.min(from, to));
    band.style.width = percent(Math.abs(to - from) + 1);
  };
  if (pose.selection) box(pose.selection.from, pose.selection.to);
  const region = h("div", { class: "absolute inset-0 z-2 touch-none cursor-crosshair", data: { hook: "edit-box" },
    title: t("Drag across keys to select a range. Shift includes all bones.") }, band);
  region.addEventListener("pointerdown", (e) => {
    if (e.button || dragging() || !gesture.valid()) return;
    e.stopPropagation();
    const from = fromX(e.clientX);
    let to = from;
    drag(region, e, {
      move(event) { box(from, to = fromX(event.clientX)); },
      end() {
        void fire("edit.change", { op: "select", range: [Math.min(from, to), Math.max(from, to)], value: e.shiftKey });
        return true;
      },
      cancel() {
        if (pose.selection) box(pose.selection.from, pose.selection.to);
        else band.hidden = true;
      },
    });
  });
  keys.append(region);
  const ticks = new Set(layer?.keys.filter((k) => k.bone === pose.bone || pose.selection?.all).map((k) => tickAt(k.time)));
  for (const i of ticks) {
    const key = button({ variant: "bare", cmd: "edit.change", args: { op: "seek", frame: i }, label: t("Key at frame {n}", { n: i }),
      attrs: { class: "absolute top-1/2 z-3 size-3! min-w-0! p-0! -translate-x-1/2 -translate-y-1/2 rotate-45 touch-none cursor-grab rounded-xs bg-fill",
        data: { keyFrame: i }, style: { left: percent(i) } } });
    key.addEventListener("pointerdown", (e) => {
      if (e.button || dragging() || !gesture.valid()) return;
      e.stopPropagation();
      const previous = pose.selection;
      if (!previous || i < previous.from || i > previous.to) pose.selection = { from: i, to: i, all: false };
      let changed = false;
      gesture.begin();
      drag(key, e, {
        move(event) {
          const to = fromX(event.clientX);
          key.style.left = percent(to);
          changed = to !== i && gesture.sample({ op: "move", value: to - i });
        },
        end() {
          if (changed) gesture.finish(true);
          return changed;
        },
        cancel() { pose.selection = previous; key.style.left = percent(i); gesture.finish(false); },
      });
    });
    keys.append(key);
  }
  root.replaceChildren(...rows);
  root.hidden = false;
}
