// Studio v2 L3a: long jobs ("Đo tất cả", "Quét tất cả", the Compare buttons in loop L3b) as tasks with a count
// and a stop. A task is { id, label, done, total, cancel() }; its AbortSignal is checked by the job between items.
//   const t = startTask("Đo tất cả", n); for (...) { if (t.signal.aborted) break; ...; t.step() } t.end()
// `tasks` is the signal of running tasks: the progress bars (progress.ts) and `__studio.tasks` (loop L3b) read it.
import { signal, type Read, type Signal } from "./store";

export interface Task {
  id: string;
  label: string;
  total: number;
  /** Items finished so far: a signal, so bars redraw at most once a frame. */
  done: Read<number>;
  signal: AbortSignal;
  step(n?: number): void;
  cancel(): void;
  /** The job finished or stopped: the task leaves the list. */
  end(): void;
}

const list: Signal<Task[]> = signal<Task[]>([]);
export const tasks: Read<Task[]> = list;

let next = 0;
export function startTask(label: string, total: number): Task {
  const ctl = new AbortController();
  const done = signal(0);
  const t: Task = {
    id: `task-${++next}`,
    label,
    total,
    done,
    signal: ctl.signal,
    step: (n = 1) => done.set(Math.min(total, done.peek() + n)),
    cancel: () => ctl.abort(),
    end: () => list.set(list.peek().filter((x) => x !== t)),
  };
  list.set([...list.peek(), t]);
  return t;
}
