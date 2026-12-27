// Studio v2 L3a: long jobs ("Đo tất cả", "Quét tất cả", the Compare buttons in loop L3b) as tasks with a count
// and a stop. A task is { id, label, kind, done, total, cancel() }; its AbortSignal is checked by the job between items.
//   const t = startTask("Đo tất cả", n); for (...) { if (t.signal.aborted) break; ...; t.step() } t.end()
// `tasks` is the signal of running tasks: the progress bars (progress.ts) read it; `__studio.tasks` (apps/studio/api.ts)
// lists and cancels them.
// U1.4 (docs/planning/studio-upgrade.md): a task has a kind. An `exclusive` job drives the stage or the timeline (Đo tất
// cả, Quét tất cả, Lấy mọi frame, Chuỗi frame, So sánh): one at a time, and while one runs every other exclusive job's
// command is off (`job()`) and its button locked (progress.ts lockWhileBusy). A `background` task only reports work done
// elsewhere (the agent's request in Xưởng nhân vật, which may run for many minutes): it shows a bar and Dừng, locks nothing.
import { t } from "../lang";
import { needPicture } from "../../../packages/renderer/covered";
import { takeStage } from "../agent/state";
import { computed, effect, signal, type Read, type Signal } from "./store";
import { commands, type Command } from "./commands";

export type TaskKind = "exclusive" | "background";
export interface Task {
  id: string;
  label: string;
  kind: TaskKind;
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
/** U1.4: the exclusive job running now, or null. Exclusive commands (`job()`) and locked buttons follow it. */
export const busy: Read<Task | null> = computed(() => list().find((t) => t.kind === "exclusive") ?? null);
/** Why an exclusive job cannot start now, in a few words (a command's `why`, a locked button's title). */
export const busyWhy = (task = busy()) => (task ? t("{label} is running: wait for it or press Stop.", { label: task.label }) : undefined);
/** The line of a place that is still empty and asks for a press. While a job runs those buttons are locked: it says so then. */
export function asks(line: string): Text {
  const node = document.createTextNode(line);
  effect(() => {
    node.data = busyWhy() ?? line;
  });
  return node;
}

let next = 0;
/** An agent's call that has the stage ends when an `exclusive` job begins, and the camera and the clip are as the user has them
 *  before the job reads either. `ends` false: not for one that begins by itself and leaves the stage as it finds it. */
export function startTask(label: string, total: number, kind: TaskKind = "exclusive", ends = true): Task {
  const ctl = new AbortController();
  const done = signal(0);
  // It drives the stage and reads what is drawn: a page opened over it meanwhile does not stop the drawing.
  const seen = kind === "exclusive" ? needPicture() : () => {};
  const t: Task = {
    id: `task-${++next}`,
    label,
    kind,
    total,
    done,
    signal: ctl.signal,
    step: (n = 1) => done.set(Math.min(total, done.peek() + n)),
    cancel: () => ctl.abort(),
    end: () => (seen(), list.set(list.peek().filter((x) => x !== t))),
  };
  list.set([...list.peek(), t]);
  if (kind === "exclusive" && ends) takeStage(t);
  return t;
}

/** U1.4: a command that starts an exclusive job. It is off while another exclusive job runs (its key passes on, the
 *  palette shows it locked with the reason), whatever runs it: a button, a key, Ctrl+K or `__studio.commands.run`. */
export function job(c: Command): Command {
  return { ...c, enabled: () => !busy() && (c.enabled?.() ?? true), why: () => busyWhy() ?? c.why?.() };
}

/** What `__studio.tasks.list()` gives: plain numbers, no signals. */
export const taskInfo = () => list.peek().map((t) => ({ id: t.id, label: t.label, kind: t.kind, done: t.done.peek(), total: t.total }));
/** Stop a task by id (its "Dừng" button, `__studio.tasks.cancel`). */
export const cancelTask = (id: string) => list.peek().find((t) => t.id === id)?.cancel();
commands.add({
  id: "task.cancel",
  title: t("Stop the running task"),
  group: t("Long tasks"),
  enabled: () => list.peek().length > 0,
  why: () => t("no long task is running"),
  run: (id) => cancelTask(String(id)),
});
