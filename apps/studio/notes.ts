import { t } from "./lang"
import {projectTool} from "./project/storage"
// Studio notes (docs/studio/guide.md §4). N or "✎ Ghi chú" freezes the frame,
// takes a picture of it (with a red mark you can draw on it) and stores the
// note with where it was written: item, clip, time, speed, camera, backdrop,
// palette. Notes go to the project's Vite server (tools/vite-studio-notes.ts,
// AAA_HOME/projects/<id>/annotations); without that server they stay in this
// browser and can be exported.
// Studio v2 L7: a note also keeps the Studio's whole state (`state`, apps/studio/state.ts) beside the old fields (the
// notes server keeps keys it does not know); a click on it goes back through restore(), a note written before goes
// the old way. Each card has "Sao chép liên kết": the address that opens the Studio where the note was written.
// U1.5 (docs/planning/studio-upgrade.md): while the Ghi chú tab shows, the list is read again every 4 s (and at once
// when it comes into view), redrawn only when the server's answer changed. So it is in every other tab and workspace
// while a note waits for an agent (HU1), and an agent's answer is told in a message, once. Each card is a row: its first
// button (notes.go) goes back to the note's place, the arrows step from row to row (apps/studio/ui/keymap.ts, data-rows).
// Offline, the pictures live in IndexedDB per project, not in localStorage. A typed note is not thrown away without asking.

import { toast } from "./toast";
import { commands } from "./ui/commands";
import { h, keyed } from "./ui/dom";
import { saveJson } from "./ui/download";
import { button, offWhy } from "./ui/button";
import { emptyState } from "./ui/bits";
import { icon } from "./ui/icons";
import { dialog } from "./ui/dialog";
import { field, pressed, textarea } from "./ui/field";
import { keyText } from "./ui/keymap";
import { offer } from "./ui/palette";
import { computed, effect, every, poll, signal, type Read } from "./ui/store";
import { tokenColour } from "./ui/token-colour";
import { modeLabel } from "./stagekit";
import { withPicture } from "../../packages/renderer/covered";
import type { StudioState } from "./state";
import { trackUnsaved } from "./project/session";
import { onlyLook } from "./project/shared";
import { projectKey } from "./project/storage";
import type { Under } from "./pick";
import type { Tried } from "./shaderwords";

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
  /** What the lists call the clip, the move or the room ("Tử Đoạn" for Hiyuki_Violet). A note written before has none. */
  clipName?: string;
  t?: number;
  frame?: number;
  /** The rate `frame` is counted at (Studio v2 L5: the clip's own). A note written before has none: 30. */
  fps?: number;
  speed?: number;
  backdrop?: string;
  palette?: string;
  camera?: unknown;
  /** The effect source, its frame and its room (apps/studio/vfx/player.ts state()). */
  vfx?: unknown;
  /** HU13: the values tried on the item's materials, as its file would hold them. */
  tried?: Tried[];
  shot?: string;
  /** HU12: what lies under each ring on the picture, from front to back. None for a ring that has nothing of the item. */
  rings?: Under[][];
  /** Studio v2 L7: where the Studio was, whole. */
  state?: StudioState;
  /** Offline only: the picture itself. */
  thumb?: string;
  reply?: string;
  /** `by`: who wrote the entry; none for the owner of the project, in the Studio. */
  history?: { at: string; status: string; text?: string; by?: string }[];
}
export type Where = Pick<Note, "item" | "itemName" | "clip" | "clipName" | "t" | "frame" | "fps" | "speed" | "backdrop" | "palette" | "camera" | "vfx" | "tried" | "state">;

export interface NotesHost {
  canvas: HTMLCanvasElement;
  /** What the project calls its arena keys, for the note's line. */
  arenas?: Record<string, string>;
  /** Where the studio is now. */
  where(): Where;
  /** What lies under a line drawn round something on the picture, as it stands now: asked for once a note, before its first
   *  ring. The points go from -1 to 1 across and from -1 (below) to 1 up. */
  under?(): ((ring: [number, number][]) => Under[]) | undefined;
  /** Stop (or restart) time while a note is written. */
  freeze(on: boolean): void;
  /** Go back to where a note was written; a promise while that takes time. */
  restore(n: Note): unknown;
  /** A new note was saved. */
  saved(n: Note): void;
  /** The clip as it was when the note was written is kept (apps/studio/versions/). */
  before(n: Note): boolean;
  /** The item is still on the Studio's list. A note about one that is not can only be closed. */
  known(item: string): boolean;
  /** Copy the address of the note's place to the clipboard (Studio v2 L7). */
  copyLink(n: Note): void;
}

const LABEL: Record<Status, string> = {
  new: t("New", "note"),
  working: t("In work"),
  fixed: t("Fixed, waiting for you"),
  done: t("Done"),
  reopened: t("Reopened"),
};
/** Which notes the list shows: not closed yet, the current item's, all, or those in one state. */
type Filter = "open" | "item" | "all" | Status;
const API = projectTool("notes");
const LOCAL = projectKey("notes");
/** How many answers of each note this browser has told (tell()). */
const TOLD = LOCAL + ":told";
/** What a window wrote there reaches the others some milliseconds later: they wait this long for their turn (tell()). */
const TOLD_MS = 100;
/** How often the list is read again while the Ghi chú tab shows or a note waits for an agent (U1.5: a change on disk shows
 *  within 5 s); twice as long while the server does not answer. */
const POLL_MS = 4000;
/** A save without an answer for this long has failed: its card holds the words, and gives them back. So has a later read. */
const SAVE_MS = 10_000;
/** A message the user can show: the first line of a note, cut short. */
export const gist = (n: Note) => {
  const line = n.text.split("\n")[0].trim();
  return line.length > 48 ? line.slice(0, 47) + "…" : line;
};
/** Why a save failed, in the Studio's words. */
function failure(e: unknown) {
  if (e instanceof DOMException && (e.name === "QuotaExceededError" || e.name === "NS_ERROR_DOM_QUOTA_REACHED"))
    return t("The browser has no room left for notes. Export the notes as JSON (the search box above), then clear some of the page's data.");
  return e instanceof Error ? e.message : String(e);
}

// ---- Offline pictures (U1.5) ---------------------------------------------------
// Without the project's server, a note's picture (a JPEG data URL of 100-300 KB) went into the one localStorage key
// with the notes, which filled up after a few dozen. Now it goes into an IndexedDB of the project (the name starts
// with the project's key, like projectDatabase() in apps/studio/project/storage.ts), keyed by the note's id.
const PICS = LOCAL + ":pictures",
  STORE = "pictures";
let picsDb: Promise<IDBDatabase> | null = null;
function pics(): Promise<IDBDatabase> {
  return (picsDb ??= new Promise<IDBDatabase>((ok, fail) => {
    const r = indexedDB.open(PICS, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  }).catch((e: unknown) => {
    picsDb = null;
    throw e;
  }));
}
async function picPut(id: string, data: string) {
  const db = await pics();
  await new Promise<void>((ok, fail) => {
    const t = db.transaction(STORE, "readwrite");
    t.objectStore(STORE).put(data, id);
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => fail(t.error);
  });
}
async function picAll(): Promise<Map<string, string>> {
  const db = await pics();
  return new Promise((ok, fail) => {
    const out = new Map<string, string>(),
      r = db.transaction(STORE).objectStore(STORE).openCursor();
    r.onsuccess = () => {
      const c = r.result;
      if (!c) return ok(out);
      if (typeof c.value === "string") out.set(String(c.key), c.value);
      c.continue();
    };
    r.onerror = () => fail(r.error);
  });
}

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
const roomIn = (n: Partial<Note>): { id: string; state?: unknown } | null | undefined => n.state?.room ?? (n.vfx as { room?: { id: string } | null } | undefined)?.room;
/** The test room a note was written in: the note is the room's, and the item chosen before is only where to go back to.
 *  One from before `state` has its room in `vfx`. */
export const roomOf = (n: Partial<Note>): string | undefined => roomIn(n)?.id;
/** What a note is about, or what is on view: a room, else an item. A room that shows one of many (a reference effect, a
 *  material sample) names it in its state: the note is that one's. */
const about = (n: Partial<Note>) => {
  const room = roomIn(n);
  return room ? `room:${room.id}:${(room.state as { id?: string } | null | undefined)?.id ?? ""}` : n.item;
};
/** What an agent said on a note, or somebody the project is shared with: words, or that it is done. The user's own entries
 *  carry no name. A member who opens the note again asks for more, and answers nothing. */
const answers = (history: Note["history"] = []) => history.filter((e) => e.by && e.status !== "reopened" && (e.text || e.status === "fixed" || e.status === "done"));
/** `arenas`: what the project calls its own arena keys (its environment capability). */
export function whereText(n: Partial<Note>, arenas: Record<string, string> = {}) {
  const shared = (m: "light" | "dark") => t("Shared stage: {m}", { m: modeLabel(m) });
  return [
    roomOf(n) ? "" : n.itemName,
    n.clipName ?? n.clip,
    n.t !== undefined ? n.t.toFixed(2) + " s" : "",
    n.frame !== undefined ? `frame ${n.frame} (${n.fps ?? 30} fps)` : "",
    n.speed !== undefined && n.speed !== 1 ? n.speed + "x" : "",
    // The stage by the names the Cảnh layer gives it; the key is what a note keeps (apps/studio/stage.ts). The palette is
    // kept too and not said: a project has one, and no part of the Studio names it.
    ({ studio: shared("light"), "neutral-grid:dark": shared("dark"), ...arenas } as Record<string, string>)[n.backdrop ?? ""] ?? "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** What a ring means, in the names of the model's file. */
export function ringText(under: readonly Under[]) {
  const [first, ...behind] = under;
  return [
    t("In the ring: {what}", { what: [...new Set([first.material, first.mesh, first.bone])].filter(Boolean).join(" · ") }),
    behind.length ? t("Behind it: {what}", { what: [...new Set(behind.map((u) => u.material))].join(", ") }) : "",
  ].filter(Boolean).join(". ");
}
/** The frame on screen, as a canvas no wider than 1280 px. Studio v2 L9: the canvas is the viewport cell, so the
 *  whole canvas is the picture (L4 cut it to the cell while the canvas lay under the panels). */
function grab(canvas: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  // Read the WebGL canvas inside a frame callback: the game has drawn this
  // frame already and the browser has not yet cleared it. It is drawn for this also where a page covers it, and sharp.
  return withPicture(() => new Promise((done) =>
    requestAnimationFrame(() => {
      const scale = Math.min(1, 1280 / canvas.width),
        c = h("canvas");
      c.width = Math.round(canvas.width * scale);
      c.height = Math.round(canvas.height * scale);
      c.getContext("2d")!.drawImage(canvas, 0, 0, c.width, c.height);
      done(c);
    }),
  ), true);
}

/** `shown`: the Ghi chú tab is on screen (apps/studio/mount/panes.ts). */
export function studioNotes(host: NotesHost, pane: HTMLElement, tab: () => HTMLElement | null, shown: Read<boolean>) {
  let notes: Note[] = [],
    online = false,
    loaded = false,
    filter: Filter = "open";
  /** Goes up whenever the list changes (the timeline's ticks and the tree's counts follow it). */
  let rev = 0;
  /** The server's last answer as text: the same text means nothing to redraw. */
  let seen = "";
  /** Saves under way or done since a read began: that read's answer may be older than the save, and is dropped. */
  let writes = 0;
  let reading: Promise<boolean> | null = null;
  /** A note waits for an agent. */
  const waits = signal(false);
  let told: Record<string, number> | null = null;
  /** Offline pictures read from IndexedDB, by note id. */
  let pictures = new Map<string, string>();

  /** Read the list; a changed list is drawn again, and an answer in it is told. False when the server did not answer. */
  function load(): Promise<boolean> {
    return (reading ??= read().finally(() => (reading = null)));
  }
  async function read() {
    const w = writes;
    try {
      const r = await fetch(API, { cache: "no-store", signal: online ? AbortSignal.timeout(SAVE_MS) : undefined });
      if (!r.ok || !(r.headers.get("content-type") ?? "").includes("json")) throw 0;
      const body = await r.text(),
        list: unknown = JSON.parse(body);
      if (!Array.isArray(list)) throw 0;
      if (w !== writes || (online && body === seen)) return true;
      online = loaded = true;
      seen = body;
      notes = list as Note[];
      tell(notes);
      changed();
    } catch {
      // The server went away after it answered once: keep the list, try again on the next round.
      if (loaded && online) return false;
      online = false;
      await offline();
      loaded = true;
      changed();
    }
    return true;
  }
  function changed() {
    rev++;
    waits.set(online && notes.some((n) => n.status !== "fixed" && n.status !== "done"));
    draw();
  }
  /** Without the server: the notes in localStorage, their pictures in IndexedDB. Pictures an older Studio kept
   *  inline move to IndexedDB once; if that fails they stay where they were. */
  async function offline() {
    try {
      notes = JSON.parse(localStorage.getItem(LOCAL) ?? "[]");
      if (!Array.isArray(notes)) notes = [];
    } catch {
      notes = [];
    }
    try {
      pictures = await picAll();
      const inline = notes.filter((n) => n.thumb);
      for (const n of inline) {
        await picPut(n.id, n.thumb!);
        pictures.set(n.id, n.thumb!);
        delete n.thumb;
      }
      if (inline.length) localStorage.setItem(LOCAL, JSON.stringify(notes));
    } catch (e) {
      console.warn(t("Note pictures in the browser:"), e);
    }
  }
  /** Say in one message what was answered on the notes of `list` since this browser last looked. What it told is kept there:
   *  an answer is told once, not again in another window or after a reload, and one that came during a reload is not missed.
   *  A note seen for the first time is news of its own, and its answers are not told. `mine`: the user has just written on
   *  them here, and the last entry is theirs. One window after the other: two that read at the same moment would both tell.
   *  Where the browser has no locks (http from another computer) that can still happen. */
  function tell(list: Note[], mine = false) {
    if (!navigator.locks) return void say(list, mine);
    navigator.locks.request(TOLD, () => say(list, mine) && new Promise((next) => setTimeout(next, TOLD_MS))).catch(() => say(list, mine));
  }
  /** Whether there was something to say. */
  function say(list: Note[], mine: boolean) {
    try {
      told = JSON.parse(localStorage.getItem(TOLD) ?? "null") ?? told;
    } catch {
      // Not to be read: what this page told is what it knows.
    }
    const was = told ?? {},
      news = list.flatMap((n) => {
        const said = answers(mine ? n.history?.slice(0, -1) : n.history);
        return said.length > (was[n.id] ?? Infinity) ? [{ n, as: said.at(-1)!.status === n.status ? n.status : undefined }] : [];
      });
    // Never fewer than before: another window may have told an answer that came after this list was read.
    told = { ...was, ...Object.fromEntries(list.map((n) => [n.id, Math.max(was[n.id] ?? 0, answers(n.history).length)])) };
    try {
      localStorage.setItem(TOLD, JSON.stringify(told));
    } catch {
      // No room, or none allowed: this page alone remembers it.
    }
    if (!news.length) return false;
    const fixed = news.filter((x) => x.as === "fixed").length,
      done = news.filter((x) => x.as === "done").length,
      [{ n, as }] = news,
      lead = (f: Filter, to?: Note) => ({ action: { label: t("See"), run: () => void see(f, to) } });
    if (news.length === 1) {
      const words = { n: gist(n) };
      toast(as === "fixed" ? t("Fixed, waiting for you: “{n}”", words) : as === "done" ? t("Note done: “{n}”", words) : t("Answered: “{n}”", words), lead("all", n));
    } else if (fixed + done < news.length) toast(t("{n} notes answered", { n: news.length }), lead("open"));
    else if (fixed) toast(t("{n} notes fixed, waiting for you{x}", { n: fixed, x: done ? t(", {n} done", { n: done }) : "" }), lead("fixed"));
    else toast(t("{n} notes done", { n: done }), lead("done"));
    return true;
  }
  /** Go to the place of a note, where there still is one, and open the list on it; or on those of `f`. */
  async function see(f: Filter, n?: Note) {
    if (n && host.known(n.item)) await commands.run("notes.go", n.id);
    await commands.run("ui.show", "tab:notes");
    const row = () => n && list.querySelector(`[data-note="${CSS.escape(n.id)}"]`);
    if (!row()) await commands.run("notes.filter", f);
    row()?.scrollIntoView({ block: "nearest" });
  }
  /** The browser's own words ("Failed to fetch") say neither what is gone nor what to look at. */
  function noAnswer(): never {
    throw new Error(t("The project server does not answer. Check that the Studio is still running."));
  }
  async function put(n: Note, image?: string) {
    let saved: Note | undefined;
    n.updated = new Date().toISOString();
    writes++;
    try {
      if (online) {
        const r = await fetch(API, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ note: n, image }),
          signal: AbortSignal.timeout(SAVE_MS),
        }).catch(noAnswer);
        if (!r.ok) throw new Error(t("Could not save (the server answered {status}).", { status: r.status }));
        saved = (await r.json().catch(noAnswer)) as Note;
        const at = notes.findIndex((x) => x.id === n.id);
        if (at >= 0) notes[at] = saved;
        else notes.push(saved);
      } else {
        const pic = image ?? n.thumb;
        delete n.thumb;
        if (pic) {
          try {
            await picPut(n.id, pic);
            pictures.set(n.id, pic);
          } catch {
            // No IndexedDB here (a private window, a full disk): the picture stays with the note, as before U1.5.
            n.thumb = pic;
          }
        }
        const next = [...notes],
          at = next.findIndex((x) => x.id === n.id);
        if (at >= 0) next[at] = n;
        else next.push(n);
        localStorage.setItem(LOCAL, JSON.stringify(next));
        notes = next;
      }
    } finally {
      writes++;
    }
    // An answer this page did not know came back with it.
    if (saved) tell([saved], true);
    changed();
  }
  // U1.5: read again when the tab comes into view.
  effect(() => {
    if (!shown() || !loaded) return;
    queueMicrotask(draw); // what is on view may be another by now
    if (online) void load();
  });
  // A test room that opens or closes tells no one: Mục đang xem follows it here.
  every(shown, draw);
  // And from time to time while it shows, or while a note waits for an agent. A hidden page asks nothing.
  poll(computed(() => shown() || waits()), async () => !online || load(), { ms: POLL_MS, max: 2 * POLL_MS });

  // ---- Writing a note ---------------------------------------------------------
  // Studio v2 L3b: the card is a dialog of the kit (apps/studio/ui/dialog.ts): focus kept inside, Esc closes it, focus
  // goes back to what had it. Its content keeps the class `st-note`.
  let modal: ReturnType<typeof dialog> | null = null,
    opening = false;
  /** The open card's own actions, for its buttons and Ctrl+Enter. */
  let sheet: { save(): Promise<void>; unmark(): void; ringed(): boolean; typed(): boolean; saving(): boolean } | null = null;
  let asking: ReturnType<typeof dialog> | null = null;
  /** Close the card. With words typed or rings drawn, ask first (U1.5): Esc, Hủy, the X and the overlay all come here. */
  function close() {
    // Save was pressed, and dropping the note would not call it back: the card goes with the answer, or stays with why.
    if (!modal || sheet?.saving()) return;
    if (!sheet?.typed()) return modal.close();
    if (asking) return;
    const a = (asking = dialog({
      kind: "alert",
      title: t("Discard the note you are writing?"),
      description: t("The text and the ring on the picture will be lost."),
      name: "note-discard",
      className: "st-note-discard",
      footer: [
        button({ variant: "outline", onClick: () => a.close(), attrs: { data: { cancel: "true" } } }, t("Keep writing")),
        button(
          {
            variant: "destructive",
            onClick: () => {
              a.close();
              modal?.close();
            },
          },
          t("Discard the note"),
        ),
      ],
      onClose: () => (asking = null),
    }));
    a.open();
  }
  /** `spot`: what the note is about, from 0 to 1 across and down the picture; it is ringed already. */
  async function open(spot?: { x: number; y: number }) {
    if (modal || opening) return;
    opening = true;
    host.freeze(true);
    const now = async () => ({ where: host.where(), frame: await grab(host.canvas), under: host.under?.() });
    const { where, frame, under } = await now()
      .catch((e: unknown) => {
        host.freeze(false);
        throw e;
      })
      .finally(() => (opening = false));
    const pic = h("div", { data: { hook: "note-picture" }, class: "st-note-pic" }),
      ink = h("canvas");
    ink.width = frame.width;
    ink.height = frame.height;
    pic.append(frame, ink);
    // Drag on the picture to ring what you mean.
    const g = ink.getContext("2d")!;
    let from: { x: number; y: number } | null = null,
      marks: { x: number; y: number; w: number; h: number; under: Under[] }[] = [];
    const at = (e: PointerEvent) => {
      const b = ink.getBoundingClientRect();
      return { x: ((e.clientX - b.left) / b.width) * ink.width, y: ((e.clientY - b.top) / b.height) * ink.height };
    };
    const paint = (extra?: { x: number; y: number; w: number; h: number }) => {
      g.clearRect(0, 0, ink.width, ink.height);
      g.strokeStyle = tokenColour("--st-ink-pen");
      g.lineWidth = Math.max(3, ink.width / 320);
      for (const m of extra ? [...marks, extra] : marks) {
        g.beginPath();
        g.ellipse(m.x + m.w / 2, m.y + m.h / 2, Math.abs(m.w / 2) + 1, Math.abs(m.h / 2) + 1, 0, 0, Math.PI * 2);
        g.stroke();
      }
    };
    /** The ring as the stage's camera has it. */
    const line = (m: { x: number; y: number; w: number; h: number }) =>
      Array.from({ length: 32 }, (_, i): [number, number] => {
        const a = (i / 16) * Math.PI;
        return [((m.x + (m.w / 2) * (1 + Math.cos(a))) / ink.width) * 2 - 1, 1 - ((m.y + (m.h / 2) * (1 + Math.sin(a))) / ink.height) * 2];
      });
    const box = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y });
    const wide = ink.height * 0.09,
      ringed = spot && { x: spot.x * ink.width - wide / 2, y: spot.y * ink.height - wide / 2, w: wide, h: wide },
      given = ringed && { ...ringed, under: under?.(line(ringed)) ?? [] };
    if (given) marks.push(given), paint();
    ink.onpointerdown = (e) => {
      if (saving) return;
      from = at(e);
      ink.setPointerCapture(e.pointerId);
    };
    ink.onpointermove = (e) => from && paint(box(from, at(e)));
    ink.onpointerup = (e) => {
      if (!from) return;
      const m = box(from, at(e));
      if (Math.abs(m.w) + Math.abs(m.h) > 12) marks.push({ ...m, under: under?.(line(m)) ?? [] });
      from = null;
      paint();
      offs();
      told();
    };
    const text = textarea({ class: "read-only:text-dim", placeholder: keyText(t("What needs fixing? (Ctrl+Enter to save)")), "aria-label": t("Note text") });
    const save = button({ cmd: "notes.save" }, t("Save")),
      unmark = button({ variant: "outline", cmd: "notes.unmark" }, t("Clear the ring")),
      cancel = button({ variant: "outline", cmd: "notes.close" }, t("Cancel"));
    const hint = h("small", { class: "st-note-hint", data: { hook: "note-hint" } });
    /** What the rings mean, one line each; before the first, how to draw one. */
    const told = () => {
      const named = marks.filter((m) => m.under.length);
      hint.replaceChildren(...(named.length ? named.map((m) => h("span", { class: "block" }, ringText(m.under))) : [t("Drag on the picture to ring what needs fixing.")]));
    };
    told();
    // Says that the note is being saved, in the hint's place.
    const status = h("p", { data: { hook: "note-saving" }, class: "m-0 text-sm", role: "status" });
    // A save that failed: why, and that nothing is lost. Read out at once; gone when the next save starts.
    const why = h("strong", { class: "font-semibold" });
    const problem = h("p", { data: { hook: "note-problem" }, class: "m-0 flex flex-col gap-1 text-sm text-danger", role: "alert", hidden: true }, why, h("span", null, t("Your note is still here: press Save to try again.")));
    // While the card has words or a ring, F5 or closing the tab asks first, and Ctrl+S says that the note is not saved: it
    // is no part of the project's document (HU7).
    const untrack = trackUnsaved({ label: keyText(t("Note being written (Ctrl+Enter to save)")), changed: () => !!sheet?.typed(), outside: true, into() {}, discard: () => modal?.close() });
    modal = dialog({
      title: t("New note"),
      description: whereText(where, host.arenas),
      name: "note",
      className: "st-note",
      body: h("div", { class: "st-note-card" }, pic, h("div", { class: "st-note-side" }, text, hint, status, problem)),
      footer: [unmark, cancel, save],
      // Esc, the X and the overlay: ask first when there is something to lose.
      canClose() {
        if (!sheet?.typed()) return true;
        close();
        return false;
      },
      onClose() {
        modal = null;
        sheet = null;
        asking?.close();
        untrack();
        host.freeze(false);
      },
    });
    modal.open();
    // One card is one note: its id and its first entry are made once (a save whose answer was lost may be stored), a save on
    // its way is not started again (Ctrl+Enter pressed twice wrote the note twice), and a save that comes back closes its
    // own card, not one opened since.
    const card = modal,
      id = newId();
    let saving = false,
      born = "";
    // Nothing more is taken while the save is on its way: words typed and rings drawn then would not be in the note, and
    // would go with the card.
    const lock = (on: boolean) => {
      saving = text.readOnly = hint.hidden = on;
      status.textContent = on ? t("Saving the note…") : "";
      offs();
    };
    const offs = () => {
      const busy = saving && t("The note is being saved");
      for (const b of [save, cancel]) offWhy(b, busy);
      offWhy(unmark, busy || (!marks.length && t("Nothing is ringed yet")));
    };
    offs();
    const commit = async () => {
      if (saving) return;
      if (!text.value.trim()) {
        text.focus();
        return;
      }
      problem.hidden = true;
      // Saved from the question whether to drop it: that is the answer.
      asking?.close();
      lock(true);
      const out = h("canvas");
      out.width = frame.width;
      out.height = frame.height;
      const o = out.getContext("2d")!;
      o.drawImage(frame, 0, 0);
      o.drawImage(ink, 0, 0);
      const now = (born ||= new Date().toISOString()),
        n: Note = {
          id,
          created: now,
          updated: now,
          status: "new",
          text: text.value.trim(),
          ...where,
          history: [{ at: now, status: "new" }],
        },
        rings = marks.map((m) => m.under).filter((u) => u.length);
      if (rings.length) n.rings = rings;
      try {
        await put(n, out.toDataURL("image/jpeg", 0.85));
        card.close();
        toast(t("Note saved{x}", { x: online ? "" : t(" (in the browser)") }));
        host.saved(n);
      } catch (e) {
        lock(false);
        why.textContent = failure(e);
        problem.hidden = false;
        // The button pressed went off and lost the focus.
        if (!card.content.contains(document.activeElement)) save.focus();
      }
    };
    // Ctrl+Enter is the command notes.save (apps/studio/ui/keymap.ts lets a card's own commands through); Esc closes
    // the dialog; typed keys stop at the portal, short of the fight.
    sheet = {
      save: commit,
      ringed: () => marks.length > 0,
      typed: () => !!text.value.trim() || marks.some((m) => m !== given),
      saving: () => saving,
      unmark() {
        if (saving) return;
        marks = [];
        paint();
        offs();
        told();
      },
    };
  }

  // ---- The list -------------------------------------------------------------
  const head = h("div", { class: "st-notes-head" }),
    which = h("div", { class: "chips" }),
    // Rows the arrows step between (apps/studio/ui/keymap.ts): each card's first button, not its actions.
    list = h("div", { class: "st-notes", data: { rows: ".st-notecard-go" } }),
    foot = h("div", { class: "st-notes-foot" });
  const filters: [Filter, string][] = [
    ["open", t("Not done")],
    ["item", t("Item on view")],
    ["all", t("All")],
    ["new", t("New", "note")],
    ["working", t("In work")],
    ["fixed", t("Waiting for you")],
    ["reopened", t("Reopened")],
    ["done", t("Done")],
  ];
  const passes = (n: Note, f: Filter, here?: string) =>
    f === "all" || (f === "open" ? n.status !== "done" : f === "item" ? about(n) === here : n.status === f);
  for (const [f, label] of filters) {
    which.append(button({ variant: "bare", cmd: "notes.filter", args: f, attrs: { data: { filter: f } } }, label, h("b", { class: "st-n" })));
  }
  const write = button({ cmd: "notes.open", attrs: { class: "w-full", title: t("Note on this frame (N)") } }, icon("pencil"), t("New note"));
  head.append(write, which);
  pane.append(head, list, foot);

  /** 0 open, 1 open but about an item the Studio no longer has, 2 closed. */
  const rank = (n: Note) => (n.status === "done" ? 2 : host.known(n.item) ? 0 : 1);
  /** One note's row: its button back to the note's place, then the actions its state allows. */
  function card(n: Note) {
    // The state is data-status only: as a class, "fixed" is Tailwind's position: fixed, and the card left the list.
    const el = h("div", { class: "st-notecard", data: { note: n.id, status: n.status } });
    // The row's own button is the line that names the place: Enter or a click goes back to where the note was written
    // (notes.go), and so does a click anywhere on the card; its words are text, to be selected and copied. A note about
    // an item that left the Studio has nowhere to go: its button stays, to be reached, and says so.
    const where = whereText(n, host.arenas).replace(/(\d) s\b/, "$1\u00a0s"),
      said = "note-words-" + n.id;
    const go = button(
      { variant: "bare", cmd: "notes.go", args: n.id, attrs: { class: "st-notecard-go", title: rank(n) === 1 ? t("This item is no longer in the Studio") : t("Go to where this note is"), "aria-describedby": said } },
      h("small", null, [n.history?.[0]?.by, where].filter(Boolean).join(" · ")),
    );
    const read = h("div", { class: "st-notecard-read" });
    read.addEventListener("click", (e) => {
      if (go.contains(e.target as Node) || !getSelection()?.isCollapsed) return;
      void commands.run("notes.go", n.id);
    });
    const src = n.thumb ?? pictures.get(n.id) ?? (n.shot ? API + "/" + n.shot + "?v=" + encodeURIComponent(n.updated) : "");
    if (src) {
      const img = h("img", { alt: "" });
      img.src = src;
      img.loading = "lazy";
      read.append(img);
    }
    const words = h("div", { class: "st-notecard-text" });
    words.append(h("span", { class: "st-pill" }, LABEL[n.status]), h("p", { id: said, data: { hook: "note-words" }, class: "st-notecard-body" }, n.text), go);
    // HU12: a list that another program wrote is read as it comes.
    for (const under of n.rings ?? []) if (under?.[0]) words.append(h("small", { data: { hook: "note-ring" } }, ringText(under)));
    if (n.reply) words.append(h("p", { data: { hook: "note-reply" }, class: "st-reply" }, t("Fixed: {reply}", { reply: n.reply.replace(/^Đã sửa:\s*/, "") })));
    read.append(words);
    el.append(read);
    const act = h("div", { data: { hook: "note-actions" }, class: "st-notecard-act" });
    if (n.status === "fixed") {
      act.append(button({ variant: "bare", cmd: "notes.accept", args: n.id }, "OK"), button({ variant: "bare", cmd: "notes.reopen", args: n.id }, t("Not yet", "button")));
    }
    if (rank(n) === 0 && n.reply && host.before(n))
      act.append(button({ variant: "bare", cmd: "version.note", args: n.id, attrs: { title: t("See the clip as it was when the note was written, over the clip as it is now") } }, t("Before and now")));
    if (rank(n) === 0) act.append(button({ variant: "bare", cmd: "notes.link", args: n.id, attrs: { title: t("Copy the address that opens the Studio at this note") } }, t("Copy the link")));
    if (rank(n) === 0) act.append(button({ variant: "bare", cmd: "agent.ask", args: { note: n.id }, attrs: { title: t("Ask an agent about this note, or to do what it asks") } }, t("Ask an agent")));
    // Nothing to go back to and nothing left to fix: the note can only be closed.
    if (rank(n) === 1) act.append(button({ variant: "bare", cmd: "notes.dismiss", args: n.id }, t("Close the note")));
    if (act.childElementCount) el.append(act);
    return el;
  }
  /** What the list was last drawn from: the same means no DOM write (a poll that found nothing new, a refresh). */
  let drawn = "";
  function draw() {
    const here = about(host.where());
    const key = [rev, filter, here, online, notes.map((n) => rank(n) + (host.before(n) ? "b" : "")).join("")].join("|");
    if (key === drawn) return;
    drawn = key;
    for (const b of which.children as HTMLCollectionOf<HTMLElement>) {
      const f = b.dataset.filter as Filter,
        count = notes.filter((n) => passes(n, f, here)).length;
      // Studio v2 L6: a filter is a toggle: aria-pressed beside the old class.
      pressed(b, f === filter);
      b.querySelector(".st-n")!.textContent = String(count);
      // A state nobody is in needs no button.
      b.hidden = f in LABEL && !count && f !== filter;
    }
    const rows = notes
      .filter((n) => passes(n, filter, here))
      .reverse()
      // Open notes first, then those about items no longer here, closed notes last; each group newest first.
      .sort((a, b) => rank(a) - rank(b));
    // The focus inside the list stays on the same note's same button through a redraw (or the row at its place).
    const had = list.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null,
      hadNote = had?.closest<HTMLElement>("[data-note]")?.dataset.note,
      hadCmd = had?.dataset.cmd,
      hadAt = had ? [...list.querySelectorAll(".st-notecard-go")].indexOf(had.closest("[data-note]")?.querySelector(".st-notecard-go") as Element) : -1;
    // Rows by key (apps/studio/ui/dom.ts keyed): a card whose note did not change is kept as it is, picture and all. What
    // comes from an older copy (a delivery) is one more entry, while the time of the last change stays.
    type Row = { key: string; make: () => HTMLElement };
    const items: Row[] = [];
    if (!rows.length) {
      const say = notes.length ? (filter === "open" ? t("Every note is done.") : t("No notes here.")) : t("No notes yet. Press N while looking to write one.");
      items.push({ key: "empty:" + say, make: () => emptyState({ compact: true, say }) });
    }
    let gone = false;
    for (const n of rows) {
      if (rank(n) === 1 && !gone) {
        gone = true;
        items.push({ key: "gone", make: () => h("h4", { data: { hook: "note-group" }, class: "st-notegroup" }, t("Item no longer in the Studio")) });
      }
      items.push({ key: [n.id, n.updated, n.status, n.history?.length, rank(n), pictures.has(n.id), host.before(n)].join("|"), make: () => card(n) });
    }
    keyed(list, items, (r) => r.key, (r) => r.make());
    if (had && !list.contains(document.activeElement)) {
      const at = hadNote ? list.querySelector<HTMLElement>(`[data-note="${CSS.escape(hadNote)}"]`) : null;
      const back =
        (at && hadCmd && at.querySelector<HTMLElement>(`[data-cmd="${CSS.escape(hadCmd)}"]`)) ||
        at?.querySelector<HTMLElement>(".st-notecard-go") ||
        [...list.querySelectorAll<HTMLElement>(".st-notecard-go")].at(Math.max(0, Math.min(hadAt, list.querySelectorAll(".st-notecard-go").length - 1)));
      back?.focus();
    }
    foot.replaceChildren();
    foot.append(h("small", null, online ? t("Kept in the project's notes folder (annotations). Read again whenever this panel opens.") : t("No project server: notes are kept in the browser.")));
    if (!online && notes.length) {
      foot.append(button({ variant: "bare", cmd: "notes.export" }, t("Export notes")));
    }
    const kind = tab();
    if (kind) kind.dataset.count = String(notes.filter((n) => n.status !== "done").length || "");
  }
  /** "Chưa được": what is still wrong, in a dialog (Studio v2 L3b, in place of the browser's prompt box). */
  function reopen(n: Note) {
    const text = textarea({ rows: 4 });
    const f = field({ label: t("What is still wrong?"), control: text, hint: t("Leave empty to only reopen it.") });
    const done = () => {
      d.close();
      void setStatus(n, "reopened", text.value.trim());
    };
    const d = dialog({
      title: t("Reopen the note"),
      description: n.text.split("\n")[0],
      body: f.root,
      footer: [button({ variant: "outline", onClick: () => d.close() }, t("Cancel")), button({ onClick: done }, t("Reopened"))],
    });
    d.open();
  }
  /** `n` may be older than what is stored (an agent answers, another window is used): the server joins the two (saveNote() in
   *  apps/api/notes.ts), and what it answers is what shows. */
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

  // Studio v2 L1: every button and key of the notes is a command (apps/studio/ui/commands.ts).
  const group = t("Notes"),
    byId = (id: unknown) => notes.find((n) => n.id === id);
  commands.add(
    { id: "notes.open", title: t("Note on this frame"), group, keys: ["N"], enabled: () => !onlyLook(), why: onlyLook, run: (spot) => open(spot as { x: number; y: number } | undefined) },
    { id: "notes.save", title: t("Save the note"), group, keys: ["Ctrl+Enter"], scope: ["global", "text"], dialog: true, enabled: () => !!sheet, run: () => sheet?.save() },
    { id: "notes.unmark", title: t("Clear the ring on the picture"), group, dialog: true, enabled: () => !!sheet?.ringed(), run: () => sheet?.unmark() },
    { id: "notes.close", title: t("Cancel the note being written"), group, dialog: true, enabled: () => !!modal, run: close },
    {
      id: "notes.filter",
      title: t("Filter the notes"),
      group,
      run(f) {
        if (!filters.some(([x]) => x === f)) return;
        filter = f as Filter;
        draw();
      },
    },
    {
      id: "notes.go",
      title: t("Go to a note's place"),
      group,
      enabled: () => notes.length > 0,
      why: () => t("No notes yet"),
      run(id) {
        const n = byId(id);
        if (!n) return;
        if (!host.known(n.item)) return void toast(t("This note's item is no longer in the Studio; the note can only be closed."));
        return host.restore(n);
      },
    },
    { id: "notes.accept", title: t("Fixed note: OK"), group, run: (id) => byId(id) && setStatus(byId(id)!, "done") },
    {
      id: "notes.reopen",
      title: t("Fixed note: not yet"),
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
    { id: "notes.dismiss", title: t("Close the note of a removed item"), group, run: (id) => byId(id) && setStatus(byId(id)!, "done", t("This item is no longer in the Studio.")) },
    { id: "notes.link", title: t("Copy the note's link"), group, run: (id) => byId(id) && host.copyLink(byId(id)!) },
    {
      id: "notes.export",
      title: t("Export the notes as JSON"),
      group,
      run() {
        // The pictures go with the notes, inline as before U1.5, so an export reads the same.
        const out = notes.map((n) => (n.thumb || !pictures.has(n.id) ? n : { ...n, thumb: pictures.get(n.id) }));
        saveJson("studio-notes.json", out, 2);
      },
    },
  );
  // Ctrl+K: the filters, and the notes still open to go back to.
  offer("notes.filter", () => filters.map(([f, label]) => ({ label, args: f })));
  offer("notes.go", () =>
    notes
      .filter((n) => n.status !== "done" && host.known(n.item))
      .slice(-20)
      .reverse()
      .map((n) => ({ label: `${gist(n)} · ${roomOf(n) ? (n.clipName ?? n.clip) : n.itemName}`, args: n.id })),
  );
  void load();
  return {
    open: () => open(),
    close,
    /** A note is being written, or its picture is being taken for it. */
    get writing() {
      return opening || !!modal;
    },
    refresh: () => draw(),
    reload: () => load(),
    /** Goes up each time the list changes: the timeline's ticks and the tree's counts compare it, not the notes. */
    get rev() {
      return rev;
    },
    get notes() {
      return notes;
    },
    /** Compare the timing of a cut without passing the editor a note's text or picture. */
    clipTimes: (item: string) => notes.flatMap((n) => n.item === item && n.clip && !roomOf(n) && (n.t !== undefined || n.frame !== undefined)
      ? [{ clip: n.clip, time: n.t ?? n.frame! / (n.fps || 30) }] : []),
    get online() {
      return online;
    },
  };
}
