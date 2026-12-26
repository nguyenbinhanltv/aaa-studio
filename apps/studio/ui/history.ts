// Studio v2 L6: undo and redo for every edit of a parameter (plan section 6, "Hoàn tác, xác nhận, việc dài").
// An entry is the action already done, written as the two commands that take it back and do it again; a setting is
// taken back to the value it had (a Bloom toggle is set back to on), not toggled blind.
//   push(entry)   after the change; an entry with the mergeKey of the open one on top replaces its redo and keeps
//                 its undo, so one drag of a slider (60 input events) is one entry until seal() closes it
//   seal()        the gesture ended (the slider's change event, Enter in a number box)
//   undo(), redo() Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y outside text fields (the commands are apps/studio/mount/undo.ts's)
//   begin(), during(f), end(), cancel()   a drag (gesture.ts): the entries pushed inside during() are its own, and one that is
//                 given up, or ends where it began, takes them back and leaves both stacks as they were
//   take(entry)   the "Hoàn tác" of a message: undoes that entry even when newer ones lie on top of it
//   made, holds() the message's side of it (apps/studio/toast.ts): the entry pushed just now, and whether it is still done
// While an entry is undone or redone, push() is ignored, so the code it calls may record as it always does.
// 100 entries deep.
//
// U4.4 scoped undo: every entry carries the scope it was made in, `{ project, ws, item }` (the item is the Studio's
// item, or in Xưởng nhân vật the character chosen there; scope() says how to read it). Ctrl+Z and Ctrl+Shift+Z take
// the newest entry of the scope now and leave the others where they are, so Ctrl+Z in Nhân vật cannot undo a field of
// Xưởng nhân vật; next() says how many newer entries of other places were left, for the notice. An entry `by:
// "workspace"` (a stage or bar setting) belongs to its workspace whatever the item. A new entry clears what could be
// redone in its own scope only. An entry whose undo or redo throws stays where it was, and the error goes on. One that
// asks a server answers with a promise: when it was refused (false), the entry goes back where it was.

/** Where an entry was made: the project, the workspace id and the item (or the workshop's character). */
export interface Scope {
  project: string;
  ws: string;
  item: string;
}

export interface Entry {
  /** What the user did, in words ("Sân Lưới trung tính", "uProgress"). */
  label: string;
  /** A change that a server keeps answers whether it was saved; false puts the step back. */
  undo: (() => void) | (() => Promise<boolean>);
  redo: (() => void) | (() => Promise<boolean>);
  /** Entries with the same key merge while the top one is open (one slider, one colour well). */
  mergeKey?: string;
  /** "item" (the default): the item in its workspace; "workspace": the workspace whatever the item. */
  by?: "item" | "workspace";
  /** The scope, when the change began before an await (push reads the scope now otherwise). */
  scope?: Scope;
}

const DEPTH = 100;
type Open = Entry & { sealed?: boolean; scope: Scope };
const done: Open[] = [],
  undone: Open[] = [];
let replaying = false,
  soon = false,
  made: Entry | null = null;
/** The drag that runs: its entries, what they took from the redo stack (and from where) and what they pushed out at the
 *  bottom; `ours` while its own code runs, so a job that ends meanwhile keeps its step. */
let drag: { own: Open[]; redo: [number, Open][]; dropped: Open[] } | null = null,
  ours = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());
/** The entry is the one just made, until the code that pushed it has finished. */
function just(e: Entry) {
  made = e;
  queueMicrotask(() => (made = null));
  return e;
}

const NOWHERE: Scope = { project: "", ws: "", item: "" };
let where: () => Scope = () => NOWHERE;
let named: (s: Scope, here: Scope) => string = (s) => s.ws;

/** The entry belongs to this scope: Ctrl+Z here may take it. */
const mine = (e: Open, here: Scope) => e.scope.project === here.project && e.scope.ws === here.ws && (e.by === "workspace" || e.scope.item === here.item);
const same = (a: Scope, b: Scope) => a.project === b.project && a.ws === b.ws && a.item === b.item;
/** Index of the newest entry of `here` in a stack, -1 if none. */
function newest(stack: Open[], here: Scope) {
  for (let i = stack.length - 1; i >= 0; i--) if (mine(stack[i], here)) return i;
  return -1;
}

/** True, or a promise of whether the step was saved, for one that asks a server. */
type Moved = boolean | Promise<boolean>;

/** Run the undo or redo of entry `i` of a stack and move it to the other one (`to` null: it is dropped). It leaves at
 *  once, so the next press takes the next one, and comes back when its server refused it. */
function replay(from: Open[], i: number, to: Open[] | null, way: "undo" | "redo"): Moved {
  const e = from[i];
  let answer: unknown;
  replaying = true;
  try {
    answer = e[way]();
  } finally {
    replaying = false;
  }
  from.splice(i, 1);
  to?.push(e);
  changed();
  if (!(answer instanceof Promise)) return true;
  const back = () => {
    if (from.includes(e)) return; // pressed back meanwhile
    const at = to?.indexOf(e) ?? -1;
    if (at >= 0) to!.splice(at, 1);
    from.splice(i, 0, e);
    changed();
  };
  return answer.then(
    (saved) => saved !== false || (back(), false),
    (error) => {
      back();
      throw error;
    },
  );
}

/** Move the newest entry of the scope now from one stack to the other, running its undo or redo; an entry that
 *  throws stays where it was. */
function move(from: Open[], to: Open[], way: "undo" | "redo"): Moved {
  const i = newest(from, where());
  if (i < 0) return false;
  from[i].sealed = true;
  return replay(from, i, to, way);
}

export const history = {
  /** Record an action just done; returns the entry it went into (the top one, when it merged). */
  push(e: Entry): Entry {
    if (replaying) return e;
    const scope = e.scope ?? where();
    const entry: Open = { ...e, scope },
      dragged = ours ? drag : null;
    // What could be redone in this scope is gone (for good, unless it is a drag's doing); other places keep theirs.
    if (drag && !dragged) drag.redo = drag.redo.filter(([, r]) => !mine(r, scope));
    for (let i = undone.length - 1; i >= 0; i--)
      if (mine(undone[i], scope)) {
        dragged?.redo.push([i, undone[i]]);
        undone.splice(i, 1);
      }
    const top = done.at(-1);
    if (top && e.mergeKey !== undefined && top.mergeKey === e.mergeKey && !top.sealed && same(top.scope, scope)) {
      top.redo = e.redo;
      top.label = e.label;
      changed();
      return just(top);
    }
    if (top) top.sealed = true;
    done.push(entry);
    dragged?.own.push(entry);
    const oldest = done.length > DEPTH && done.shift();
    if (oldest) dragged?.dropped.push(oldest);
    changed();
    return just(entry);
  },
  /** A drag begins: what it does is a step of its own. */
  begin() {
    history.seal();
    drag = { own: [], redo: [], dropped: [] };
  },
  /** Run a part of the drag: the entries pushed here are its own. With no drag it only runs. */
  during<T>(f: () => T): T {
    const was = ours;
    ours = !!drag;
    try {
      return f();
    } finally {
      ours = was;
    }
  },
  /** The drag stands. */
  end() {
    history.seal();
    drag = null;
  },
  /** The drag is given up, or ended where it began: its entries are undone and gone, and what could be redone still can.
   *  True when it had one. Ctrl+Z may have taken them, with the button still down: then that stands, and can be redone. */
  cancel(): boolean {
    const d = drag;
    drag = null;
    if (!d?.own.length) return false;
    if (!d.own.some((e) => done.includes(e))) return true;
    for (const e of d.own.reverse()) {
      const at = done.indexOf(e),
        back = undone.indexOf(e);
      if (at >= 0) void replay(done, at, null, "undo");
      // Ctrl+Z took it with the button still down.
      else if (back >= 0) undone.splice(back, 1);
    }
    while (d.dropped.length && done.length < DEPTH) done.unshift(d.dropped.pop()!);
    for (const [i, e] of d.redo.reverse()) if (!d.own.includes(e)) undone.splice(i, 0, e);
    changed();
    return true;
  },
  /** Close the open entry: the next push starts a new one, whatever its key. */
  seal() {
    const top = done.at(-1);
    if (top) top.sealed = true;
  },
  /** Undo the newest entry of the scope now; false when it has none, or when its server refused. */
  undo: () => move(done, undone, "undo"),
  /** Redo the newest undone entry of the scope now; false when it has none, or when its server refused. */
  redo: () => move(undone, done, "redo"),
  /** Undo this one entry (a message's "Hoàn tác"), wherever it was made: on top it leaves for the redo stack; deeper,
   *  it is undone and dropped. */
  take(e: Entry): Moved {
    const i = done.indexOf(e as Open);
    if (i < 0) return false;
    return replay(done, i, i === done.length - 1 ? undone : null, "undo");
  },
  /** The entry the code running now has pushed: a message it shows ("Đã xóa … · Hoàn tác") is about that step. */
  get made() {
    return made;
  },
  /** The entry is done and take() can undo it; false once it was undone, or left the bottom of the stack. */
  holds: (e: Entry) => done.includes(e as Open),
  /** An entry is being undone or redone now. */
  get replaying() {
    return replaying;
  },
  /** The labels of the scope now, oldest first: what Ctrl+Z and Ctrl+Shift+Z would take next is the last of each. */
  list(): { undo: string[]; redo: string[] } {
    const here = where();
    return { undo: done.filter((e) => mine(e, here)).map((e) => e.label), redo: undone.filter((e) => mine(e, here)).map((e) => e.label) };
  },
  /** Every entry of both stacks, oldest first, with its scope and whether it is of the scope now. */
  rows() {
    const here = where();
    const row = (e: Open) => ({ label: e.label, ...e.scope, by: e.by ?? "item", here: mine(e, here) });
    return { undo: done.map(row), redo: undone.map(row) };
  },
  /** What Ctrl+Z ("undo") or Ctrl+Shift+Z ("redo") would do now: the label it takes (null: none in this scope), how
   *  many newer entries of other places it leaves, and those places' names (newest first, once each). With nothing
   *  in this scope, `skipped` counts every entry of that stack. */
  next(way: "undo" | "redo"): { label: string | null; skipped: number; places: string[] } {
    const here = where(),
      stack = way === "undo" ? done : undone,
      i = newest(stack, here),
      above = stack.slice(i + 1).reverse(),
      places = [...new Set(above.map((e) => named(e.scope, here)))];
    return { label: i < 0 ? null : stack[i].label, skipped: above.length, places };
  },
  /** The scope now, as push() records it. */
  here: (): Scope => where(),
  /** Say how to read the scope now, and how to name another one in a notice ("Xưởng nhân vật", "Tacet"). */
  scope(now: () => Scope, name?: (s: Scope, here: Scope) => string) {
    where = now;
    if (name) named = name;
  },
  /** The scope may have changed (another workspace, item or character): the watchers read list() again, once, after
   *  the code that called this (often an effect) has finished. */
  moved() {
    if (soon) return;
    soon = true;
    queueMicrotask(() => {
      soon = false;
      changed();
    });
  },
  /** Called after every change of the two stacks, and after moved(). */
  watch(f: () => void) {
    listeners.add(f);
    return () => listeners.delete(f);
  },
};
