// Studio v2 L1: one table of commands. A button (data-cmd), a key (apps/studio/ui/keymap.ts) and a call from
// window.__studio.commands.run(id) all reach the same run().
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
    return c.run(args);
  },
};

/** Make a button run a command: it carries the command's id in data-cmd. */
export function bind<B extends HTMLElement>(b: B, id: string, args?: unknown, stop = false) {
  b.dataset.cmd = id;
  b.onclick = (e) => {
    if (stop) e.stopPropagation();
    void commands.run(id, args);
  };
  return b;
}
