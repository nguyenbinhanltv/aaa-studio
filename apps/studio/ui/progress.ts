// Studio v2 L3a: the visible side of tasks.ts. Each running task gets a bar (role=progressbar, aria-valuenow 1..N),
// "n / N" and a "Dừng" button; controls that must wait are disabled with the reason, read out by their name.
//   taskPanel()               the list of running task bars (keyed: a bar is made once, then only its numbers change)
//   taskBar(task)             the bar of one task, for a window of its own
//   lockWhileBusy(btn, why?)  btn is aria-disabled with `why` (else the job running, named) as its title and description
//                             while an exclusive task runs (U1.4: a background task, the agent's request, locks nothing);
//                             a third argument gives the task that does not lock it. Returns what ends the watch
//   taskBadge(hide)           U1.4: the running task in the top bar, "Đo tất cả 3 / 12" (opens the bottom panel) and
//                             Dừng, shown while `hide` is false: the shell's bottom panel, where the bars are, is closed
// Writes go through store effects, so a task stepping many times in a frame redraws once.
import { t } from "../lang";
import { h, keyed, uid } from "./dom";
import { effect, text, type Read } from "./store";
import { progress } from "./bits";
import { button, offReason, type ButtonOptions } from "./button";
import { busy, busyWhy, tasks, type Task } from "./tasks";

const stops = new WeakMap<Element, () => void>();

/** "Dừng" of a task. A job that must first end what it plays (Đo tất cả) says that it is stopping. */
function stopButton(task: Task, o: ButtonOptions) {
  const word = () => (task.signal.aborted && task.kind === "exclusive" ? t("Stopping…") : t("Stop"));
  const b = button({ ...o, cmd: "task.cancel", args: task.id }, word());
  task.signal.addEventListener("abort", () => b.replaceChildren(word()));
  return b;
}

export function taskBar(task: Task) {
  const p = progress(task.label, task.total);
  const count = h("span", { class: "ui-task-count" });
  const root = h(
    "div",
    { class: "ui-task", data: { task: task.id } },
    h("div", { class: "ui-task-head" }, h("span", { class: "ui-task-label" }, task.label), count, stopButton(task, { variant: "outline", size: "sm", attrs: { "data-stop": task.id } })),
    p.root,
  );
  const a = text(count, () => `${task.done()} / ${task.total}`);
  const b = effect(() => p.set(task.done()));
  stops.set(root, () => (a(), b()));
  return root;
}

export function taskPanel() {
  const root = h("div", { data: { hook: "tasks" }, class: "ui-tasks", role: "region", "aria-label": t("Running tasks") });
  effect(() => {
    const now = tasks();
    for (const el of [...root.children]) if (!now.some((t) => t.id === (el as HTMLElement).dataset.task)) stops.get(el)?.();
    keyed(root, now, (t) => t.id, taskBar);
    root.hidden = now.length === 0;
  });
  return root;
}

export function lockWhileBusy(btn: HTMLButtonElement, why?: string, spare?: () => Task | null) {
  // aria-disabled, not disabled: the button keeps its Tab stop, so the reason is read out when it is reached.
  const note = h("span", { class: "ui-sr-only", id: uid("busy") }),
    own = btn.title;
  btn.addEventListener("click", (e) => btn.getAttribute("aria-disabled") === "true" && e.stopImmediatePropagation(), true);
  return effect(() => {
    const now = busy(),
      job = now === spare?.() ? null : now,
      say = job ? (why ?? busyWhy(job)!) : (offReason(btn) ?? own);
    if (job && note.textContent !== say) note.textContent = say;
    if (job && !note.isConnected) btn.after(note);
    if (job) btn.setAttribute("aria-disabled", "true"), btn.setAttribute("aria-describedby", note.id);
    else btn.removeAttribute("aria-disabled"), btn.removeAttribute("aria-describedby");
    // Its own title comes back after; nothing is written while the state stays the same.
    if (btn.title !== say) btn.title = say;
  });
}

/** U1.4: the first running task (an exclusive one before a background one) in the top bar while `hide` is false. Its
 *  label and count open the bottom panel (command ui.show, panel:dock); Dừng stops it (task.cancel). Rebuilt only when
 *  the task changes; the count is one text node written when it changes. */
export function taskBadge(hide: Read<boolean>) {
  const label = h("span", { class: "ui-taskbadge-label" }),
    count = h("span", { class: "ui-taskbadge-count" }),
    open = button({ variant: "bare", cmd: "ui.show", args: "panel:dock", attrs: { class: "ui-taskbadge-open", title: t("Open the bottom panel: the progress of the running task") } }, label, " ", count),
    root = h("div", { class: "ui-taskbadge", role: "group", "aria-label": t("Running tasks"), data: { ui: "tasks-top" }, hidden: true }, open);
  let shown: Task | null = null,
    stop: HTMLButtonElement | null = null;
  const first = () => busy() ?? tasks()[0] ?? null;
  effect(() => {
    const task = first();
    const off = !task || hide();
    if (root.hidden !== off) root.hidden = off;
    if (task === shown) return;
    shown = task;
    stop?.remove();
    stop = task && stopButton(task, { variant: "bare", attrs: { class: "ui-taskbadge-stop", title: t("Stop {label}", { label: task.label }) } });
    if (stop) root.append(stop);
    if (task) root.dataset.task = task.id;
    if (label.textContent !== (task?.label ?? "")) label.textContent = task?.label ?? "";
  });
  text(count, () => {
    const t = first();
    if (!t) return "";
    const more = tasks().length - 1;
    return `${t.done()} / ${t.total}` + (more > 0 ? ` (+${more})` : "");
  });
  return root;
}
