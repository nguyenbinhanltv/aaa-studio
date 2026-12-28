// Who has the keyboard and the mouse, if not the page: the fight of the Training room (./mode.ts has its flag), or a
// moveset that somebody plays on the stage of any workspace. What means "the page does not have the keys" asks here: the
// keys, the guide, the rail, the folded panels, the address, the question of a save, a film, an agent. What means the
// fight itself asks mode: it opens the Training room, and the fight listens with it.
import { commands } from "../ui/commands";
import { mode } from "./mode";

/** null: the page has them itself. */
export type Hands = "room" | "set" | null;

/** Gives the stage back as it was. It calls giveBack() before it puts anything back: from there on the page is as ever. */
type Leave = () => unknown;
let set: { leave: Leave; going?: Promise<void> } | null = null,
  /** The last time a moveset left, for who asks while its stage is still put back. */
  last = Promise.resolve();
const listeners = new Set<() => void>();
function change(to: typeof set) {
  set = to;
  for (const fn of listeners) fn();
}
async function goes(mine: NonNullable<typeof set>) {
  try {
    await mine.leave();
  } finally {
    // Also when it failed: nobody is left without a keyboard.
    if (set === mine) change(null);
  }
}

export const hands = {
  get who(): Hands {
    return mode.captured ? "room" : set && "set";
  },
  /** A moveset takes them. `leave` is called when somebody else needs them, and may take its time. */
  take(leave: Leave) {
    if (hands.who) throw new Error("the keys are taken: " + hands.who);
    change({ leave });
  },
  /** The moveset has them no longer. For its `leave` alone: everybody else, its own Esc too, calls leave() below, so that who
   *  asks meanwhile waits for the stage. */
  giveBack() {
    if (set) change(null);
  },
  /** Whoever has them leaves, once, however often it is asked. Done when the stage is as it was; at once when nobody has. */
  leave(): Promise<void> {
    if (mode.captured) return commands.run("practice.leave", true).then(() => {});
    if (!set) return last;
    const going = (set.going ??= goes(set));
    last = going.catch(() => {});
    return going;
  },
  /** Called when somebody takes them or gives them back, the fight too; returns the call that stops it. */
  on(fn: () => void) {
    const off = mode.on(() => fn());
    listeners.add(fn);
    return () => {
      off();
      listeners.delete(fn);
    };
  },
};
