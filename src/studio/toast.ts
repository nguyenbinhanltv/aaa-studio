// The studio's own short messages, in place of the game's banner (#notice is hidden by studio.css).
// Studio v2 L3b, after shadcn/ui's Toast (Sonner, MIT, LICENSES/shadcn-ui.txt): a stack of at most three at the top
// of the window, newest last; each is role=status (an error is role=alert) and may carry one action button, such as
// "Hoàn tác" after a delete that can be taken back (8 s, plan section 6). A plain message goes after 1.8 s.
import { h } from "./ui/dom";
import { button } from "./ui/button";

interface ToastOptions {
  /** An error is read out at once (role=alert) and stays 6 s. */
  error?: boolean;
  /** One button; pressing it runs `run` and closes the message. */
  action?: { label: string; run(): void };
  /** How long it stays, ms. */
  ms?: number;
}

const MAX = 3;
let stack: HTMLElement | null = null;
const shown: { el: HTMLElement; timer: number }[] = [];

function drop(t: { el: HTMLElement; timer: number }) {
  const i = shown.indexOf(t);
  if (i < 0) return;
  shown.splice(i, 1);
  clearTimeout(t.timer);
  t.el.remove();
}

/** Show a message; returns the function that closes it early. */
export function toast(text: string, o: ToastOptions = {}) {
  if (!stack) document.body.append((stack = h("section", { class: "st-toasts", "aria-label": "Thông báo" })));
  let t!: { el: HTMLElement; timer: number };
  const el = h(
    "div",
    { class: "st-flash", role: o.error ? "alert" : "status", data: { kind: o.error ? "error" : undefined } },
    h("span", null, text),
    o.action &&
      button(
        {
          variant: "outline",
          size: "sm",
          onClick: () => {
            drop(t);
            o.action!.run();
          },
        },
        o.action.label,
      ),
  );
  t = { el, timer: 0 };
  stack.append(el);
  shown.push(t);
  while (shown.length > MAX) drop(shown[0]);
  t.timer = window.setTimeout(() => drop(t), o.ms ?? (o.action ? 8000 : o.error ? 6000 : 1800));
  return () => drop(t);
}
