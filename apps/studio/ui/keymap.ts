// Studio v2 L1: the Studio's one key listener (window, capture phase, ahead of the fight's own). A key runs the
// first command (apps/studio/ui/commands.ts) that names it and whose scope fits where the focus is:
//   room      the fight of the Phòng tập has the keys (apps/studio/arenas/hands.ts): only "room" and "captured" keys, the
//             rest go to the fight
//   set       a moveset has them: only "set" and "captured" keys, the rest go to it
//   text      typing in a text field: only "text" keys
//   list      in a list, tree or tab row: "list" and "global" keys (arrows move between its rows)
//   viewport  nothing focused (the stage), or a button of the transport bar, which keeps its Space: "viewport" and
//             "global" keys
//   otherwise a focused control (a button, slider, select): "global" keys; Space and arrows stay the control's, and in a
//             select the letters and digits too
// A taken key goes no further. Focus inside a popup of the kit (`.ui-portal`: dialogs, menus, the command list) leaves
// keys to that component (Studio v2 L3b); only when the popup is one of the Studio's own cards (the guide, a note) do
// its `dialog` commands still run there (Ctrl+Enter saves a note, ? closes the guide), and Esc is always the popup's. A mouse click on a Studio button (or the scrub bar) gives the focus back to the stage, so Space and
// the arrows reach the timeline again; Enter or Space on a focused button keeps it there.
// Studio v2 L6: a treeitem with the focus keeps its arrows, Home, End and letters (not M); Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y
// (apps/studio/mount/undo.ts) are "global", so they undo and redo anywhere but in a text field, where the field's own undo runs.
// U4.4: a text field nobody has typed in since it took the focus (a new mark's note box) lets them through (`untouched`);
// so does a number box whose number was entered and is a step.
// HU7: one command's key goes before all of this (`anywhere`): Ctrl+S.
// Studio v3 F2 (v2 L8, WCAG 2.1.4): single-character shortcuts (a letter, digit or symbol with no Ctrl or Alt: R, N, M,
// ?, 1, [) can be turned off with the command keys.single (the switch in the guide), kept in localStorage under
// vesper_studio_keys_v1; the guide (apps/studio/guide.ts) and the key table of docs/studio/guide.md are made from this table.
import { t } from "../lang";
import { commands, fire, type Command, type Scope } from "./commands";
import { hands } from "../arenas/hands";
import { undoesStep } from "./field";

const SYMBOL: Record<string, string> = { BracketLeft: "[", BracketRight: "]", Comma: ",", Period: ".", Slash: "/", Backslash: "\\" };
/** The key's name as the specs write it: "R", "1", "[", "ArrowLeft". A digit of the number pad is the same digit of the row
 *  while the pad types digits; with Alt it is not, as Windows makes characters of Alt and the pad. */
const named = (e: KeyboardEvent) =>
  /^Key[A-Z]$/.test(e.code)
    ? e.code.slice(3)
    : /^Digit\d$/.test(e.code) || (/^Numpad\d$/.test(e.code) && e.key === e.code.slice(6) && !e.altKey)
      ? e.code.at(-1)!
      : (SYMBOL[e.code] ?? e.code);

function matches(spec: string, e: KeyboardEvent) {
  const parts = spec.split("+"),
    base = parts.pop()!;
  if ((e.ctrlKey || e.metaKey) !== parts.includes("Ctrl") || e.altKey !== parts.includes("Alt")) return false;
  // A symbol as typed: Shift is part of it ("?" is Shift+/ on most layouts).
  if (base.length === 1 && !/[A-Za-z0-9]/.test(base) && e.key === base) return true;
  return named(e) === base && e.shiftKey === parts.includes("Shift");
}

/** HU7: runs the command whose key works anywhere (Ctrl+S saves), whatever is open or has the keys, and says whether this was
 *  it. The browser never gets that key, on a Mac Cmd+S as well: it would save the page, which holds none of the work. A letter
 *  is taken as the keyboard writes it, which is what the browser goes by; where it writes no Latin letters, by its place. */
export function anywhere(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return false;
  const spec = "Ctrl+" + (/^[a-z]$/i.test(e.key) ? e.key.toUpperCase() : named(e)),
    c = commands.all().find((c) => c.anywhere && c.keys?.includes(spec));
  if (!c) return false;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!e.repeat) void fire(c.id);
  return true;
}

// ---- Single-character shortcuts (Studio v3 F2) ----
const KEYS_KEY = "vesper_studio_keys_v1";
let single = true;
try {
  single = (JSON.parse(localStorage.getItem(KEYS_KEY) ?? "{}") as { single?: unknown }).single !== false;
} catch {
  // Unreadable: on.
}
/** A key written as one character with no Ctrl or Alt: "R", "?", "1", "[". */
export const isSingle = (spec: string) => {
  const parts = spec.split("+");
  return parts.at(-1)!.length === 1 && !parts.includes("Ctrl") && !parts.includes("Alt");
};
/** Whether single-character shortcuts run now. */
export const singleKeys = () => single;

const SHOWN: Record<string, string> = { ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓", Escape: "Esc" };
/** A key as the guide and docs/studio/guide.md write it: "Ctrl+→", "Esc", "Shift+F6". */
export const keyLabel = (spec: string) =>
  spec
    .split("+")
    .map((p) => SHOWN[p] ?? p)
    .join("+");
/** On a Mac the Studio's Ctrl is ⌘ (matches() takes either), Alt is ⌥ and Shift is ⇧. */
const MAC = /mac/i.test(navigator.platform);
/** Words with key names in them, as this computer's keyboard names them (UX15): "Hoàn tác (Ctrl+Z)" is "Hoàn tác (⌘Z)"
 *  on a Mac. The documents keep the names of keyLabel(). */
export const keyText = (text: string) => (MAC ? text.replaceAll("Ctrl+", "⌘").replaceAll("Alt+", "⌥").replaceAll("Shift+", "⇧") : text);
/** Where a key works, in words, for a command's scopes (apps/studio/ui/commands.ts). */
export function scopeLabel(s: readonly Scope[]) {
  if (s.length === 1 && s[0] === "room") return t("while the Training room has control");
  if (s.length === 1 && s[0] === "set") return t("while you take control of a character");
  const parts: string[] = [];
  if (s.includes("global")) parts.push(s.includes("text") ? t("everywhere, even while typing") : t("everywhere except while typing"));
  else {
    if (s.includes("viewport")) parts.push(t("on the picture and the transport bar"));
    if (s.includes("list")) parts.push(t("in trees, lists and tab rows"));
    if (s.includes("text")) parts.push(t("even while typing"));
  }
  if (s.includes("captured") && s.length > 1) parts.push(t("in the Training room and while you take control too"));
  return parts.join("; ");
}

const TEXT = /^(text|search|number|email|url|password|tel)$/;
export const typing = (n: Element | null): n is HTMLElement =>
  !!n && (n.tagName === "TEXTAREA" || (n as HTMLElement).isContentEditable || (n.tagName === "INPUT" && TEXT.test((n as HTMLInputElement).type)));
/** U4.4: text fields typed in since they took the focus. One that is not (a new mark's note box, which takes the focus
 *  by itself) lets an `untouched` command's key through: Ctrl+Z there undoes the mark, not an empty field. */
const typed = new WeakSet<EventTarget>();

/** A button of the transport bar: after Play by keyboard, ← → go on from there, frame by frame. */
const BAR = '[data-ui="transport"] button';
/** Keys the focused control keeps, with no Ctrl, Alt or Cmd. A select keeps every letter and digit: they jump to the option
 *  that begins with them. A tree keeps arrows, Home, End and letters (to jump to a row), but the keys that work everywhere,
 *  even while the page has not its keys (M mutes), stay theirs. */
const ownKeys = (e: KeyboardEvent) =>
  e.target instanceof Element &&
  !e.ctrlKey &&
  !e.metaKey &&
  !e.altKey &&
  ((e.target.matches("select") && /^[\p{L}\p{N}]$/u.test(e.key)) ||
    (e.target.matches(BAR) && e.key === " ") ||
    (e.target.matches('[role="treeitem"]') &&
      (/^(Arrow(Up|Down|Left|Right)|Home|End)$/.test(e.key) ||
        (e.key.length === 1 && e.key !== " " && ![...commands.all()].some((c) => commands.scopes(c).includes("captured") && c.keys?.some((k) => matches(k, e)))))));

export function keymap(opts: {
  /** Rows the arrows move between (a tree, a clip list, a tab row). */
  lists: string;
  /** Hears every key before the commands, whatever is open; true: it took the key (Esc stops an agent at work,
   *  apps/studio/agent/state.ts). */
  first(e: KeyboardEvent): boolean;
  /** A card is open (the guide, a note): only `dialog` commands run. */
  dialog(): boolean;
  /** A native modal of its own is open (the dev skill viewer): every key stays with it, no command runs. */
  modal?(): boolean;
  /** Tells the user why a key does nothing now. */
  says(why: string): void;
  /** Where mouse clicks hand the focus back to the stage. */
  shell: HTMLElement;
}) {
  const where = (): Scope | "control" => {
    const a = document.activeElement;
    // Whoever plays may still write: in the search of the guide, or the note of the project.
    if (hands.who) return typing(a) ? "text" : hands.who;
    if (!a || a === document.body || a === document.documentElement || a.tagName === "CANVAS" || a.matches(BAR)) return "viewport";
    if (typing(a)) return "text";
    if (a.closest(opts.lists)) return "list";
    return "control";
  };
  /** The key matches and may run: a single-character one only while those are on. */
  const hit = (spec: string, e: KeyboardEvent) => (single || !isSingle(spec)) && matches(spec, e);
  const fits = (s: Scope[], here: Scope | "control") =>
    here === "room" || here === "set" ? s.includes(here) || s.includes("captured") : here === "text" ? s.includes(here) : s.includes("global") || (here !== "control" && s.includes(here));
  const takes = (c: Command, here: Scope | "control") =>
    fits(commands.scopes(c), here) || (here === "text" && !!c.untouched && !!document.activeElement && (!typed.has(document.activeElement) || undoesStep(document.activeElement)));
  addEventListener("focusin", (e) => e.target && typed.delete(e.target), true);
  addEventListener("input", (e) => e.target && typed.add(e.target), true);

  addEventListener(
    "keydown",
    (e) => {
      if (anywhere(e)) return;
      if (opts.first(e)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (opts.modal?.()) {
        e.stopImmediatePropagation();
        return;
      }
      // A focused tree (apps/studio/tree.ts, Studio v2 L6) moves with its own arrows, Home, End and typed letters.
      if (ownKeys(e)) return;
      const here = where(),
        open = opts.dialog();
      if (e.target instanceof Element && e.target.closest(".ui-portal")) {
        if (!open || e.key === "Escape") return;
        for (const c of commands.all()) {
          if (!c.dialog || !c.keys?.some((k) => hit(k, e)) || !fits(commands.scopes(c), here)) continue;
          if (c.enabled && !c.enabled()) continue;
          e.preventDefault();
          e.stopImmediatePropagation();
          if (!e.repeat || c.repeat) void fire(c.id);
          return;
        }
        return;
      }
      let off: string | undefined;
      for (const c of commands.all()) {
        if (c.anywhere || !c.keys?.some((k) => hit(k, e)) || !takes(c, here) || (open && !c.dialog)) continue;
        if (c.enabled && !c.enabled()) {
          off ??= c.tells?.();
          continue;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat || c.repeat) void fire(c.id);
        return;
      }
      if (off) {
        e.preventDefault();
        return opts.says(off);
      }
      // Nothing reaches the stage from behind a card (typing in it still works: no preventDefault).
      if (open && !hands.who) e.stopImmediatePropagation();
    },
    true,
  );

  // Arrows in a list: the next or previous row that shows. A list whose rows hold more than one button names its rows
  // in data-rows (the notes' cards, U1.5): the arrows go from row to row, and from a row's other button to the next row.
  const move = (by: number) => {
    const a = document.activeElement as HTMLElement | null,
      list = a?.closest<HTMLElement>(opts.lists);
    if (!a || !list) return;
    const rows = [...list.querySelectorAll<HTMLElement>(list.dataset.rows || "button")].filter((n) => !n.hidden && n.offsetParent !== null && !(n as HTMLButtonElement).disabled);
    let at = rows.indexOf(a);
    if (at < 0) at = rows.findIndex((r) => r.parentElement?.contains(a));
    rows[(at + by + rows.length) % rows.length]?.focus();
  };
  commands.add(
    {
      id: "keys.single",
      title: t("Turn single-character shortcuts on or off"),
      group: t("Help"),
      run(on) {
        single = typeof on === "boolean" ? on : !single;
        localStorage.setItem(KEYS_KEY, JSON.stringify({ single }));
        return single;
      },
    },
    { id: "list.next", title: t("Next row in the list"), group: t("Navigation"), keys: ["ArrowDown", "ArrowRight"], scope: "list", repeat: true, run: () => move(1) },
    { id: "list.prev", title: t("Previous row in the list"), group: t("Navigation"), keys: ["ArrowUp", "ArrowLeft"], scope: "list", repeat: true, run: () => move(-1) },
  );

  // A pointer click (detail > 0) on a button, the scrub bar or the lanes' scrub (U3.3): the focus goes back to the stage.
  // Keyboard presses keep it.
  opts.shell.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement | null)?.closest<HTMLElement>("button, .st-scrub, .ui-lanes-scrub");
    if (e.detail > 0 && b && document.activeElement === b) b.blur();
  });
}
