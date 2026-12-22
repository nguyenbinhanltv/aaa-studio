// Studio v2 L3a: Resizable panels (behaviour after react-resizable-panels, MIT), keyed as the WAI-ARIA
// window splitter pattern (LICENSES/shadcn-ui.txt). The shell of loop L4 is built with it.
//   handle: role=separator, aria-orientation, aria-valuenow (the size of the panel before it, in %), aria-valuemin,
//   aria-valuemax, aria-controls; one Tab stop each; arrows move it by `step` % (Shift: 4x), Home and End to the
//   limits; the pointer drags it. Hit area 8 px wide around a 1 px line.
//   Sizes are percentages of the group, kept in localStorage under `storageKey` when given.
import { t } from "../lang";
import { h, uid } from "./dom";
import { glyph } from "./bits";

export interface PanelSpec {
  content: Node;
  size: number;
  min?: number;
  max?: number;
  label?: string;
}

export function resizable(o: { direction: "horizontal" | "vertical"; panels: PanelSpec[]; label: string; withHandle?: boolean; step?: number; storageKey?: string; onLayout?: (sizes: number[]) => void }) {
  const horizontal = o.direction === "horizontal";
  const step = o.step ?? 5;
  let sizes = o.panels.map((p) => p.size);
  try {
    const kept = o.storageKey && JSON.parse(localStorage.getItem(o.storageKey) ?? "null");
    if (Array.isArray(kept) && kept.length === sizes.length && kept.every((n) => typeof n === "number")) sizes = kept;
  } catch {
    /* a broken saved layout falls back to the defaults */
  }
  const panels = o.panels.map((p) => h("div", { class: "ui-panel", id: uid("panel"), role: p.label ? "region" : undefined, "aria-label": p.label }, p.content));
  const handles = o.panels.slice(1).map((_, i) =>
    h(
      "div",
      {
        class: "ui-handle",
        role: "separator",
        tabIndex: 0,
        "aria-orientation": horizontal ? "vertical" : "horizontal",
        "aria-controls": panels[i].id,
        "aria-label": `${o.label}: ${o.panels[i].label ?? t("area {i}", { i: i + 1 })}`,
        "aria-valuemin": 0,
        "aria-valuemax": 100,
      },
      o.withHandle ? h("span", { class: "ui-handle-grip" }, glyph("grip")) : null,
    ),
  );
  const root = h("div", { class: "ui-resizable", data: { direction: o.direction } });
  panels.forEach((p, i) => (i && root.append(handles[i - 1]), root.append(p)));

  // Moving handle i changes panels i and i+1 only; each keeps its own min and max.
  const limits = (i: number) => {
    const a = o.panels[i],
      b = o.panels[i + 1],
      pair = sizes[i] + sizes[i + 1];
    return [Math.max(a.min ?? 0, pair - (b.max ?? 100)), Math.min(a.max ?? 100, pair - (b.min ?? 0))];
  };
  const paint = () => {
    panels.forEach((p, i) => (p.style.flex = `${sizes[i]} 1 0px`));
    handles.forEach((hd, i) => {
      const [lo, hi] = limits(i);
      hd.setAttribute("aria-valuenow", String(Math.round(sizes[i])));
      hd.setAttribute("aria-valuemin", String(Math.round(lo)));
      hd.setAttribute("aria-valuemax", String(Math.round(hi)));
    });
  };
  const move = (i: number, to: number) => {
    const [lo, hi] = limits(i);
    const v = Math.max(lo, Math.min(hi, to));
    if (v === sizes[i]) return;
    sizes[i + 1] += sizes[i] - v;
    sizes[i] = v;
    paint();
    if (o.storageKey) localStorage.setItem(o.storageKey, JSON.stringify(sizes.map((n) => +n.toFixed(2))));
    o.onLayout?.([...sizes]);
  };
  handles.forEach((hd, i) => {
    hd.addEventListener("keydown", (e) => {
      const by = e.shiftKey ? step * 4 : step;
      const dec = horizontal ? "ArrowLeft" : "ArrowUp",
        inc = horizontal ? "ArrowRight" : "ArrowDown";
      const [lo, hi] = limits(i);
      const to = e.key === dec ? sizes[i] - by : e.key === inc ? sizes[i] + by : e.key === "Home" ? lo : e.key === "End" ? hi : null;
      if (to === null) return;
      e.preventDefault();
      move(i, to);
    });
    hd.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      hd.focus();
      hd.setPointerCapture(e.pointerId);
      hd.dataset.state = "drag";
      const box = root.getBoundingClientRect();
      const total = horizontal ? box.width : box.height;
      const start = horizontal ? e.clientX : e.clientY,
        from = sizes[i];
      const onMove = (m: PointerEvent) => move(i, from + (((horizontal ? m.clientX : m.clientY) - start) / total) * 100);
      const onUp = () => {
        delete hd.dataset.state;
        hd.removeEventListener("pointermove", onMove);
        hd.removeEventListener("pointerup", onUp);
        hd.removeEventListener("pointercancel", onUp);
      };
      hd.addEventListener("pointermove", onMove);
      hd.addEventListener("pointerup", onUp);
      hd.addEventListener("pointercancel", onUp);
    });
  });
  paint();
  return { root, sizes: () => [...sizes], set: (i: number, size: number) => move(i, size) };
}
