// The eight destinations never move relative to one another. Only the camera moves.
// Buttons and text remain DOM controls. The SVG knows only the ten paths between them.
import { t } from "../../lang";
import { button, TOOL } from "../../ui/button";
import { h } from "../../ui/dom";
import { drag, dragging } from "../../ui/gesture";
import { icon } from "../../ui/icons";
import { nodes, parts, isPart, type NodeId, type Wizard } from "./types";
import { icons, names, need, status } from "./words";

const svg = <K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string>) => {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
};
const links: [NodeId, NodeId][] = [["ideation", "preview"], ...parts.map((p): [NodeId, NodeId] => ["preview", p]), ...parts.map((p): [NodeId, NodeId] => [p, "fitting"]), ["fitting", "result"]];
function card(id: NodeId) {
  const picture = h("img", { alt: "", hidden: true, draggable: "false" });
  const glyph = h("span", { class: "wz-glyph", "aria-hidden": "true" }, icon(icons[id]));
  const mark = h("span", { class: "wz-mark", "aria-hidden": "true" });
  const label = h("span", { class: "wz-state" });
  const checks = parts.map((p) => h("span", null, h("span", null, names[p]), h("span", null, icon("check"))));
  const box = button({ cmd: "wizard.node", args: id, variant: "bare", attrs: { class: "wz-card", data: { wizardNode: id } } },
    id === "fitting" ? h("span", { class: "wz-checks", "aria-hidden": "true" }, checks) : h("span", { class: "wz-art" }, glyph, picture),
    h("strong", { class: "font-semibold" }, names[id]), h("span", { class: "wz-line" }, mark, label));
  function fill(w: Wizard, selected: NodeId, src?: string) {
    const n = w.nodes[id];
    const words = id === "fitting" ? t("{count}/4 approved", { count: w.count }) : status[n.status];
    const title = [names[id], words, need(n)].filter(Boolean).join(" · ");
    box.setAttribute("aria-pressed", String(id === selected));
    box.setAttribute("aria-description", need(n));
    box.title = title;
    box.dataset.state = n.status;
    label.textContent = words;
    if (src && picture.getAttribute("src") !== src) picture.src = src;
    else if (!src) picture.removeAttribute("src");
    glyph.hidden = !!src;
    picture.hidden = !src;
    if (id === "fitting") checks.forEach((row, i) => row.setAttribute("data-state", w.nodes[parts[i]].approved ? "approved" : "locked"));
    if (n.approved) mark.replaceChildren(icon("check"));
    else if (n.status === "locked") {
      const lock = svg("svg", { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", "stroke-width": "1.6" });
      lock.append(svg("path", { d: "M5 7V5a3 3 0 0 1 6 0v2M3 7h10v7H3zM8 10v2" }));
      mark.replaceChildren(lock);
    } else mark.replaceChildren(icon(["rejected", "error", "overdue"].includes(n.status) ? "alert" : "circleDot"));
  }
  return { box, fill };
}

export function wizardGraph() {
  const label = h("strong", { class: "truncate text-md font-semibold" }, t("Character Wizard"));
  const approved = h("span", { class: "text-xs text-dim whitespace-nowrap" });
  const percent = h("span", { class: "min-w-10 text-center text-xs tabular-nums" });
  const small = (cmd: string, name: string, text: string | Node) => button({ variant: "bare", cmd, label: name, attrs: { title: name, class: TOOL } }, text);
  const header = h("div", { class: "wz-head flex flex-wrap items-center gap-2 border-b border-line px-3 py-2" },
    icon("grid"), label, approved, h("div", { class: "flex-1" }),
    small("wizard.new", t("New Wizard"), h("span", { class: "inline-flex items-center gap-1" }, icon("plus"), t("New Wizard"))), small("wizard.steps", t("Show the seven steps"), t("Seven steps")),
    h("div", { class: "inline-flex items-center rounded-pill bg-inset px-1" },
      small("wizard.out", t("Zoom out"), "−"), percent, small("wizard.in", t("Zoom in"), "+")),
    small("wizard.fit", t("Fit all"), t("Fit all")));
  const chips = nodes.map((id) => button({ cmd: "wizard.node", args: id, variant: "bare", attrs: { class: TOOL, data: { wizardLink: id } } }, names[id]));
  const strip = h("nav", { class: "wz-links flex items-center gap-1 overflow-x-auto px-2 py-1", "aria-label": t("Wizard stages") }, chips);
  const paper = svg("svg", { "aria-hidden": "true", class: "wz-wires" });
  const paths = links.map(() => svg("path", {}));
  paper.append(...paths);
  const cards = new Map(nodes.map((id) => [id, card(id)]));
  const plane = h("div", { class: "wz-plane" }, paper, [...cards.values()].map(c => c.box));
  const field = h("div", { class: "wz-field", data: { hook: "wizard-graph" } }, plane);
  const action = button({ cmd: "wizard.next", size: "sm" });
  const hint = h("span", { class: "text-xs text-dim" }, t("Drag to pan. Scroll to zoom."));
  const footer = h("div", { class: "flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2" }, hint, action);
  const root = h("section", { class: "sh-main wz-page flex flex-col text-fg", hidden: true, data: { ui: "avatar-wizard" }, "aria-label": t("Character Wizard") }, header, strip, field, footer);

  let auto = true, scale = 1, x = 0, y = 0, width = 0, height = 0;
  function move() {
    const bound = (v: number, size: number) => Math.max(-size * scale / 2, Math.min(size * scale / 2, v));
    x = bound(x, width);
    y = bound(y, height);
    plane.style.transform = "translate(" + x + "px," + y + "px) scale(" + scale + ")";
    field.style.backgroundPosition = x + "px " + y + "px";
    percent.textContent = Math.round(scale * 100) + "%";
  }
  function layout() {
    const { clientWidth: w, clientHeight: h } = field;
    if (!w || !h) return;
    const gap = Math.max(18, Math.min(62, Math.floor(w / 25)));
    const size = Math.max(108, Math.min(184, Math.floor((w - gap * 4 - 32) / 5)));
    const row = Math.max(82, Math.min(156, Math.floor((h - 28) / 4) - 14));
    const tall = Math.max(134, row + 22);
    width = size * 5 + gap * 4;
    height = row * 4 + 42;
    Object.assign(plane.style, { width: width + "px", height: height + "px", marginLeft: -width / 2 + "px", marginTop: -height / 2 + "px" });
    paper.setAttribute("viewBox", [0, 0, width, height].join(" "));
    const rect = (id: NodeId) => {
      const part = isPart(id), index = part ? 2 : id === "ideation" ? 0 : id === "preview" ? 1 : id === "fitting" ? 3 : 4;
      const high = part ? row : id === "fitting" ? 184 : tall;
      const mid = part ? (row + 14) * parts.indexOf(id) + row / 2 : height / 2;
      return { left: index * (size + gap), top: mid - high / 2, mid, high };
    };
    for (const [id, { box }] of cards) {
      const r = rect(id);
      Object.assign(box.style, { left: r.left + "px", top: r.top + "px", width: size + "px", height: r.high + "px" });
    }
    links.forEach(([a, b], i) => {
      const first = rect(a), last = rect(b), branch = isPart(b) ? b : isPart(a) ? a : null;
      const offset = branch ? (parts.indexOf(branch) - 1.5) * 21 : 0;
      const start = first.left + size, end = last.left, from = first.mid + (a === "preview" ? offset : 0), to = last.mid + (b === "fitting" ? offset : 0);
      paths[i].setAttribute("d", ["M", start, from, "C", start + gap * .68, from, end - gap * .68, to, end, to].join(" "));
    });
    if (auto) {
      scale = Math.min(1, (w - 16) / width, (h - 16) / height);
      x = y = 0;
    }
    move();
  }
  const fit = () => { auto = true; layout(); };
  const zoom = (factor: number, px = 0, py = 0) => {
    const next = Math.max(.4, Math.min(2, scale * factor));
    auto = false;
    x = px + (x - px) * next / scale;
    y = py + (y - py) * next / scale;
    scale = next;
    move();
  };
  new ResizeObserver(layout).observe(field);
  field.addEventListener("wheel", (e) => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    const r = field.getBoundingClientRect();
    zoom(Math.exp(-Math.sign(e.deltaY) * .12), e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2);
  }, { passive: false });
  field.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || dragging() || (e.target as Element).closest("button")) return;
    e.preventDefault();
    const a = x, b = y, was = auto;
    drag(field, e, {
      move(ev) { auto = false; x = a + ev.clientX - e.clientX; y = b + ev.clientY - e.clientY; move(); },
      end: () => a !== x || b !== y,
      cancel() { auto = was; x = a; y = b; move(); },
    });
  });
  for (const { box } of cards.values()) box.addEventListener("focus", () => {
    if (!box.matches(":focus-visible")) return;
    const b = box.getBoundingClientRect(), f = field.getBoundingClientRect();
    if (b.left < f.left || b.top < f.top || b.right > f.right || b.bottom > f.bottom) {
      x += f.left + f.width / 2 - b.left - b.width / 2;
      y += f.top + f.height / 2 - b.top - b.height / 2;
      move();
    }
  });
  function fill(w: Wizard, id: NodeId, thumb: (id: NodeId) => string | undefined) {
    for (const [k, c] of cards) c.fill(w, id, thumb(k));
    nodes.forEach((n, i) => {
      chips[i].setAttribute("aria-pressed", String(n === id));
      chips[i].dataset.state = w.nodes[n].status;
      chips[i].title = [status[w.nodes[n].status], need(w.nodes[n])].filter(Boolean).join(" · ");
      chips[i].setAttribute("aria-description", chips[i].title);
    });
    links.forEach(([a], i) => paths[i].setAttribute("data-state", w.nodes[a].approved ? "approved" : a === w.next ? "next" : "locked"));
    const count = nodes.filter(k => w.nodes[k].approved).length;
    approved.textContent = w.paused ? t("Paused") : t("{count}/8 approved", { count });
    action.textContent = count === 8 ? t("Final result") : t("Next · {name}", { name: names[w.next] });
  }
  return { root, fit, zoom, fill, focus: (id: NodeId) => cards.get(id)?.box.focus({ preventScroll: true }), camera: () => ({ x, y, scale }) };
}
