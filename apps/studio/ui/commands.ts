// Studio v2 L1: one table of commands. A button (data-cmd), a key (apps/studio/ui/keymap.ts) and a call from
// window.__studio.commands.run(id) all reach the same run().
// U1.1: a button or a key runs it through fire(): a failure shows as an error message with the command's title
// (apps/studio/ui/errors.ts) and still rejects, as before, for the console and the tests.
import { t } from "../lang";
import { report } from "./errors";
import { tabbables } from "./dom";
/** Where a key works: anywhere outside text fields, with the stage focused, in a list or tree, while typing, or while the
 *  page has given its keys away (apps/studio/arenas/hands.ts): to whoever has them ("captured"), or only to the fight of
 *  the Training room ("room") or to a moveset somebody plays ("set"). So Esc can leave either, by a command of its own. */
export type Scope = "global" | "viewport" | "list" | "text" | "captured" | "room" | "set";
export interface Command {
  id: string;
  title: string;
  group: string;
  run(args?: unknown): unknown;
  /** Off: the key passes on and run() does nothing. */
  enabled?(): boolean;
  /** Studio v2 L7: why it is off now, in a few words, for the Ctrl+K palette. */
  why?(): string | undefined;
  /** What its key says while it is off (HU22); nothing, and the key passes on. */
  tells?(): string | undefined;
  /** Other words Ctrl+K finds it by. */
  also?: string;
  /** "Space", "R", "ArrowLeft", "Ctrl+Enter", "?" (a symbol as typed, whatever Shift it took). */
  keys?: string[];
  scope?: Scope | Scope[];
  /** The key also works while a card (the guide, a note) is open. */
  dialog?: boolean;
  /** Held down, the key runs again. */
  repeat?: boolean;
  /** U4.4: the key also works in a text field nobody has typed in since it took the focus (a new mark's note box),
   *  whose own undo has nothing to take back. */
  untouched?: boolean;
  /** HU7: its key, Ctrl with a letter, is taken before every other rule of the keymap: over every dialog and card too. */
  anywhere?: boolean;
  /** The name of a command that went, kept for scripts (docs/development/studio-hooks.md, "Changing the contract"): has()
   *  and run() know it, no list, palette or guide shows it. */
  old?: boolean;
}
export interface CommandInfo {
  id: string;
  title: string;
  group: string;
  keys: string[];
  scope: Scope[];
  enabled: boolean;
}

const all = new Map<string, Command>();
/** U1.1 tests (__studio.errors.failCommand): commands whose next run throws before it starts. */
const faults = new Set<string>();
const scopes = (c: Command): Scope[] => (Array.isArray(c.scope) ? c.scope : [c.scope ?? "global"]);

/** U3.12: two commands that one key press could both reach. */
export interface KeyConflict {
  key: string;
  ids: [string, string];
  /** Where both fit: the places of where() in apps/studio/ui/keymap.ts. */
  where: string[];
}
/** A key in one spelling: modifiers in a fixed order, a letter in capitals, no Shift on a symbol (keymap.ts takes "?"
 *  as typed, whatever Shift it took). */
const spelling = (spec: string) => {
  const parts = spec.split("+"),
    base = parts.pop()!,
    symbol = base.length === 1 && !/[A-Za-z0-9]/.test(base);
  return [...["Ctrl", "Alt", "Shift"].filter((m) => parts.includes(m) && !(symbol && m === "Shift")), base.length === 1 ? base.toUpperCase() : base].join("+");
};
/** The places a key works for these scopes, as fits() in keymap.ts reads them. */
const reach = (s: readonly Scope[]) =>
  [
    (s.includes("captured") || s.includes("room")) && "room",
    (s.includes("captured") || s.includes("set")) && "set",
    s.includes("text") && "text",
    (s.includes("global") || s.includes("list")) && "list",
    (s.includes("global") || s.includes("viewport")) && "viewport",
    s.includes("global") && "control",
  ].filter((x): x is string => !!x);
/** U3.12 (A Palette L2): pairs of commands with the same key in a place both reach. The keymap runs the one registered
 *  first, so the other never runs from its key. `tests/studio-ui.mjs keys` fails on any pair. */
export function keyConflicts(list: readonly { id: string; keys: readonly string[]; scope: readonly Scope[] }[]): KeyConflict[] {
  const out: KeyConflict[] = [],
    seen = new Map<string, { id: string; where: string[] }[]>();
  for (const c of list) {
    const where = reach(c.scope);
    for (const key of new Set(c.keys.map(spelling))) {
      const before = seen.get(key) ?? [];
      for (const b of before) {
        const both = b.where.filter((w) => where.includes(w));
        if (both.length) out.push({ key, ids: [b.id, c.id], where: both });
      }
      seen.set(key, [...before, { id: c.id, where }]);
    }
  }
  return out;
}

export const commands = {
  /** Register commands; the returned function takes these same ones out again (a project session's dispose). */
  add(...list: Command[]) {
    for (const c of list) {
      if (all.has(c.id)) throw new Error("command registered twice: " + c.id);
      all.set(c.id, c);
    }
    // U3.12: a key another command already takes in the same place, told while developing (the keys test fails on it).
    if (import.meta.env.DEV) for (const k of commands.conflicts()) if (list.some((c) => k.ids.includes(c.id))) console.warn(`key ${k.key}: ${k.ids.join(" and ")} (${k.where.join(", ")})`);
    return () => {
      for (const c of list) if (all.get(c.id) === c) all.delete(c.id);
    };
  },
  has: (id: string) => all.has(id),
  all: () => [...all.values()].filter((c) => !c.old),
  scopes,
  list: (): CommandInfo[] =>
    commands.all().map((c) => ({ id: c.id, title: c.title, group: c.group, keys: c.keys ?? [], scope: scopes(c), enabled: c.enabled?.() ?? true })),
  /** U3.12: the key conflicts of the table as it is now (a workspace or a room that registers later counts once it has). */
  conflicts: () => keyConflicts([...all.values()].map((c) => ({ id: c.id, keys: c.keys ?? [], scope: scopes(c) }))),
  /** Runs at once (up to its first await), so a click's effects are there when it returns. */
  async run(id: string, args?: unknown) {
    const c = all.get(id);
    if (!c) throw new Error("no such command: " + id);
    if (c.enabled && !c.enabled()) return undefined;
    if (faults.delete(id)) throw new Error(t("Test error of the command {id}", { id }));
    return c.run(args);
  },
  /** For the tests: the next run of `id` throws, without running it. */
  fault(id: string) {
    faults.add(id);
  },
};

/** Run a command from a button or a key: a failure is shown with the command's title, then rejects on (unhandled, as a
 *  plain `void commands.run()` did), so the console and the tests still see it. */
export function fire(id: string, args?: unknown) {
  return commands.run(id, args).catch((e: unknown) => {
    report(all.get(id)?.title ?? id, e);
    throw e;
  });
}

let releases = 0;
/** Take the focus off a control on purpose, as Esc does, also when the button that had it has just gone: no button pressed
 *  before gives it to another any more. */
export function release(e?: HTMLElement) {
  releases++;
  e?.blur();
}

/** A button pressed from the keyboard may go, or go off, with what it did ("Đặt vào cảnh", the last Undo), and the focus
 *  with it: Tab would start again from the top of the page. This gives the focus to the control after it in its region, to
 *  the one in its place where the region was drawn again, else to the last one before it, unless something else took it. */
function keepPlace(b: HTMLElement) {
  const region = b.closest('[data-dialog], [role="tabpanel"], [data-ui]') ?? document.body,
    around = tabbables(region),
    at = around.indexOf(b),
    since = releases;
  const there = (x: HTMLElement) => x.isConnected && !x.matches(":disabled") && !x.closest("[inert]") && x.checkVisibility();
  return () => {
    const now = document.activeElement;
    if (since !== releases || (now && now !== document.body && now !== b) || there(b)) return;
    const left = tabbables(region),
      after = around[at + 1];
    (after && there(after) ? after : (left[at] ?? left.at(-1)))?.focus();
  };
}

/** Make a button run a command: it carries the command's id in data-cmd. */
export function bind<B extends HTMLElement>(b: B, id: string, args?: unknown, stop = false) {
  b.dataset.cmd = id;
  b.onclick = (e) => {
    if (stop) e.stopPropagation();
    const keep = e.detail === 0 && document.activeElement === b && keepPlace(b);
    const done = fire(id, args);
    if (!keep) return;
    // For what is drawn at once, for a panel that follows in its own time, and when a command that takes long is done. A
    // failure stays unhandled, as above.
    const soon = () => {
      requestAnimationFrame(() => requestAnimationFrame(keep));
      setTimeout(keep, 500);
    };
    soon();
    void done.finally(soon);
  };
  return b;
}
