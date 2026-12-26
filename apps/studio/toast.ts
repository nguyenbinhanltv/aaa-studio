// The studio's own short messages, in place of the game's banner (#notice is hidden by studio.css).
// Studio v2 L3b, after shadcn/ui's Toast (Sonner, MIT, LICENSES/shadcn-ui.txt): a stack at the top of the viewport,
// newest last; a message may carry an action button, such as "Hoàn tác" after a delete that can be taken back, or two ways
// on (HU1: "Thử lại" and "Tải lại trang"). Two are one message with an action in every rule below.
// U1.3 (docs/planning/studio-upgrade.md, Toasts L1-L2):
//   - one live region, `section[data-ui="toasts"]` (aria-live polite), made once and kept: a screen reader hears each
//     message added to it. An error is role=alert, read at once;
//   - a message stays by its length: 1.5 s plus 60 ms a character, at least 4 s (8 s for an error or a message with an
//     action), at most 12 s. Every timer pauses while the pointer is over the stack or the focus is in it;
//   - a message with an action shown right after a step ("Đã xóa … · Hoàn tác") goes once that step is undone another way
//     (Ctrl+Z): its button would do nothing;
//   - at most three. A new message pushes out the oldest one without an action; an action is pushed out only by a newer
//     action (three actions and a plain message make four for a while);
//   - the same words again (a button that is refused, pressed twice) take the place of the message that shows them: it comes
//     in anew, last, with its whole time. One with an action stays, as each has its own step to take back, unless it is an
//     error, which is about no step: what failed again is said once (HU1).
// U1.1: showFaults() turns the error channel (apps/studio/ui/errors.ts) into error messages with "Chép chi tiết"; one about
// a part of the page that did not come says what helps, with "Tải lại trang" before it (HU1, apps/studio/ui/chunks.ts).
import { t } from "./lang";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { RELOAD, gone, why } from "./ui/chunks";
import { onFault, report } from "./ui/errors";
import { history } from "./ui/history";

interface Action {
  label: string;
  run(): void;
}
/** One button, or two. */
export type Actions = Action | readonly [Action, Action];
interface ToastOptions {
  /** An error is read out at once (role=alert). */
  error?: boolean;
  /** Its button or buttons; pressing one runs its `run` and closes the message. */
  action?: Actions;
  /** How long it stays, ms (by default from its length). */
  ms?: number;
}

const MAX = 3;
interface Shown {
  el: HTMLElement;
  text: string;
  error: boolean;
  action: boolean;
  timer: number;
  /** Time left, ms, counted from `since` while the timer runs. */
  left: number;
  since: number;
  /** Stop watching the step it is about. */
  unwatch?(): void;
}
const shown: Shown[] = [];
let stack: HTMLElement | null = null;
let hovered = false,
  focused = false;

/** How long a message stays, ms. */
const lasts = (text: string, o: ToastOptions) => o.ms ?? Math.max(o.action || o.error ? 8000 : 4000, Math.min(12000, 1500 + 60 * text.length));

function start(t: Shown) {
  t.since = performance.now();
  t.timer = window.setTimeout(() => drop(t), t.left);
}
/** Pause every timer while the stack is pointed at or focused; start them again, at least 1.5 s each, when it is not. */
function sync() {
  const held = hovered || focused,
    now = performance.now();
  for (const t of shown) {
    if (held && t.timer) {
      clearTimeout(t.timer);
      t.timer = 0;
      t.left = Math.max(1500, t.left - (now - t.since));
    } else if (!held && !t.timer) start(t);
  }
  stack?.toggleAttribute("data-paused", held);
}

function drop(t: Shown) {
  const i = shown.indexOf(t);
  if (i < 0) return;
  shown.splice(i, 1);
  clearTimeout(t.timer);
  t.unwatch?.();
  // The focus inside a message that goes (its action pressed) leaves no focus to wait for; nor does a pointer over an
  // empty stack.
  const hadFocus = t.el.contains(document.activeElement);
  t.el.remove();
  if (hadFocus) focused = false;
  if (!shown.length) hovered = false;
  sync();
}

/** The live region, made once and kept in the page. */
function region() {
  if (!stack) {
    const s = (stack = h("section", { class: "st-toasts", "aria-label": t("Notifications"), "aria-live": "polite", data: { ui: "toasts" } }));
    const set = (hover: boolean, focus: boolean) => ((hovered = hover), (focused = focus), sync());
    s.addEventListener("pointerenter", () => set(true, focused));
    s.addEventListener("pointerleave", () => set(false, focused));
    s.addEventListener("focusin", () => set(hovered, true));
    s.addEventListener("focusout", (e) => set(hovered, s.contains(e.relatedTarget as Node | null)));
  }
  if (!stack.isConnected) document.body.append(stack);
  return stack;
}

/** Show a message; returns the function that closes it early. */
export function toast(text: string, o: ToastOptions = {}) {
  const root = region();
  const again = shown.find((x) => x.text === text && x.error === !!o.error && (x.error || !(x.action || o.action)));
  // Whoever is on a button of the message that goes is then on the same one of the new message.
  const on = again ? [...again.el.querySelectorAll("button")].indexOf(document.activeElement as HTMLButtonElement) : -1;
  if (again) drop(again);
  const ms = lasts(text, o);
  let t!: Shown;
  const el = h(
    "div",
    { class: "st-flash", role: o.error ? "alert" : undefined, data: { hook: "toast", kind: o.error ? "error" : undefined, ms } },
    h("span", null, text),
    [o.action ?? []].flat().map((a: Action) =>
      button(
        {
          variant: "outline",
          size: "sm",
          onClick: () => {
            drop(t);
            a.run();
          },
        },
        a.label,
      ),
    ),
  );
  t = { el, text, error: !!o.error, action: !!o.action, timer: 0, left: ms, since: 0 };
  const step = o.action && !o.error ? history.made : null;
  if (step) t.unwatch = history.watch(() => history.holds(step) || drop(t));
  root.append(el);
  shown.push(t);
  while (shown.length > MAX) {
    const out = shown.find((x) => !x.action && x !== t) ?? (t.action ? shown[0] : null);
    if (!out) break;
    drop(out);
  }
  el.querySelectorAll("button")[on]?.focus();
  if (!hovered && !focused) start(t);
  return () => drop(t);
}

/** U1.1: from now on, errors become error messages: "<where>: <message>" with "Chép chi tiết" (where, message, address,
 *  time, browser, stack). The same text shows at most once in 10 s, unless "Tải lại trang" in it was pressed:
 *  who then stays and tries again is told again. Errors nothing caught count too, once the boot screen
 *  (apps/studio/boot-screen.ts, which shows its own) has gone; they still reach the console as before.
 *  Returns the list of what was shown (the last 20), for __studio.errors.list(). */
export function showFaults() {
  region();
  const log: { title: string; message: string; at: string }[] = [];
  const last = new Map<string, number>();
  onFault(({ title, error }) => {
    const e = error instanceof Error ? error : new Error(String(error));
    const message = e.message || t("Unknown error"),
      text = `${title}: ${gone(e) ? why(e) : message}`,
      now = performance.now();
    if (now - (last.get(text) ?? -Infinity) < 10000) return;
    last.set(text, now);
    const at = new Date().toISOString();
    log.push({ title, message, at });
    if (log.length > 20) log.shift();
    const details = [t("AAA Studio: error"), t("At: {title}", { title }), t("Error: {message}", { message }), t("Address: {href}", { href: location.href }), t("Time: {at}", { at }), t("Browser: {userAgent}", { userAgent: navigator.userAgent }), "Stack:", e.stack ?? t("(none)")].join("\n");
    const copying = { label: t("Copy the details"), run: () => void copy(details) };
    toast(text, { error: true, action: gone(e) ? [{ ...RELOAD, run: () => (last.delete(text), RELOAD.run()) }, copying] : copying });
  });
  const booting = () => !!document.getElementById("st-boot");
  addEventListener("unhandledrejection", (ev) => void (booting() || report(t("Something went wrong"), ev.reason)));
  // A ResizeObserver loop note and other errors without an error object are left to the console.
  addEventListener("error", (ev) => void (ev.error != null && !booting() && report(t("Something went wrong"), ev.error)));
  return log;
}

async function copy(details: string) {
  try {
    await navigator.clipboard.writeText(details);
    toast(t("Error details copied."));
  } catch {
    console.info(details);
    toast(t("Could not copy. The details are in the Console (F12)."));
  }
}
