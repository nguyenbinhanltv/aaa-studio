// Whether this window is open to agents, and what one does in it (docs/planning/agent-access.md, AX6). Loaded with the
// Studio; the line itself, the mark in the top bar and what an agent can do come with the first press of the switch
// (line.ts). Nothing of it is stored: a window that is loaded again is closed.
import { signal, type Read } from "../ui/store";

export interface Work {
  /** The program's name. */
  by: string;
  /** What it does, in the user's language. */
  what: string;
}
const open = signal(false),
  work = signal<Work | null>(null);
export const openToAgents: Read<boolean> = open;
export const agentWorks: Read<Work | null> = work;

/** What line.ts does while the window is open. */
interface Line {
  /** Close the window to agents; `why` is told to the user. */
  close(why?: string): void;
  /** The user pressed something: the sound an agent's work held back is theirs again. */
  touched(): void;
}
let line: Line | null = null;
export function lineIs(now: Line | null) {
  line = now;
  open.set(!!now);
  if (!now) work.set(null);
}
export const worksOn = (now: Work | null) => work.set(now);

export const closeToAgents = (why?: string) => (line ? (line.close(why), true) : false);
/** A key was pressed anywhere (ui/keymap.ts asks first): while an agent works, Esc stops it, whatever is open. */
export function agentKey(e: Pick<KeyboardEvent, "key">) {
  if (!line) return false;
  if (e.key !== "Escape" || !work.peek()) return line.touched(), false;
  closeToAgents("stopped");
  return true;
}
