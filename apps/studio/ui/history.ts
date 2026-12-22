// Studio v2 L6: undo and redo for every edit of a parameter (plan section 6, "Hoàn tác, xác nhận, việc dài").
// An entry is the action already done, written as the two commands that take it back and do it again; for the
// scene's buttons the inverse command, not the state inside (a Bloom toggle is undone by toggling it again).
//   push(entry)   after the change; an entry with the mergeKey of the open one on top replaces its redo and keeps
//                 its undo, so one drag of a slider (60 input events) is one entry until seal() closes it
//   seal()        the gesture ended (the slider's change event, Enter in a number box)
//   undo(), redo() Ctrl+Z, Ctrl+Shift+Z and Ctrl+Y outside text fields (the commands are apps/studio/mount/commands.ts's)
//   take(entry)   the "Hoàn tác" of a message: undoes that entry even when newer ones lie on top of it
// While an entry is undone or redone, push() is ignored, so the code it calls may record as it always does.
// 100 entries deep; a new entry clears what could be redone.

export interface Entry {
  /** What the user did, in words ("Sân Lưới trung tính", "uProgress"). */
  label: string;
  undo(): void;
  redo(): void;
  /** Entries with the same key merge while the top one is open (one slider, one colour well). */
  mergeKey?: string;
}

const DEPTH = 100;
type Open = Entry & { sealed?: boolean };
const done: Open[] = [],
  undone: Open[] = [];
let replaying = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((f) => f());

function replay(e: Entry, way: "undo" | "redo") {
  replaying = true;
  try {
    e[way]();
  } finally {
    replaying = false;
  }
}

export const history = {
  /** Record an action just done; returns the entry it went into (the top one, when it merged). */
  push(e: Entry): Entry {
    if (replaying) return e;
    undone.length = 0;
    const top = done.at(-1);
    if (top && e.mergeKey !== undefined && top.mergeKey === e.mergeKey && !top.sealed) {
      top.redo = e.redo;
      top.label = e.label;
      changed();
      return top;
    }
    if (top) top.sealed = true;
    done.push({ ...e });
    if (done.length > DEPTH) done.shift();
    changed();
    return done.at(-1)!;
  },
  /** Close the open entry: the next push starts a new one, whatever its key. */
  seal() {
    const top = done.at(-1);
    if (top) top.sealed = true;
  },
  undo(): boolean {
    const e = done.pop();
    if (!e) return false;
    e.sealed = true;
    replay(e, "undo");
    undone.push(e);
    changed();
    return true;
  },
  redo(): boolean {
    const e = undone.pop();
    if (!e) return false;
    replay(e, "redo");
    done.push(e);
    changed();
    return true;
  },
  /** Undo this one entry (a message's "Hoàn tác"): on top it is an ordinary undo; deeper, it is undone and dropped. */
  take(e: Entry): boolean {
    const i = done.indexOf(e as Open);
    if (i < 0) return false;
    if (i === done.length - 1) return history.undo();
    done.splice(i, 1);
    replay(e, "undo");
    changed();
    return true;
  },
  /** An entry is being undone or redone now. */
  get replaying() {
    return replaying;
  },
  /** The labels, oldest first: what Ctrl+Z and Ctrl+Shift+Z would take next is the last of each. */
  list: () => ({ undo: done.map((e) => e.label), redo: undone.map((e) => e.label) }),
  /** Called after every change of the two stacks. */
  watch(f: () => void) {
    listeners.add(f);
    return () => listeners.delete(f);
  },
};
