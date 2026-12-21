// Studio v2 L3a: the visible side of tasks.ts. Each running task gets a bar (role=progressbar, aria-valuenow 1..N),
// "n / N" and a "Dừng" button; controls that must wait are disabled with the reason, read out by their name.
//   taskPanel()               the list of running task bars (keyed: a bar is made once, then only its numbers change)
//   lockWhileBusy(btn, why)   btn is aria-disabled with `why` as its title and description while any task runs
// Writes go through store effects, so a task stepping many times in a frame redraws once.
import { h, keyed, uid } from "./dom";
import { effect, text } from "./store";
import { progress } from "./bits";
import { button } from "./button";
import { tasks, type Task } from "./tasks";

const stops = new WeakMap<Element, () => void>();

function bar(t: Task) {
  const p = progress(t.label, t.total);
  const count = h("span", { class: "ui-task-count" });
  const root = h(
    "div",
    { class: "ui-task", data: { task: t.id } },
    h("div", { class: "ui-task-head" }, h("span", { class: "ui-task-label" }, t.label), count, button({ variant: "outline", size: "sm", cmd: "task.cancel", args: t.id, attrs: { "data-stop": t.id } }, "Dừng")),
    p.root,
  );
  const a = text(count, () => `${t.done()} / ${t.total}`);
  const b = effect(() => p.set(t.done()));
  stops.set(root, () => (a(), b()));
  return root;
}

export function taskPanel() {
  const root = h("div", { class: "ui-tasks", role: "region", "aria-label": "Việc đang chạy" });
  effect(() => {
    const now = tasks();
    for (const el of [...root.children]) if (!now.some((t) => t.id === (el as HTMLElement).dataset.task)) stops.get(el)?.();
    keyed(root, now, (t) => t.id, bar);
    root.hidden = now.length === 0;
  });
  return root;
}

export function lockWhileBusy(btn: HTMLButtonElement, why = "Đang có việc dài chạy: chờ xong hoặc bấm Dừng.") {
  // aria-disabled, not disabled: the button keeps its Tab stop, so the reason is read out when it is reached.
  const note = h("span", { class: "ui-sr-only", id: uid("busy") }, why),
    own = btn.title;
  btn.addEventListener("click", (e) => btn.getAttribute("aria-disabled") === "true" && e.stopImmediatePropagation(), true);
  effect(() => {
    const busy = tasks().length > 0;
    if (busy && !note.isConnected) btn.after(note);
    if (busy) btn.setAttribute("aria-disabled", "true"), btn.setAttribute("aria-describedby", note.id);
    else btn.removeAttribute("aria-disabled"), btn.removeAttribute("aria-describedby");
    // Its own title comes back after; nothing is written while the state stays the same.
    if (btn.title !== (busy ? why : own)) btn.title = busy ? why : own;
  });
}
