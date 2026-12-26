// Studio v2 L6: undo and redo for every edit of a parameter (plan section 6, "Hoàn tác, xác nhận, việc dài").
// An entry is the action already done, written as the two commands that take it back and do it again; a setting is
// taken back to the value it had (a Bloom toggle is set back to on), not toggled blind.
//   push(entry)   after the change; an entry with the mergeKey of the open one on top replaces its redo and keeps
//                 its undo, so one drag of a slider (60 input events) is one entry until seal() closes it
//   seal()        the gesture ended (the slider's change event, Enter in a number box)
//   undo(), redo() Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y outside text fields (the commands are apps/studio/mount/undo.ts's)
//   take(entry)   the "Hoàn tác" of a message: undoes that entry even when newer ones lie on top of it
//   begin()       a drag begins. What its change(fn) pushes is the drag's; end() closes that step, cancel() undoes it and
//                 leaves both stacks as they were, with what could be redone before. A drag that ends where it began is
//                 cancelled too. While one is open nothing else is undone or redone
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

/** A drag that changes something while it lasts (apps/studio/ui/gesture.ts says when one ends or is given up). */
export interface Gesture {
  /** Do what the drag does now: the steps this pushes are the drag's own. Another's step that comes meanwhile (an agent's,
   *  a server's answer) is not. */
  change<R>(f: () => R): R;
  end(): void;
  cancel(): void;
}

const DEPTH = 100;
type Open = Entry & { sealed?: boolean; scope: Scope };
/** The drag that is open: its own steps, and both stacks as they were before it. */
interface Dragged {
  own: Open[];
  done: Open[];
  undone: Open[];
}
const done: Open[] = [],
  undone: Open[] = [];
let dragged: Dragged | null = null,
  /** The drag whose change() runs now. */
  within: Dragged | null = null;
let replaying = false,
  soon = false,
  made: Entry | null = null;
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
  if (dragged) return false;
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
    const entry: Open = { ...e, scope };
    // What could be redone in this scope is gone; other places keep theirs.
    for (let i = undone.length - 1; i >= 0; i--) if (mine(undone[i], scope)) undone.splice(i, 1);
    // A drag gives it back when it is given up, unless another's step came in between.
    if (dragged && dragged !== within) dragged.undone = dragged.undone.filter((x) => !mine(x, scope));
    const top = done.at(-1);
    if (top && e.mergeKey !== undefined && top.mergeKey === e.mergeKey && !top.sealed && same(top.scope, scope)) {
      top.redo = e.redo;
      top.label = e.label;
      changed();
      return just(top);
    }
    if (top) top.sealed = true;
    done.push(entry);
    within?.own.push(entry);
    if (done.length > DEPTH) done.shift();
    changed();
    return just(entry);
  },
  /** Close the open entry: the next push starts a new one, whatever its key. */
  seal() {
    const top = done.at(-1);
    if (top) top.sealed = true;
  },
  /** A drag begins: see Gesture. One that is still open is closed as it is. */
  begin(): Gesture {
    history.seal();
    const it: Dragged = (dragged = { own: [], done: done.slice(), undone: undone.slice() });
    return {
      change(f) {
        const outer = within;
        within = it;
        try {
          return f();
        } finally {
          within = outer;
        }
      },
      end() {
        if (dragged === it) dragged = null;
        for (const e of it.own) e.sealed = true;
      },
      cancel() {
        if (dragged !== it) return;
        dragged = null;
        if (!it.own.length) return;
        replaying = true;
        try {
          for (const e of it.own.slice().reverse()) if (done.includes(e)) void e.undo();
        } finally {
          replaying = false;
          const back = (stack: Open[], was: Open[]) => stack.splice(0, stack.length, ...was, ...stack.filter((e) => !was.includes(e) && !it.own.includes(e)));
          back(done, it.done);
          back(undone, it.undone);
          changed();
        }
      },
    };
  },
  /** Undo the newest entry of the scope now; false when it has none, or when its server refused. */
  undo: () => move(done, undone, "undo"),
  /** Redo the newest undone entry of the scope now; false when it has none, or when its server refused. */
  redo: () => move(undone, done, "redo"),
  /** Undo this one entry (a message's "Hoàn tác"), wherever it was made: on top it leaves for the redo stack; deeper,
   *  it is undone and dropped. */
  take(e: Entry): Moved {
    const i = done.indexOf(e as Open);
    if (i < 0 || dragged) return false;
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
