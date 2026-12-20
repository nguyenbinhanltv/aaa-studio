// Studio notes (work/studio/PLAN.md §4). N or "✎ Ghi chú" freezes the frame,
// takes a picture of it (with a red mark you can draw on it) and stores the
// note with where it was written: item, clip, time, speed, camera, backdrop,
// palette. Notes go to the project's Vite server (tools/vite-studio-notes.ts,
// notes/studio/); without that server they stay in this browser and can
// be exported.
// Studio v2 L7: a note also keeps the Studio's whole state (`state`, src/studio/state.ts) beside the old fields (the
// notes server keeps keys it does not know); a click on it goes back through restore(), a note written before goes
// the old way. Each card has "Sao chép liên kết": the address that opens the Studio where the note was written.

import { toast } from "./toast";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { dialog } from "./ui/dialog";
import { field, pressed, textarea } from "./ui/field";
import type { StudioState } from "./state";

export type Status = "new" | "working" | "fixed" | "done" | "reopened";
export interface Note {
  id: string;
  created: string;
  updated: string;
  status: Status;
  text: string;
  item: string;
  itemName: string;
  clip?: string;
  t?: number;
  frame?: number;
  /** The rate `frame` is counted at (Studio v2 L5: the clip's own, 60 for Rin04). A note written before has none: 30. */
  fps?: number;
  speed?: number;
  backdrop?: string;
  palette?: string;
  camera?: unknown;
  /** The effect source, its frame and its room (src/studio/vfx/player.ts state()). */
  vfx?: unknown;
  shot?: string;
  /** Studio v2 L7: where the Studio was, whole. */
  state?: StudioState;
  /** Offline only: the picture itself. */
  thumb?: string;
  reply?: string;
  history?: { at: string; status: string; text?: string }[];
}
export type Where = Pick<Note, "item" | "itemName" | "clip" | "t" | "frame" | "fps" | "speed" | "backdrop" | "palette" | "camera" | "vfx" | "state">;

export interface NotesHost {
  canvas: HTMLCanvasElement;
  /** The part of the window the picture is cut to (the shell's viewport cell: until Studio v2 L9 the canvas also
   *  lies under the panels), or null for the whole canvas. */
  frame?(): DOMRect | null;
  /** Where the studio is now. */
  where(): Where;
  /** Stop (or restart) time while a note is written. */
  freeze(on: boolean): void;
  /** Go back to where a note was written. */
  restore(n: Note): void;
  /** The item is still on the Studio's list. A note about one that is not can only be closed. */
  known(item: string): boolean;
  /** Copy the address of the note's place to the clipboard (Studio v2 L7). */
  copyLink(n: Note): void;
}

const LABEL: Record<Status, string> = {
  new: "Mới",
  working: "Đang sửa",
  fixed: "Đã sửa, chờ bạn xem",
  done: "Xong",
  reopened: "Mở lại",
};
/** Which notes the list shows: not closed yet, the current item's, all, or those in one state. */
type Filter = "open" | "item" | "all" | Status;
const API = "/__studio/notes";
const LOCAL = "vesper_studio_notes_v1";

const pad = (n: number) => String(n).padStart(2, "0");
function newId() {
  const d = new Date();
  return (
    "n" +
    d.getFullYear() +
    pad(d.getMonth() + 1) +
    pad(d.getDate()) +
    "-" +
    pad(d.getHours()) +
    pad(d.getMinutes()) +
    pad(d.getSeconds()) +
    "-" +
    Math.random().toString(36).slice(2, 5).padEnd(3, "0")
  );
}
export function whereText(n: Partial<Note>) {
  return [
    n.itemName,
    n.clip,
    n.t !== undefined ? n.t.toFixed(2) + " s" : "",
    n.frame !== undefined ? `frame ${n.frame} (${n.fps ?? 30} fps)` : "",
    n.speed !== undefined && n.speed !== 1 ? n.speed + "x" : "",
    // The arena (Studio v2 A1, src/studio/stage.ts): old notes say "studio" or "arena".
    ({ studio: "lưới trung tính", "neutral-grid:dark": "lưới nền tối", "ink-wash-stage": "sân thủy mặc", arena: "đấu trường cũ" } as Record<string, string>)[n.backdrop ?? ""] ?? "",
    n.palette,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The frame on screen, cut to `part` of the window when given, as a canvas no wider than 1280 px. */
function grab(canvas: HTMLCanvasElement, part: DOMRect | null): Promise<HTMLCanvasElement> {
  // Read the WebGL canvas inside a frame callback: the game has drawn this
  // frame already and the browser has not yet cleared it.
  return new Promise((done) =>
    requestAnimationFrame(() => {
      // The part in the canvas's own pixels (its drawing buffer is not the size of its box).
      const b = canvas.getBoundingClientRect(),
        kx = canvas.width / (b.width || 1),
        ky = canvas.height / (b.height || 1);
      const x0 = part ? Math.max(0, Math.round((part.left - b.left) * kx)) : 0,
        y0 = part ? Math.max(0, Math.round((part.top - b.top) * ky)) : 0,
        x1 = part ? Math.min(canvas.width, Math.round((part.right - b.left) * kx)) : canvas.width,
        y1 = part ? Math.min(canvas.height, Math.round((part.bottom - b.top) * ky)) : canvas.height;
      // A part that misses the canvas: all of it.
      const [sx, sy, sw, sh] = x1 - x0 > 1 && y1 - y0 > 1 ? [x0, y0, x1 - x0, y1 - y0] : [0, 0, canvas.width, canvas.height];
      const scale = Math.min(1, 1280 / sw),
        c = h("canvas");
      c.width = Math.round(sw * scale);
      c.height = Math.round(sh * scale);
      c.getContext("2d")!.drawImage(canvas, sx, sy, sw, sh, 0, 0, c.width, c.height);
      done(c);
    }),
  );
}

export function studioNotes(host: NotesHost, pane: HTMLElement, tab: () => HTMLElement | null) {
  let notes: Note[] = [],
    online = false,
    filter: Filter = "open";

  async function load() {
    try {
      const r = await fetch(API, { cache: "no-store" });
      if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) throw 0;
      notes = await r.json();
      online = true;
    } catch {
      online = false;
      try {
        notes = JSON.parse(localStorage.getItem(LOCAL) ?? "[]");
      } catch {
        notes = [];
      }
    }
    draw();
  }
  async function put(n: Note, image?: string) {
    n.updated = new Date().toISOString();
    if (online) {
      const r = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: n, image }),
      });
      if (!r.ok) throw new Error("Lưu không được: " + r.status);
      const saved = (await r.json()) as Note;
      const at = notes.findIndex((x) => x.id === n.id);
      if (at >= 0) notes[at] = saved;
      else notes.push(saved);
    } else {
      if (image) n.thumb = image;
      const at = notes.findIndex((x) => x.id === n.id);
      if (at >= 0) notes[at] = n;
      else notes.push(n);
      localStorage.setItem(LOCAL, JSON.stringify(notes));
    }
    draw();
  }

  // ---- Writing a note ---------------------------------------------------------
  // Studio v2 L3b: the card is a dialog of the kit (src/studio/ui/dialog.ts): focus kept inside, Esc closes it, focus
  // goes back to what had it. Its content keeps the class `st-note`.
  let modal: ReturnType<typeof dialog> | null = null,
    opening = false;
  /** The open card's own actions, for its buttons and Ctrl+Enter. */
  let sheet: { save(): Promise<void>; unmark(): void } | null = null;
  const close = () => modal?.close();
  async function open() {
    if (modal || opening) return;
    opening = true;
    host.freeze(true);
    const where = host.where(),
      frame = await grab(host.canvas, host.frame?.() ?? null);
    opening = false;
    const pic = h("div", { class: "st-note-pic" }),
      ink = h("canvas");
    ink.width = frame.width;
    ink.height = frame.height;
    pic.append(frame, ink);
    // Drag on the picture to ring what you mean.
    const g = ink.getContext("2d")!;
    let from: { x: number; y: number } | null = null,
      marks: { x: number; y: number; w: number; h: number }[] = [];
    const at = (e: PointerEvent) => {
      const b = ink.getBoundingClientRect();
      return { x: ((e.clientX - b.left) / b.width) * ink.width, y: ((e.clientY - b.top) / b.height) * ink.height };
    };
    const paint = (extra?: { x: number; y: number; w: number; h: number }) => {
      g.clearRect(0, 0, ink.width, ink.height);
      g.strokeStyle = "#ff2d55";
      g.lineWidth = Math.max(3, ink.width / 320);
      for (const m of extra ? [...marks, extra] : marks) {
        g.beginPath();
        g.ellipse(m.x + m.w / 2, m.y + m.h / 2, Math.abs(m.w / 2) + 1, Math.abs(m.h / 2) + 1, 0, 0, Math.PI * 2);
        g.stroke();
      }
    };
    const box = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y });
    ink.onpointerdown = (e) => {
      from = at(e);
      ink.setPointerCapture(e.pointerId);
    };
    ink.onpointermove = (e) => from && paint(box(from, at(e)));
    ink.onpointerup = (e) => {
      if (!from) return;
      const m = box(from, at(e));
      if (Math.abs(m.w) + Math.abs(m.h) > 12) marks.push(m);
      from = null;
      paint();
    };
    const text = textarea({ placeholder: "Bạn thấy gì cần sửa? (Ctrl+Enter để lưu)", "aria-label": "Nội dung ghi chú" });
    const save = button({ cmd: "notes.save" }, "Lưu");
    const hint = h("small", { class: "st-note-hint" }, "Kéo trên ảnh để khoanh chỗ cần sửa.");
    modal = dialog({
      title: "Ghi chú",
      description: whereText(where),
      className: "st-note",
      body: h("div", { class: "st-note-card" }, pic, h("div", { class: "st-note-side" }, text, hint)),
      footer: [button({ variant: "outline", cmd: "notes.unmark" }, "Xóa khoanh"), button({ variant: "outline", cmd: "notes.close" }, "Hủy"), save],
      onClose() {
        modal = null;
        sheet = null;
        host.freeze(false);
      },
    });
    modal.open();
    const commit = async () => {
      if (!text.value.trim()) {
        text.focus();
        return;
      }
      save.disabled = true;
      const out = h("canvas");
      out.width = frame.width;
      out.height = frame.height;
      const o = out.getContext("2d")!;
      o.drawImage(frame, 0, 0);
      o.drawImage(ink, 0, 0);
      const now = new Date().toISOString(),
        n: Note = {
          id: newId(),
          created: now,
          updated: now,
          status: "new",
          text: text.value.trim(),
          ...where,
          history: [{ at: now, status: "new" }],
        };
      try {
        await put(n, out.toDataURL("image/jpeg", 0.85));
        close();
        toast("Đã lưu ghi chú" + (online ? "" : " (trong trình duyệt)"));
      } catch (e) {
        save.disabled = false;
        hint.textContent = String(e);
      }
    };
    // Ctrl+Enter is the command notes.save (src/studio/ui/keymap.ts lets a card's own commands through); Esc closes
    // the dialog; typed keys stop at the portal, short of the fight.
    sheet = {
      save: commit,
      unmark() {
        marks = [];
        paint();
      },
    };
  }

  // ---- The list -------------------------------------------------------------
  const head = h("div", { class: "st-notes-head" }),
    which = h("div", { class: "chips" }),
    list = h("div", { class: "st-notes" }),
    foot = h("div", { class: "st-notes-foot" });
  const filters: [Filter, string][] = [
    ["open", "Chưa xong"],
    ["item", "Mục đang xem"],
    ["all", "Tất cả"],
    ["new", "Mới"],
    ["working", "Đang sửa"],
    ["fixed", "Chờ bạn xem"],
    ["reopened", "Mở lại"],
    ["done", "Xong"],
  ];
  const passes = (n: Note, f: Filter, item: string) =>
    f === "all" || (f === "open" ? n.status !== "done" : f === "item" ? n.item === item : n.status === f);
  for (const [f, label] of filters) {
    which.append(button({ variant: "bare", cmd: "notes.filter", args: f, attrs: { data: { filter: f } } }, label, h("b", { class: "st-n" })));
  }
  const write = button({ variant: "bare", cmd: "notes.open", attrs: { class: "st-primary" } }, "✎ Ghi chú mới  [N]");
  head.append(write, which);
  pane.append(head, list, foot);

  /** 0 open, 1 open but about an item the Studio no longer has, 2 closed. */
  const rank = (n: Note) => (n.status === "done" ? 2 : host.known(n.item) ? 0 : 1);
  function draw() {
    const item = host.where().item;
    for (const b of which.children as HTMLCollectionOf<HTMLElement>) {
      const f = b.dataset.filter as Filter,
        count = notes.filter((n) => passes(n, f, item)).length;
      // Studio v2 L6: a filter is a toggle: aria-pressed beside the old class.
      pressed(b, f === filter);
      b.querySelector(".st-n")!.textContent = String(count);
      // A state nobody is in needs no button.
      b.hidden = f in LABEL && !count && f !== filter;
    }
    const shown = notes
        .filter((n) => passes(n, filter, item))
        .reverse()
        // Open notes first, then those about items no longer here, closed notes last; each group newest first.
        .sort((a, b) => rank(a) - rank(b));
    list.replaceChildren();
    if (!shown.length) list.append(h("p", { class: "st-soon" }, notes.length ? (filter === "open" ? "Không còn ghi chú nào chưa xong." : "Không có ghi chú nào ở đây.") : "Chưa có ghi chú. Bấm N khi đang xem để ghi."));
    let gone = false;
    for (const n of shown) {
      if (rank(n) === 1 && !gone) {
        gone = true;
        list.append(h("h4", { class: "st-notegroup" }, "Mục đã bỏ khỏi Studio"));
      }
      const card = h("div", { class: "st-notecard " + n.status });
      card.dataset.note = n.id;
      const src = n.thumb ?? (n.shot ? API + "/" + n.shot + "?v=" + encodeURIComponent(n.updated) : "");
      if (src) {
        const img = h("img");
        img.src = src;
        img.loading = "lazy";
        card.append(img);
      }
      const words = h("div", { class: "st-notecard-text" });
      words.append(h("span", { class: "st-pill" }, LABEL[n.status]), h("p", null, n.text), h("small", null, whereText(n)));
      if (n.reply) words.append(h("small", { class: "st-reply" }, "Đã sửa: " + n.reply.replace(/^Đã sửa:\s*/, "")));
      card.append(words);
      card.onclick = () => host.restore(n);
      if (n.status === "fixed") {
        words.append(
          h(
            "div",
            { class: "st-notecard-act" },
            button({ variant: "bare", cmd: "notes.accept", args: n.id, stop: true }, "OK"),
            button({ variant: "bare", cmd: "notes.reopen", args: n.id, stop: true }, "Chưa được"),
          ),
        );
      }
      if (rank(n) === 0)
        words.append(h("div", { class: "st-notecard-act" }, button({ variant: "bare", cmd: "notes.link", args: n.id, stop: true, attrs: { title: "Sao chép địa chỉ mở Studio đúng chỗ ghi chú này" } }, "Sao chép liên kết")));
      if (rank(n) === 1) {
        // Nothing to go back to and nothing left to fix: the note can only be closed.
        words.append(h("div", { class: "st-notecard-act" }, button({ variant: "bare", cmd: "notes.dismiss", args: n.id, stop: true }, "Đóng ghi chú")));
      }
      list.append(card);
    }
    foot.replaceChildren();
    foot.append(h("small", null, online ? "Lưu vào notes/studio/" : "Không thấy server dự án: ghi chú lưu trong trình duyệt."));
    if (!online && notes.length) {
      foot.append(button({ variant: "bare", cmd: "notes.export" }, "Xuất ghi chú"));
    }
    const t = tab();
    if (t) t.dataset.count = String(notes.filter((n) => n.status !== "done").length || "");
  }
  /** "Chưa được": what is still wrong, in a dialog (Studio v2 L3b, in place of the browser's prompt box). */
  function reopen(n: Note) {
    const text = textarea({ rows: 4 });
    const f = field({ label: "Còn gì chưa được?", control: text, hint: "Để trống nếu chỉ cần mở lại." });
    const done = () => {
      d.close();
      void setStatus(n, "reopened", text.value.trim());
    };
    const d = dialog({
      title: "Mở lại ghi chú",
      description: n.text.split("\n")[0],
      body: f.root,
      footer: [button({ variant: "outline", onClick: () => d.close() }, "Hủy"), button({ onClick: done }, "Mở lại")],
    });
    d.open();
  }
  async function setStatus(n: Note, status: Status, text = "") {
    const now = new Date().toISOString();
    const next: Note = {
      ...n,
      status,
      text: text ? n.text + "\n\n(" + now.slice(0, 10) + ") " + text : n.text,
      history: [...(n.history ?? []), { at: now, status, text: text || undefined }],
    };
    delete next.thumb;
    await put(online ? next : { ...next, thumb: n.thumb });
  }

  // Studio v2 L1: every button and key of the notes is a command (src/studio/ui/commands.ts).
  const group = "Ghi chú",
    byId = (id: unknown) => notes.find((n) => n.id === id);
  commands.add(
    { id: "notes.open", title: "Ghi chú tại khung hình này", group, keys: ["N"], run: () => open() },
    { id: "notes.save", title: "Lưu ghi chú", group, keys: ["Ctrl+Enter"], scope: ["global", "text"], dialog: true, enabled: () => !!sheet, run: () => sheet?.save() },
    { id: "notes.unmark", title: "Xóa khoanh trên ảnh", group, dialog: true, enabled: () => !!sheet, run: () => sheet?.unmark() },
    { id: "notes.close", title: "Hủy ghi chú đang viết", group, dialog: true, enabled: () => !!modal, run: close },
    {
      id: "notes.filter",
      title: "Lọc danh sách ghi chú",
      group,
      run(f) {
        if (!filters.some(([x]) => x === f)) return;
        filter = f as Filter;
        draw();
      },
    },
    { id: "notes.accept", title: "Ghi chú đã sửa: OK", group, run: (id) => byId(id) && setStatus(byId(id)!, "done") },
    {
      id: "notes.reopen",
      title: "Ghi chú đã sửa: chưa được",
      group,
      // An id asks what is still wrong in a dialog; { id, text } (scripts, tests) reopens at once.
      run(a) {
        const { id, text } = typeof a === "object" && a ? (a as { id: string; text?: string }) : { id: a, text: undefined };
        const n = byId(id);
        if (!n) return;
        if (text !== undefined) return setStatus(n, "reopened", text);
        reopen(n);
      },
    },
    { id: "notes.dismiss", title: "Đóng ghi chú về mục đã bỏ", group, run: (id) => byId(id) && setStatus(byId(id)!, "done", "Mục này đã bỏ khỏi Studio.") },
    { id: "notes.link", title: "Sao chép liên kết của ghi chú", group, run: (id) => byId(id) && host.copyLink(byId(id)!) },
    {
      id: "notes.export",
      title: "Xuất ghi chú thành JSON",
      group,
      run() {
        const a = h("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(notes, null, 2)], { type: "application/json" }));
        a.download = "studio-notes.json";
        a.click();
      },
    },
  );
  void load();
  return {
    open: () => open(),
    close,
    /** A note is being written. */
    get writing() {
      return !!modal;
    },
    refresh: () => draw(),
    reload: () => load(),
    get notes() {
      return notes;
    },
    get online() {
      return online;
    },
  };
}
