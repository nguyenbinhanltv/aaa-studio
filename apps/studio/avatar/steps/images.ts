// Round A4, step 2 · Ảnh (the kit's 画像: charakuru/public/app/steps/early.mjs wsImages, bigImg, rpImages, ftImages
// and the pointer handlers). The sheet: the source picture and the 8 images, head and body, front, left, right, back,
// each with its marks drawn over it, their count and "Làm lại cả ảnh"; a missing image is an empty frame that shimmers
// while the agent draws. An image opens large to be marked:
//   tools  Chọn dấu (focus its note), Bút, Khoanh, Mũi tên, Ghi chú (a pin), Xóa dấu; three colours;
//          Đặt cạnh ảnh nguồn; Làm lại cả ảnh (at most one per image, no points); Ảnh trước, Ảnh sau (through the source
//          and the images there are, round), Về lưới ảnh
//   drawing  in a viewBox 1000 wide over the image; a pen line keeps a point every 5 units and needs 3; a ring or an
//          arrow needs a drag of 18, and a click says so; a pin is a click (or Enter on the image: a pin in its middle)
// Each mark adds a numbered note (numbers run over all 8 images in the order the marks were made) in the Bước pane,
// where the note is written and the mark removed; a note and its mark light up together. Marks save 400 ms after the
// last change, the pictures for the agent 900 ms after (./steps13.ts). Every change of the marks is one entry of the
// Studio's history (Ctrl+Z). With marks, the step asks for image-fix (the count in its words) and Xóa mọi dấu; with
// none, for models, once all 8 images are there.
import { t, tn } from "../../lang";
import { h, keyed } from "../../ui/dom";
import { button } from "../../ui/button";
import { emptyState } from "../../ui/bits";
import { commands, type Command } from "../../ui/commands";
import { pressed, textarea } from "../../ui/field";
import { history } from "../../ui/history";
import { offer } from "../../ui/palette";
import { computed, effect, signal } from "../../ui/store";
import { changeScope } from "../scope";
import { RUNNING } from "../steps";
import { COLORS, IMAGE_KEYS, IMAGE_NAMES, markSvg, svgEl, TYPE_NAMES, VIEW_NAMES, viewHeight, WHOLE_COLOR, type ImageKey, type Mark, type Marks, type MarkType } from "./marks";
import type { MeshSourceState } from "./mesh-source";
import type { EarlyState, Workshop } from "./steps13";

const GROUP = t("Character workshop");
type Key = ImageKey | "source";
type Tool = "select" | "pen" | "ring" | "arrow" | "pin" | "erase";
const TOOLS: [Tool, string][] = [
  ["select", t("Select marks")],
  ["pen", t("Pen")],
  ["ring", t("Ring", "mark")],
  ["arrow", t("Arrow")],
  ["pin", t("Note")],
  ["erase", t("Delete a mark")],
];
const NAV: Key[] = ["source", ...IMAGE_KEYS];
/** What to say to a click that does nothing with the tool in use. */
const DRAG = t("Hold the button and drag to draw. To mark one spot with a click, choose “Note”.");
const NO_MARK = t("Nothing to delete here. Click a mark on the image to delete it.");
const NOTE_LIMIT = 1000;
const clone = (m: Marks): Marks => structuredClone(m);

export function imagesStep(w: Workshop, E: EarlyState, box: HTMLElement, from: MeshSourceState) {
  const here = computed(() => E.on() && w.view() === "images");
  const sel = signal<Key | "">("");
  const tool = signal<Tool>("pen");
  const color = signal<string>(COLORS[0][0]);
  const cmp = signal(false);
  const hot = signal("");
  const natural = signal<Record<string, number>>({});
  const notes = computed(() => E.seenMarks().items);
  const url = (k: Key) => (k === "source" ? (E.seen()?.source?.url ?? "") : (E.seen()?.images?.[k]?.url ?? ""));
  const aspect = (k: Key) => {
    const d = k === "source" ? E.seen()?.source : E.seen()?.images?.[k];
    return d?.width && d?.height ? d.width / d.height : (natural()[k] ?? 0.8);
  };
  const available = () => NAV.filter((k) => !!url(k));
  /** The image open large, when it is there. */
  const big = computed<Key | "">(() => {
    const k = sel();
    return here() && k && url(k) ? k : "";
  });
  const markable = () => !!big() && big() !== "source" && !E.ro();
  const numOf = (id: string) => notes().findIndex((n) => n.id === id) + 1;
  const marksOn = (k: Key) => notes().filter((n) => n.key === k && n.type !== "whole");
  const wholeOn = (k: Key) => notes().some((n) => n.key === k && n.type === "whole");
  const working = computed(() => {
    const r = w.request();
    return !!r && RUNNING.includes(r.stage) && r.characterId === w.chosen()?.id && (r.kind === "images" || r.kind === "image-fix");
  });
  // Another character: back to the sheet (the list is asked for again every 2 s: only a new id counts).
  let shownFor: string | undefined;
  effect(() => {
    const id = w.chosen()?.id;
    if (id === shownFor) return;
    shownFor = id;
    sel.set("");
    hot.set("");
  });

  // ---- edits: each one an entry of the history -------------------------------------------------------------------
  let focusNote = "";
  /** Registering a new image ends its marks: what was changed on the ones before is no longer there to take back. */
  const pictures = () => IMAGE_KEYS.map((k) => E.data()?.images?.[k]?.url).join();
  function scope() {
    const was = pictures();
    return changeScope(w, "images", () => (pictures() === was ? undefined : t("images drawn again since")));
  }
  effect(() => (pictures(), history.moved()));
  function edit(label: string, change: (m: Marks) => void) {
    const id = E.id();
    if (!id || E.ro.peek()) return false;
    const before = clone(E.marks.peek()),
      after = clone(before);
    change(after);
    E.setMarks(after);
    const back = (m: Marks) => async () => (w.last.now(), E.id() === id && !E.ro.peek() && E.setMarks(clone(m)));
    history.push({ label, scope: scope(), undo: back(before), redo: back(after) });
    return true;
  }
  function addMark(m: Pick<Mark, "type" | "color" | "points">) {
    const k = big.peek();
    if (!k || k === "source") return;
    let made = "";
    edit(t("Add a mark"), (l) => {
      const n: Mark = { id: `n${++l.seq}`, key: k, note: "", ...m };
      l.items.push(n);
      made = n.id;
    });
    focusNote = made;
    return made;
  }
  const removeMark = (id: string) => (notes.peek().some((n) => n.id === id) ? edit(t("Delete a mark", "history"), (l) => void (l.items = l.items.filter((n) => n.id !== id))) : false);
  function toggleWhole(k: Key) {
    if (k === "source") return false;
    const on = wholeOn(k);
    let made = "";
    edit(on ? t("Do not draw the whole image again") : t("Draw the whole image again"), (l) => {
      const i = l.items.findIndex((n) => n.key === k && n.type === "whole");
      if (i >= 0) l.items.splice(i, 1);
      else {
        const n: Mark = { id: `n${++l.seq}`, key: k, type: "whole", color: WHOLE_COLOR, points: [], note: "" };
        l.items.push(n);
        made = n.id;
      }
    });
    focusNote = made;
    return !on;
  }

  // ---- commands ---------------------------------------------------------------------------------------------------
  const whyHere = () => (!here() ? t("only in the Images step") : undefined);
  const whyBig = () => whyHere() ?? (!big() ? t("open an image first") : undefined);
  const whyMark = () => whyBig() ?? (big() === "source" ? t("the source picture takes no marks") : E.ro() ? E.whyRo() : undefined);
  const whyMarks = () => whyHere() ?? (E.ro() ? E.whyRo() : !notes().length ? t("there are no marks yet") : undefined);
  const nav = (by: number) => {
    const all = available(),
      at = all.indexOf(sel.peek() as Key);
    sel.set(all[(at + by + all.length) % all.length] ?? "");
    return sel.peek();
  };
  const list: Command[] = [
    { id: "avatar.image", title: t("Open an image to mark it"), group: GROUP, enabled: () => !whyHere(), why: whyHere, run: (k) => (typeof k === "string" && available().includes(k as Key) ? (sel.set(k as Key), true) : false) },
    // Esc (../../mount/commands.ts) in the middle of a stroke drops the stroke only.
    { id: "avatar.imageBack", title: t("Back to all images"), group: GROUP, keys: ["Shift+G"], enabled: () => !whyBig(), why: whyBig, run: (by) => ((by === "Escape" && undraw()) || sel.set(""), true) },
    { id: "avatar.imagePrev", title: t("Previous image"), group: GROUP, keys: ["Shift+PageUp"], enabled: () => !whyBig(), why: whyBig, run: () => nav(-1) },
    { id: "avatar.imageNext", title: t("Next image"), group: GROUP, keys: ["Shift+PageDown"], enabled: () => !whyBig(), why: whyBig, run: () => nav(1) },
    { id: "avatar.markTool", title: t("Marking tools"), group: GROUP, enabled: () => !whyMark(), why: whyMark, run: (t) => (TOOLS.some(([id]) => id === t) ? (tool.set(t as Tool), t) : false) },
    { id: "avatar.markColor", title: t("Mark colour"), group: GROUP, enabled: () => !whyMark(), why: whyMark, run: (c) => (COLORS.some(([v]) => v === c) ? (color.set(c as string), c) : false) },
    { id: "avatar.whole", title: t("Draw the whole open image again"), group: GROUP, keys: ["Shift+W"], enabled: () => !whyMark(), why: whyMark, run: () => toggleWhole(big.peek() as Key) },
    { id: "avatar.markDelete", title: t("Delete a mark"), group: GROUP, enabled: () => !whyMarks(), why: whyMarks, run: (id) => (typeof id === "string" ? removeMark(id) : false) },
    { id: "avatar.marksClear", title: t("Delete every mark"), group: GROUP, enabled: () => !whyMarks(), why: whyMarks, run: () => edit(t("Delete every mark"), (l) => void (l.items = [])) },
  ];
  commands.add(...list);
  // Shift+S is one key for every step (./reference.ts): here it puts the source picture beside the open image.
  w.reference.own("images", { why: () => whyBig() ?? (big() === "source" ? t("the source picture is on show") : undefined), run: () => (cmp.set(!cmp.peek()), cmp.peek()) });
  offer("avatar.image", () => (here.peek() ? available().map((k) => ({ args: k, label: IMAGE_NAMES[k] })) : []));
  offer("avatar.markTool", () => TOOLS.map(([args, label]) => ({ args, label })));
  offer("avatar.markColor", () => COLORS.map(([args, label]) => ({ args, label })));
  offer("avatar.markDelete", () => notes.peek().map((m, i) => ({ args: m.id, label: `${i + 1}. ${IMAGE_NAMES[m.key]} · ${TYPE_NAMES[m.type]}` })));

  // ---- the sheet ----------------------------------------------------------------------------------------------------
  const cell = (k: Key) => {
    const img = h("img", { alt: "", draggable: "false", loading: "lazy" });
    img.addEventListener("load", () => {
      if (!natural.peek()[k] && img.naturalHeight) natural.set({ ...natural.peek(), [k]: img.naturalWidth / img.naturalHeight });
    });
    const svg = svgEl("svg", { class: "av-over", "aria-hidden": "true" });
    const count = h("b", { data: { hook: "avatar-image-count" }, class: "av-cnt", hidden: true });
    const whole = h("span", { data: { hook: "avatar-redo" }, class: "av-whole", hidden: true }, t("Draw the whole image again"));
    const changed = h("span", { data: { hook: "avatar-changed" }, class: "av-changed", hidden: true }, t("Changed", "image"));
    const cap = h("span", { class: "av-cap" }, k === "source" ? IMAGE_NAMES.source : VIEW_NAMES[k.split("-")[1]]);
    const b = button({ variant: "bare", cmd: "avatar.image", args: k, attrs: { class: "av-fig", data: { image: k } } }, img, cap, " ", whole, " ", changed, " ", count);
    // The marks lie over the button, not in it: their numbers are not part of its name.
    const fig = h("div", { class: "av-figbox" }, b, svg);
    const ghost = h("div", { class: "av-fig av-ghost", data: { image: k, empty: "" } }, h("span", { class: "av-cap" }, k === "source" ? t("No source picture yet") : t("No image yet")));
    let sig = "";
    const fill = () => {
      const u = url(k),
        ms = marksOn(k),
        wh = wholeOn(k),
        ch = w.last.pictures().includes(k),
        shim = working();
      const s = JSON.stringify([u, aspect(k), ms.map((m) => [m.id, m.points, m.color, numOf(m.id)]), wh, ch, shim]);
      if (s === sig) return;
      sig = s;
      fig.hidden = !u;
      ghost.hidden = !!u;
      ghost.classList.toggle("shim", shim);
      if (!u) return;
      if (img.getAttribute("src") !== u) img.src = u;
      svg.setAttribute("viewBox", `0 0 1000 ${viewHeight(aspect(k))}`);
      svg.replaceChildren(...ms.map((m) => markSvg(m, numOf(m.id))));
      count.hidden = !ms.length;
      count.textContent = String(ms.length);
      whole.hidden = !wh;
      changed.hidden = !ch;
      // The words on the picture, in their order, then what a click does (the name holds the visible text).
      const shown = [IMAGE_NAMES[k], ...(wh ? [t("Draw the whole image again")] : []), ...(ch ? [t("Changed", "image")] : []), ...(ms.length ? [tn("{n} drawn mark", "{n} drawn marks", ms.length)] : [])].join(", ");
      const label = k === "source" ? t("{shown}. Open it to look", { shown }) : t("{shown}. Open it to mark", { shown });
      b.setAttribute("aria-label", label);
      b.title = label;
    };
    return { el: [fig, ghost], fill };
  };
  const cells = NAV.map((k) => [k, cell(k)] as const);
  const row = (name: string, keys: ImageKey[]) => h("div", { class: "av-g4", role: "group", "aria-label": name }, h("span", { class: "av-rowname" }, name), keys.map((k) => cells.find(([x]) => x === k)![1].el));
  const sheet = h(
    "div",
    { data: { hook: "avatar-images" }, class: "av-sheet" },
    h("div", { class: "av-srcfig" }, cells[0][1].el),
    h("div", { class: "av-g8" }, row(t("Head"), IMAGE_KEYS.slice(0, 4) as ImageKey[]), row(t("Body"), IMAGE_KEYS.slice(4) as ImageKey[])),
  );
  effect(() => {
    if (!here()) return;
    for (const [, c] of cells) c.fill();
  });

  // ---- one image, large ---------------------------------------------------------------------------------------------
  const toolButtons = TOOLS.map(([id, label]) => button({ variant: "outline", size: "sm", cmd: "avatar.markTool", args: id, attrs: { data: { tool: id }, title: label } }, label));
  const colorButtons = COLORS.map(([c, label]) => button({ variant: "bare", cmd: "avatar.markColor", args: c, attrs: { class: "av-sw", data: { color: c }, title: t("Mark colour: {label}", { label }), "aria-label": t("Mark colour: {label}", { label }), style: `--c:${c}` } }));
  const cmpButton = button({ variant: "outline", size: "sm", cmd: "avatar.compare", attrs: { title: t("Put it beside the source (Shift+S)") } }, t("Put it beside the source"));
  const wholeButton = button({ variant: "outline", size: "sm", cmd: "avatar.whole", attrs: { title: t("Draw the whole image again (Shift+W)") } }, t("Draw the whole image again"));
  const prev = button({ variant: "outline", size: "sm", cmd: "avatar.imagePrev", attrs: { title: t("Previous image (Shift+PageUp)") } }, t("Previous image"));
  const next = button({ variant: "outline", size: "sm", cmd: "avatar.imageNext", attrs: { title: t("Next image (Shift+PageDown)") } }, t("Next image"));
  const back = button({ variant: "outline", size: "sm", cmd: "avatar.imageBack", attrs: { title: t("Back to all images (Shift+G)") } }, t("Back to all images"));
  const tools = h("div", { class: "av-bar", role: "toolbar", "aria-label": t("Marking tools") }, toolButtons, h("span", { class: "av-sws", role: "group", "aria-label": t("Mark colour") }, colorButtons));
  const bar = h("div", { class: "av-bar", role: "toolbar", "aria-label": t("Open image") }, back, prev, next, cmpButton, wholeButton);
  const caption = h("span", { class: "av-icap", "aria-live": "polite" });
  const refImg = h("img", { alt: t("Source picture to compare with"), draggable: "false" });
  const ref = h("figure", { data: { hook: "avatar-reference" }, class: "av-ref" }, refImg, h("figcaption", { class: "av-cap" }, IMAGE_NAMES.source));
  const artImg = h("img", { alt: "", draggable: "false" });
  artImg.addEventListener("load", () => {
    const k = big.peek();
    if (k && !natural.peek()[k] && artImg.naturalHeight) natural.set({ ...natural.peek(), [k]: artImg.naturalWidth / artImg.naturalHeight });
  });
  const marksLayer = svgEl("g", {});
  const draftLayer = svgEl("g", { class: "av-draft" });
  const svg = svgEl("svg", { class: "av-svg", "data-hook": "avatar-ink" }, marksLayer, draftLayer);
  const art = h("div", { data: { hook: "avatar-art" }, class: "av-art", tabIndex: 0, role: "group" }, artImg, svg);
  const artBox = h("div", { class: "av-artbox" }, art);
  const large = h("div", { class: "av-big" }, h("div", { class: "av-bars" }, tools, bar), h("div", { class: "av-stage2d" }, ref, artBox), caption);
  const view = h("div", { class: "av-images", data: { pane: "images" } }, sheet, large);
  box.append(view);

  // The keyboard goes with the picture: onto the image it opened, and back to that image's place on the sheet (also when
  // nothing had it, as after Esc in a note).
  let last: Key | "" = "";
  effect(() => {
    const on = here(),
      k = big(),
      held = k !== last && (view.contains(document.activeElement) || (!k && document.activeElement === document.body));
    view.hidden = !on;
    sheet.hidden = !!k;
    large.hidden = !k;
    if (held && k && !last) art.focus({ preventScroll: true });
    if (held && on && !k) view.querySelector<HTMLElement>(`button[data-image="${last}"]`)?.focus();
    last = k;
  });
  effect(() => {
    const k = big();
    if (!k) return;
    const r = E.ro(),
      src = k === "source";
    tools.hidden = src || r;
    cmpButton.hidden = src;
    wholeButton.hidden = src || r;
    pressed(cmpButton, cmp());
    pressed(wholeButton, wholeOn(k));
    for (const b of toolButtons) pressed(b, b.dataset.tool === tool());
    for (const b of colorButtons) pressed(b, b.dataset.color === color());
    ref.hidden = src || !cmp();
    const su = url("source");
    if (!ref.hidden && refImg.getAttribute("src") !== su) refImg.src = su;
    const u = url(k);
    if (artImg.getAttribute("src") !== u) artImg.src = u;
    const ar = aspect(k);
    art.style.setProperty("--ar", String(ar));
    svg.setAttribute("viewBox", `0 0 1000 ${viewHeight(ar)}`);
    svg.dataset.tool = src || r ? "none" : tool();
    const at = available().indexOf(k);
    const said = `${IMAGE_NAMES[k]} · ${at + 1} / ${available().length}`;
    if (caption.textContent !== said) caption.textContent = said;
    const label = src ? t("Source picture") : r ? t("{IMAGE_NAMES} (view only)", { IMAGE_NAMES: IMAGE_NAMES[k] }) : t("{IMAGE_NAMES}: drag to mark, Enter puts a note in the middle of the image", { IMAGE_NAMES: IMAGE_NAMES[k] });
    if (art.getAttribute("aria-label") !== label) art.setAttribute("aria-label", label);
  });
  let drawn = "";
  effect(() => {
    const k = big(),
      h0 = hot();
    const ms = k ? marksOn(k) : [];
    const s = JSON.stringify([k, h0, ms.map((m) => [m.id, m.points, m.color, numOf(m.id)])]);
    if (s === drawn) return;
    drawn = s;
    marksLayer.replaceChildren(...ms.map((m) => markSvg(m, numOf(m.id), h0 === m.id)));
  });

  // ---- drawing (the kit's onDown, onMove, onUp) ----------------------------------------------------------------------
  let draft: { type: MarkType; color: string; points: number[][] } | null = null;
  /** The stroke being drawn goes from the image; returns it. */
  function undraw() {
    const was = draft;
    draft = null;
    draftLayer.replaceChildren();
    return was;
  }
  /** When each of these was last said: not again while that message is still up. */
  const told = new Map<string, number>();
  function tell(text: string) {
    if (performance.now() - (told.get(text) ?? -Infinity) < 7000) return;
    told.set(text, performance.now());
    w.toast(text);
  }
  const point = (e: PointerEvent) => {
    const r = svg.getBoundingClientRect(),
      vb = svg.viewBox.baseVal;
    return [Math.round(((e.clientX - r.left) / r.width) * vb.width), Math.round(((e.clientY - r.top) / r.height) * vb.height)];
  };
  svg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || !markable()) return;
    const g = (e.target as Element).closest?.("[data-mark]") as SVGGElement | null;
    const t = tool.peek();
    if (t === "erase") {
      if (g?.dataset.mark) removeMark(g.dataset.mark);
      else tell(NO_MARK);
      return;
    }
    if (t === "select") return;
    const p = point(e);
    if (t === "pin") {
      addMark({ type: "pin", color: color.peek(), points: [p] });
      return;
    }
    draft = { type: t, color: color.peek(), points: [p, p] };
    svg.setPointerCapture(e.pointerId);
    e.preventDefault();
    art.focus({ preventScroll: true }); // for Esc
  });
  // Chọn dấu waits for the click: the press itself puts the focus on the image.
  svg.addEventListener("click", (e) => {
    const id = (e.target as Element).closest<SVGGElement>("[data-mark]")?.dataset.mark;
    if (id && tool.peek() === "select" && markable()) focusMark(id);
  });
  svg.addEventListener("pointermove", (e) => {
    if (!draft) return;
    const p = point(e);
    if (draft.type === "pen") {
      const q = draft.points[draft.points.length - 1];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 5) draft.points.push(p);
    } else draft.points[1] = p;
    draftLayer.replaceChildren(markSvg(draft, 0));
  });
  const up = () => {
    const m = undraw();
    if (!m) return;
    const [a, b] = m.points;
    if (m.type === "pen" ? m.points.length > 2 : Math.hypot(b[0] - a[0], b[1] - a[1]) > 18) addMark({ type: m.type, color: m.color, points: m.type === "pen" ? m.points : [a, b] });
    else tell(DRAG);
  };
  svg.addEventListener("pointerup", up);
  svg.addEventListener("pointercancel", undraw);
  // The keyboard's way to mark: Enter puts a pin in the middle of the image.
  art.addEventListener("keydown", (e) => {
    // Not the Enter still held down that opened the image.
    if (e.key !== "Enter" || e.repeat || !markable()) return;
    e.preventDefault();
    const vb = svg.viewBox.baseVal;
    addMark({ type: "pin", color: color.peek(), points: [[500, Math.round(vb.height / 2)]] });
  });

  // ---- the notes, in the Bước pane ------------------------------------------------------------------------------------
  const empty = emptyState({ compact: true, class: "av-empty-notes", say: t("Open an image and mark what to change; each mark adds a numbered note here.") });
  const count = h("span", { class: "av-muted" });
  const clear = button({ variant: "outline", size: "sm", cmd: "avatar.marksClear", attrs: { title: t("Delete every mark") } }, t("Delete every mark"));
  const noteList = h("ol", { class: "av-notes", "aria-label": t("What to change") });
  const pane = h("section", { class: "av-s13-pane av-sec", data: { pane: "images" }, "aria-label": t("What to change") }, h("div", { class: "av-sec-head" }, h("h4", null, t("What to change")), count), empty, noteList, clear);
  w.stepTools.append(pane);
  const before = new Map<string, string>();
  const noteItem = (m: Mark) => {
    const num = h("span", { class: "av-num", "aria-hidden": "true" });
    const open = button({ variant: "bare", cmd: "avatar.image", args: m.key, attrs: { data: { hook: "avatar-note-image" }, class: "av-nimg" } }, h("strong"), " ", h("span", { class: "av-muted" }));
    const del = button({ variant: "outline", size: "sm", cmd: "avatar.markDelete", args: m.id, attrs: { title: t("Delete this mark"), class: "av-ndel" } }, t("Delete"));
    const box = textarea({ rows: 2, maxLength: NOTE_LIMIT, placeholder: t("What to change here"), data: { note: m.id } });
    box.addEventListener("focus", () => before.set(m.id, box.value));
    box.addEventListener("input", () => {
      const id = m.id,
        l = clone(E.marks.peek()),
        n = l.items.find((x) => x.id === id);
      if (!n || E.ro.peek()) return;
      n.note = box.value.slice(0, NOTE_LIMIT);
      E.setMarks(l);
    });
    box.addEventListener("change", () => {
      const id = m.id,
        old = before.get(id) ?? "",
        now = box.value,
        cid = E.id();
      before.set(id, now);
      if (old === now) return;
      const put = (v: string) => async () => {
        w.last.now();
        const l = clone(E.marks.peek()),
          n = l.items.find((x) => x.id === id);
        if (E.id() !== cid || E.ro.peek() || !n) return false;
        n.note = v;
        return E.setMarks(l);
      };
      history.push({ label: t("The mark's note"), scope: scope(), undo: put(old), redo: put(now) });
    });
    const li = h("li", { class: "av-note", data: { hook: "avatar-note", mark: m.id } }, h("div", { class: "av-nh" }, num, open, del), box);
    li.addEventListener("pointerenter", () => hot.set(m.id));
    li.addEventListener("pointerleave", () => hot.peek() === m.id && hot.set(""));
    li.addEventListener("focusin", () => hot.set(m.id));
    li.addEventListener("focusout", () => hot.peek() === m.id && hot.set(""));
    fillNote(li, m); // keyed() fills only the ones it keeps
    return li;
  };
  const fillNote = (li: HTMLLIElement, m: Mark) => {
    const i = numOf(m.id),
      r = E.ro();
    const num = li.querySelector<HTMLElement>(".av-num")!;
    if (num.textContent !== String(i)) num.textContent = String(i);
    if (num.style.getPropertyValue("--c") !== m.color) num.style.setProperty("--c", m.color);
    const open = li.querySelector<HTMLButtonElement>(".av-nimg")!;
    const [name, type] = [open.querySelector("strong")!, open.querySelector("span")!];
    if (name.textContent !== `${i}. ${IMAGE_NAMES[m.key]}`) name.textContent = `${i}. ${IMAGE_NAMES[m.key]}`;
    if (type.textContent !== TYPE_NAMES[m.type]) type.textContent = TYPE_NAMES[m.type];
    open.setAttribute("aria-label", t("Mark {i}: {IMAGE_NAMES}, {TYPE_NAMES}. Open this image", { i, IMAGE_NAMES: IMAGE_NAMES[m.key], TYPE_NAMES: TYPE_NAMES[m.type] }));
    const del = li.querySelector<HTMLButtonElement>(".av-ndel")!;
    del.hidden = r;
    del.setAttribute("aria-label", t("Delete mark {i}", { i }));
    const box = li.querySelector("textarea")!;
    box.readOnly = r;
    box.setAttribute("aria-label", t("The note of mark {i}", { i }));
    if (document.activeElement !== box && box.value !== m.note) box.value = m.note;
    li.classList.toggle("hot", hot() === m.id);
  };
  effect(() => {
    const on = here(),
      ns = notes();
    pane.hidden = !on;
    if (!on) return;
    keyed(noteList, ns, (m) => m.id, noteItem, fillNote);
    empty.hidden = !!ns.length;
    clear.hidden = !ns.length || E.ro();
    const t = ns.length ? String(ns.length) : "";
    if (count.textContent !== t) count.textContent = t;
    // A new mark: its note box takes the focus (the kit's W.focus).
    if (focusNote) {
      const box = noteList.querySelector<HTMLTextAreaElement>(`textarea[data-note="${focusNote}"]`);
      focusNote = "";
      box?.focus({ preventScroll: false });
    }
  });
  function focusMark(id: string) {
    hot.set(id);
    noteList.querySelector<HTMLTextAreaElement>(`textarea[data-note="${id}"]`)?.focus();
  }

  // ---- the agent buttons of the step (the kit's ftImages) -----------------------------------------------------------
  const all8 = () => IMAGE_KEYS.every((k) => E.data()?.images?.[k]);
  w.askGate["image-fix"] = () => (E.marks().items.length ? { label: t("Ask the agent: Draw the marked images again ({n})", { n: E.marks().items.length }) } : { hidden: true, why: t("there are no marks yet") });
  w.askGate.models = () => (from.source() === "file" ? { hidden: true, why: t("the meshes come from your own files") } : E.marks().items.length ? { hidden: true, why: t("some marks are not done: ask for new images or delete the marks first") } : !all8() ? { why: t("all 8 images are needed") } : {});

  return { state: () => ({ open: big.peek() || null, tool: tool.peek(), color: color.peek(), compare: cmp.peek() }) };
}
