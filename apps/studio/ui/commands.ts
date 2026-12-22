// Studio v2 L1: one table of commands. A button (data-cmd), a key (apps/studio/ui/keymap.ts) and a call from
// window.__studio.commands.run(id) all reach the same run().
// U1.1: a button or a key runs it through fire(): a failure shows as an error message with the command's title
// (apps/studio/ui/errors.ts) and still rejects, as before, for the console and the tests.
import { report } from "./errors";
/** Where a key works: anywhere outside text fields, with the stage focused, in a list or tree, while typing,
 *  or while the Phòng tập has the controls (apps/studio/arenas/mode.ts). */
export type Scope = "global" | "viewport" | "list" | "text" | "captured";
export interface Command {
  id: string;
  title: string;
  group: string;
  run(args?: unknown): unknown;
  /** Off: the key passes on and run() does nothing. */
  enabled?(): boolean;
  /** Studio v2 L7: why it is off now, in a few words, for the Ctrl+K palette. */
  why?(): string | undefined;
  /** "Space", "R", "ArrowLeft", "Ctrl+Enter", "?" (a symbol as typed, whatever Shift it took). */
  keys?: string[];
  scope?: Scope | Scope[];
  /** The key also works while a card (the guide, a note) is open. */
  dialog?: boolean;
  /** Held down, the key runs again. */
  repeat?: boolean;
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

export const commands = {
  /** Register commands; the returned function takes these same ones out again (a project session's dispose). */
  add(...list: Command[]) {
    for (const c of list) {
      if (all.has(c.id)) throw new Error("command registered twice: " + c.id);
      all.set(c.id, c);
    }
    return () => {
      for (const c of list) if (all.get(c.id) === c) all.delete(c.id);
    };
  },
  has: (id: string) => all.has(id),
  all: () => all.values(),
  scopes,
  list: (): CommandInfo[] =>
    [...all.values()].map((c) => ({ id: c.id, title: c.title, group: c.group, keys: c.keys ?? [], scope: scopes(c), enabled: c.enabled?.() ?? true })),
  /** Runs at once (up to its first await), so a click's effects are there when it returns. */
  async run(id: string, args?: unknown) {
    const c = all.get(id);
    if (!c) throw new Error("no such command: " + id);
    if (c.enabled && !c.enabled()) return undefined;
    if (faults.delete(id)) throw new Error("Lỗi thử của lệnh " + id);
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

/** Make a button run a command: it carries the command's id in data-cmd. */
export function bind<B extends HTMLElement>(b: B, id: string, args?: unknown, stop = false) {
  b.dataset.cmd = id;
  b.onclick = (e) => {
    if (stop) e.stopPropagation();
    void fire(id, args);
  };
  return b;
}
