// The workshop's home and top bar, as the kit's app (public/app/screens.mjs top(), stepBar(), dot(), home(), card(),
// thumb(), statusChip(), overHome(); three/home-stage.mjs HomeStage): the display stand on the left grows with the
// picked character (empty, the source picture as an acrylic stand, the model turning, the rigged model breathing in an
// A pose, then blinking), the shelf of cards on the right with the action under it. Click a card to pick it, double-click
// or the action to open it. Icons are a few Lucide paths (ISC, LICENSES/lucide.txt), as apps/studio/ui/icons.ts.
import * as T from "three";
import { h } from "../ui/dom";
import { dropdown, type MenuEntry } from "../ui/menu";
import type { CharacterSummary } from "./api";
import type { VrmView } from "./view";
import { L } from "./lang";

// The steps: id, Vietnamese name, English name (the kit's step.* words). stepName() gives the name in the
// workshop's language.
export const STEPS: [string, string, string][] = [
  ["source", "Nguồn", "Source"],
  ["images", "Ảnh", "Images"],
  ["candidates", "Mesh", "Mesh check"],
  ["proportion", "Tỷ lệ", "Proportions"],
  ["rig", "Rig", "Rigging"],
  ["expressions", "Biểu cảm", "Expressions"],
  ["review", "Chạy thử", "Test"],
];
export const stepIndex = (id: string) => STEPS.findIndex((s) => s[0] === id);
export const stepName = (id: string) => {
  const s = STEPS[stepIndex(id)];
  return s ? L(s[1], s[2]) : id;
};

const PATHS = {
  home: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  sparkle: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  brush: '<path d="M19 3l2 2-9.5 9.5-2-2z"/><path d="M9.5 12.5C7 12.5 5.5 14 5.5 16.5c0 1.5-1 2.5-2.5 3 3 1.5 8.5.5 8.5-4.5"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
  wave: '<path d="M3 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0"/>',
  face: '<circle cx="12" cy="12" r="9"/><path d="M9 10h.01M15 10h.01M8.5 15a4 4 0 0 0 7 0"/>',
  rotate: '<path d="M4 12a8 8 0 0 1 14-5.3M20 4v4h-4M20 12a8 8 0 0 1-14 5.3M4 20v-4h4"/>',
  download: '<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2M7 11l5 5 5-5M12 4v12"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  body: '<circle cx="12" cy="4.5" r="2.2"/><path d="M8 9h8l-1 6h-6zM9.5 15l-1 6M14.5 15l1 6M8 9l-3 5M16 9l3 5"/>',
  bone: '<circle cx="12" cy="4.5" r="1.8"/><path d="M12 6.5v7M5 9l7-1 7 1M12 13.5l-4 7M12 13.5l4 7"/><circle cx="5" cy="9" r="1.2"/><circle cx="19" cy="9" r="1.2"/>',
  pencil: '<path d="M4 20h4L18.5 9.5a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4"/>',
  pause: '<path d="M7 5h3v14H7zM14 5h3v14h-3z"/>',
  tpose: '<circle cx="12" cy="4.5" r="2"/><path d="M3 9h18M12 9v6M12 15l-3 6M12 15l3 6"/>',
  walk: '<circle cx="13" cy="4" r="2"/><path d="M12 7l-2 6 3 2 1 6M10 13l-3 7M12 8l4 3M12 8l-4 2"/>',
  idle: '<circle cx="12" cy="4" r="2"/><path d="M12 7v8M12 15l-2 6M12 15l2 6M12 8l-3 6M12 8l3 6"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><circle cx="12" cy="12" r="3"/>',
  front: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4.5v3.8h3.8"/><circle cx="12" cy="12" r="2.2"/>',
  wire: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l16 9M20 7.5l-16 9M12 3v18"/>',
  expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  shrink: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7"/>',
  split: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 4v16"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  // The kit's own globe and caret (public/app/icons.mjs), for the language choice.
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  caret: '<path d="M7 10l5 5 5-5"/>',
} as const;
export type Ico = keyof typeof PATHS;

/** A stroked icon at `size` px, hidden from assistive technology. */
export function ico(name: Ico, size = 16) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  // The game's stylesheet gives every svg width 100%; an icon keeps its own size.
  svg.style.cssText = `width:${size}px;height:${size}px;flex:none`;
  svg.innerHTML = PATHS[name];
  return svg;
}

/** A small icon button of a viewer header (the kit's tb and itg): the label names it and is its tooltip; a pressed
 *  value makes it a toggle. */
export function iconBtn(icon: Ico, label: string, click: () => void, o: { tip?: string; pressed?: boolean } = {}) {
  const b = h("button", { type: "button", class: "st-vrm-ib" + (o.pressed ? " on" : ""), "aria-label": label, title: o.tip ? `${label} · ${o.tip}` : label, on: { click } }, ico(icon, 16));
  if (o.pressed !== undefined) b.setAttribute("aria-pressed", String(o.pressed));
  return b;
}
const spin = () => h("span", { class: "st-vrm-spin" });

type Job = CharacterSummary["job"];
const pct = (j: Job) => Math.round((j?.progress ?? 0) * 100);
const working = (j: Job) => j?.stage === "lock" || j?.stage === "run";

/** The kit's status chip: failed, working, waiting for the paste, finished, or the step it is at. */
export function statusChip(c: CharacterSummary, j: Job) {
  if (j?.stage === "failed") return h("span", { class: "st-vrm-chip fail" }, ico("alert", 12), L("Không xong", "Failed"));
  if (working(j)) return h("span", { class: "st-vrm-chip ai" }, spin(), L("Đang làm", "Working"));
  if (j) return h("span", { class: "st-vrm-chip make" }, ico("copy", 12), L("Chờ dán", "Paste"));
  if (c.finished) return h("span", { class: "st-vrm-chip done" }, ico("check", 12), L("Hoàn thành", "Finished"));
  return h("span", { class: "st-vrm-chip make" }, stepName(c.step));
}

const TAB_TIP = (): Record<string, string> => ({
  done: L("Đã xong. Bấm để xem lại", "Finished. Click to look back"),
  now: L("Bước hiện tại", "The current step"),
  ai: L("Agent đang làm", "The agent is working"),
  future: L("Chưa tới. Agent sẽ đưa bạn tới đây", "Later. The agent moves you here"),
});

/** The kit's step bar: tabs joined by links; a done step shows the source picture or the model's snapshot. */
export function stepBar(o: { step: string; finished: boolean; job: Job; open: string; source: string | null; snapshot: string | null; go(id: string): void }) {
  const busy = working(o.job);
  const at = o.finished ? STEPS.length : stepIndex(o.step);
  const nav = h("ol", { class: "st-vrm-steps", "aria-label": L("Các bước", "Steps") });
  const tips = TAB_TIP();
  STEPS.forEach(([id], i) => {
    const label = stepName(id);
    const st = i < at ? "done" : i === at ? (busy ? "ai" : "now") : "future";
    const pic = st === "done" ? (id === "source" ? o.source : i >= 3 ? o.snapshot : null) : null;
    const dot = h("span", { class: "st-vrm-dot2" });
    if (st === "ai") dot.append(spin());
    else if (st !== "done") dot.append(String(i + 1));
    else if (pic) dot.append(h("img", { src: pic, alt: "" }), h("b", null, ico("check", 9)));
    else dot.append(ico("check", 13));
    const b = h(
      "button",
      {
        type: "button",
        class: `st-vrm-tab ${st}${o.open === id ? " open" : ""}`,
        disabled: st === "future" || busy,
        "aria-current": o.open === id ? "step" : undefined,
        title: `${label} · ${tips[st]}`,
        on: { click: () => o.go(id) },
      },
      dot,
      h("span", { class: "st-vrm-nm" }, label),
      st === "ai" && o.job?.stage === "run" ? h("span", { class: "st-vrm-mini" }, h("i", { data: { prog: "" }, style: { width: pct(o.job) + "%" } })) : null,
    );
    nav.append(h("li", { class: st === "future" ? "" : "on" }, b));
  });
  return nav;
}

/** The user's picture or video first; otherwise the source picture or a snapshot of the model. */
function thumb(c: CharacterSummary, snap: string | null) {
  const th = c.thumb ?? { kind: "none", url: null };
  const url = th.url || (th.kind === "snapshot" ? snap : null);
  if (th.kind === "video" && url) {
    const v = h("video", { src: url, loop: true, playsinline: true, preload: "metadata" });
    v.muted = true;
    return v;
  }
  if (th.kind !== "none" && url) return h("img", { class: th.kind === "snapshot" ? "" : "src", src: url, alt: "" });
  return h("span", { class: "st-vrm-ph" }, ico("image", 34));
}

export interface CardActions {
  pick(id: string): void;
  open(id: string): void;
  rename(id: string): void;
  thumb(id: string): void;
  duplicate(id: string): void;
  exportVrm(id: string): void;
  remove(id: string): void;
}

/** One card of the shelf with its menu. */
export function card(c: CharacterSummary, j: Job, on: boolean, snap: string | null, a: CardActions) {
  const th = h("div", { class: "st-vrm-thumb" }, thumb(c, snap));
  if (working(j)) th.append(h("div", { class: "st-vrm-cprog" }, h("i", { data: { cprog: c.id }, style: { width: pct(j) + "%" } })));
  const b = h(
    "button",
    {
      type: "button",
      class: "st-vrm-card" + (on ? " on" : ""),
      "aria-pressed": String(on),
      data: { id: c.id },
      title: L("Bấm để chọn, bấm đúp để mở", "Click to pick, double-click to open"),
      on: { click: () => a.pick(c.id), dblclick: () => a.open(c.id) },
    },
    th,
    h("div", { class: "st-vrm-ci" }, h("b", null, c.name), h("span", { class: "st-vrm-cm" }, statusChip(c, j))),
  );
  const menuName = L("Menu của " + c.name, "Menu of " + c.name);
  const more = h("button", { type: "button", class: "st-vrm-more", "aria-label": menuName }, ico("more", 16));
  const entries: MenuEntry[] = [
    { label: L("Mở", "Open"), onSelect: () => a.open(c.id) },
    { label: L("Đổi tên", "Rename"), onSelect: () => a.rename(c.id) },
    { label: L("Đổi ảnh đại diện", "Change the thumbnail"), onSelect: () => a.thumb(c.id) },
    { label: L("Nhân bản", "Duplicate"), onSelect: () => a.duplicate(c.id) },
  ];
  if (c.finished) entries.push({ label: L("Xuất VRM", "Export VRM"), onSelect: () => a.exportVrm(c.id) });
  entries.push("separator", { label: L("Xóa", "Delete"), destructive: true, onSelect: () => a.remove(c.id) });
  dropdown(more, entries, menuName);
  const video = th.querySelector("video");
  if (video && on) void video.play().catch(() => undefined);
  if (video) b.addEventListener("mouseenter", () => void video.play().catch(() => undefined));
  return h("div", { class: "st-vrm-cw" }, b, more);
}

/** The shelf: header with the count, import and new; the cards in two columns or the empty note. */
export function shelf(o: { chars: CharacterSummary[]; pick: string; job(c: CharacterSummary): Job; snap(id: string): string | null; importKit(): void; create(): void; a: CardActions }) {
  const head = h(
    "header",
    { class: "st-vrm-rph" },
    h("b", null, L("Nhân vật", "Characters")),
    h("em", { class: "st-vrm-n" }, String(o.chars.length)),
    h(
      "span",
      { class: "st-vrm-tools" },
      h("button", { type: "button", class: "st-vrm-ib", "aria-label": L("Nạp kit", "Import a kit"), title: L("Nạp kit · Mở file .charakit", "Import a kit · Open a .charakit file"), on: { click: o.importKit } }, ico("upload", 16)),
      h("button", { type: "button", class: "st-vrm-btnsm", on: { click: o.create } }, ico("plus", 15), L("Tạo mới", "New")),
    ),
  );
  const list = o.chars.length
    ? h(
        "div",
        { class: "st-vrm-cards" },
        o.chars.map((c) => card(c, o.job(c), c.id === o.pick, o.snap(c.id), o.a)),
      )
    : h("div", { class: "st-vrm-hempty" }, h("span", { class: "st-vrm-eico" }, ico("image", 30)), h("b", null, L("Chưa có nhân vật", "No characters yet")), h("span", null, L("Bắt đầu bằng “Tạo mới”", "Start with “New”")));
  return [head, h("div", { class: "st-vrm-rpb" }, list)];
}

/** The action under the shelf: open, continue, see the work, or new when the shelf is empty. */
export function homeAction(c: CharacterSummary | null, j: Job, open: (id: string) => void, create: () => void) {
  const [icon, label] = !c ? (["plus", L("Tạo mới", "New")] as const) : working(j) ? (["eye", L("Xem việc", "See the work")] as const) : c.finished ? (["play", L("Mở", "Open")] as const) : (["chev", L("Làm tiếp", "Continue")] as const);
  return h("button", { type: "button", class: "st-vrm-ask", on: { click: () => (c ? open(c.id) : create()) } }, ico(icon, 18), h("span", null, label));
}

/** Over the stand: the picked character's name, chip and step dots; the hint while nothing stands there. */
export function homeOver(c: CharacterSummary | null, j: Job) {
  if (!c) return [];
  const at = stepIndex(c.step);
  const out: Node[] = [
    h(
      "div",
      { class: "st-vrm-hinfo" },
      h("b", null, c.name),
      h("div", { class: "st-vrm-hrow" }, statusChip(c, j), c.finished ? null : h("span", { class: "st-vrm-hsteps", "aria-label": L("Các bước", "Steps") }, STEPS.map((_, k) => h("i", { class: k < at ? "on" : k === at ? "now" : "" })))),
    ),
  ];
  if (!c.level) out.push(h("div", { class: "st-vrm-hint2" }, ico("image", 30), h("span", null, L("Chọn ảnh nguồn, nhân vật sẽ đứng ở đây", "Choose a picture and it will stand here"))));
  return out;
}

// The automatic blink of the stand (the kit's Blink): close fast, hold, open a little slower; sometimes twice.
const CLOSE = 0.06,
  HOLD = 0.04,
  OPEN = 0.1;
const ease = (x: number) => x * x * (3 - 2 * x);
class Blink {
  private t0 = -1;
  private next = -1;
  private again = false;
  weight(now: number) {
    if (this.next < 0) this.next = now + 1 + Math.random() * 2;
    if (this.t0 < 0) {
      if (now < this.next) return 0;
      this.t0 = now;
    }
    const t = now - this.t0;
    if (t < CLOSE) return ease(t / CLOSE);
    if (t < CLOSE + HOLD) return 1;
    if (t < CLOSE + HOLD + OPEN) return 1 - ease((t - CLOSE - HOLD) / OPEN);
    this.t0 = -1;
    if (this.again) {
      this.again = false;
      this.next = now + 0.08 + Math.random() * 0.08;
    } else {
      this.next = now + 2 + Math.random() * 4;
      this.again = Math.random() < 0.2;
    }
    return 0;
  }
}

/** The display stand at home (the kit's HomeStage), drawn in the workshop's view. */
export class HomeStand {
  private root = new T.Group();
  private ped: T.Mesh;
  private shadow: T.Mesh;
  private pic: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private slab: T.Mesh;
  private foot: T.Mesh<T.BoxGeometry, T.MeshStandardMaterial>;
  private stand = new T.Group();
  private blink = new Blink();
  private art = "";
  private level = -1;
  private key = "";
  private h = -1;
  private t = 0;
  private lastBlink = 0;
  on = false;

  constructor(private view: VrmView) {
    this.ped = new T.Mesh(new T.CylinderGeometry(0.5, 0.53, 0.07, 72), new T.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.55, metalness: 0.05 }));
    this.ped.position.y = -0.035;
    const ring = new T.Mesh(new T.TorusGeometry(0.5, 0.004, 6, 120), new T.MeshBasicMaterial({ color: 0x5288e8 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.001;
    const cv = document.createElement("canvas");
    cv.width = cv.height = 128;
    const cx = cv.getContext("2d")!;
    const gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, "rgba(0,0,0,.38)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    cx.fillStyle = gr;
    cx.fillRect(0, 0, 128, 128);
    this.shadow = new T.Mesh(new T.PlaneGeometry(0.75, 0.75), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.002;
    // The source picture as an acrylic stand: printed on both faces, in a clear slab on a clear foot.
    const clear = new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0, depthWrite: false });
    this.pic = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: true }));
    this.slab = new T.Mesh(new T.BoxGeometry(1, 1, 1), clear);
    this.foot = new T.Mesh(new T.BoxGeometry(1, 1, 1), clear.clone());
    this.foot.material.opacity = 0.3;
    this.stand.add(this.pic, this.slab, this.foot);
    this.stand.visible = false;
    this.root.add(this.ped, ring, this.shadow, this.stand);
    this.root.visible = false;
    view.scene.add(this.root);
  }

  setArt(url: string | null) {
    if (this.art === (url ?? "")) return;
    this.art = url ?? "";
    const { pic, slab, foot } = this;
    pic.material.map?.dispose();
    pic.material.map = null;
    pic.material.needsUpdate = true;
    pic.visible = false;
    if (!url) return;
    new T.TextureLoader().load(
      url,
      (tx) => {
        if (this.art !== url) return tx.dispose();
        tx.colorSpace = T.SRGBColorSpace;
        pic.material.map = tx;
        pic.material.needsUpdate = true;
        pic.visible = true;
        const img = tx.image as { width: number; height: number };
        const a = img.width / img.height;
        const ht = 1.45;
        pic.scale.set(ht * a, ht, 1);
        pic.position.y = 0.06 + ht / 2;
        slab.scale.set(ht * a + 0.04, ht + 0.04, 0.012);
        slab.position.y = pic.position.y;
        foot.scale.set(Math.min(0.5, ht * a * 0.7), 0.04, 0.16);
        foot.position.y = 0.02;
      },
      undefined,
      () => undefined,
    );
  }

  /** The pedestal's colour for the theme. */
  tint(dark: boolean) {
    (this.ped.material as T.MeshStandardMaterial).color.set(dark ? 0x2b2d31 : 0xd8dade);
  }

  private model() {
    return this.view.vrm?.scene ?? null;
  }

  // What the stand can show with what is loaded: no model, no more than the picture.
  private shown(level: number) {
    if (level >= 2 && !this.model()) return Math.min(level, 1);
    if (level >= 3 && !this.view.vrm?.humanoid) return 2;
    return level;
  }

  private rest() {
    const v = this.view.vrm;
    v?.humanoid?.resetNormalizedPose();
    if (v?.expressionManager) for (const e of v.expressionManager.expressions) v.expressionManager.setValue(e.expressionName, 0);
  }

  // A pose (arms about 40 degrees down) with a slow breath in the chest, one breath in about 4 seconds.
  private breathe(dt: number) {
    const hu = this.view.vrm!.humanoid;
    const set = (n: Parameters<typeof hu.getNormalizedBoneNode>[0], x: number, y: number, z: number) => hu.getNormalizedBoneNode(n)?.rotation.set(x, y, z);
    this.t += dt;
    const s = Math.sin((this.t * Math.PI * 2) / 4.2);
    set("leftUpperArm", 0, 0, -0.7 - s * 0.015);
    set("rightUpperArm", 0, 0, 0.7 + s * 0.015);
    set("leftLowerArm", 0, 0, 0);
    set("rightLowerArm", 0, 0, 0);
    set("spine", 0, 0, 0);
    set("chest", -s * 0.012, 0, 0);
    set("upperChest", -s * 0.01, 0, 0);
    set("neck", s * 0.008, 0, 0);
    set("head", s * 0.008, 0, 0);
  }

  // Framed for the height of what stands there, from the front.
  private focus() {
    const m = this.model();
    const ht = m && this.level >= 2 ? new T.Box3().setFromObject(m).getSize(new T.Vector3()).y : 1.55;
    this.view.toPersp();
    const cam = this.view.persp;
    const mid = Math.max(0.5, ht * 0.5);
    const d = (ht * 0.62) / Math.tan(T.MathUtils.degToRad(cam.fov / 2)) + 0.6;
    cam.near = 0.05;
    cam.far = 60;
    cam.updateProjectionMatrix();
    this.view.flyTo(new T.Vector3(0, mid, 0), new T.Vector3(0, mid + 0.12, d), 0);
    this.h = ht;
  }

  leave() {
    if (!this.on) return;
    this.on = false;
    this.root.visible = false;
    this.level = -1;
    this.key = "";
    const m = this.model();
    if (m) {
      m.rotation.y = 0;
      m.position.y = 0;
      m.visible = true;
    }
    this.view.ground.visible = true;
    this.rest();
  }

  /** Every frame at home: key names the character, level is what it has reached. */
  update(dt: number, key: string, level: number) {
    const now = performance.now() / 1000;
    const l = this.shown(level);
    const m = this.model();
    if (!this.on || l !== this.level || key !== this.key) {
      this.on = true;
      this.level = l;
      this.key = key;
      this.stand.rotation.y = 0;
      this.t = 0;
      this.lastBlink = 0;
      if (m) {
        m.rotation.y = 0;
        m.position.y = 0;
      }
      this.rest();
      this.focus();
    } else if (m && l >= 2 && Math.abs(new T.Box3().setFromObject(m).getSize(new T.Vector3()).y - this.h) > 0.3) this.focus();
    this.view.ground.visible = false;
    this.root.visible = true;
    this.stand.visible = l === 1;
    this.shadow.visible = l >= 1;
    if (m) m.visible = l >= 2;
    if (l === 2 && m) m.rotation.y += dt * 0.45;
    if (l === 1) this.stand.rotation.y = Math.sin(now * 0.7) * 0.14;
    if (l >= 3 && this.view.vrm?.humanoid) this.breathe(dt);
    if (l >= 4) {
      const b = this.blink.weight(now);
      if (b !== this.lastBlink) {
        this.lastBlink = b;
        this.view.setExpression("blink", b);
      }
    }
  }

  dispose() {
    this.view.scene.remove(this.root);
    this.pic.material.map?.dispose();
  }
}
