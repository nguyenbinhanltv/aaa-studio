// Studio v2 L3a: Dialog, Alert Dialog and Sheet, behaving as the Radix primitives and the
// WAI-ARIA dialog pattern (MIT, LICENSES/shadcn-ui.txt):
//   role=dialog (alertdialog for kind "alert"), aria-modal, named by its title, described by its description;
//   on open, focus goes to the first control (Cancel in an alert) and the rest of the page is made inert;
//   Tab and Shift+Tab cycle inside; Esc closes (top layer only); focus returns to the element that had it.
//   A press on the overlay closes a dialog or a sheet, not an alert. Dialogs stack: an alert over a sheet.
// Replaces the browser's prompt and confirm boxes in loop L3b. The content element carries `data-dialog`, the
// dialog's `name` when it has one: that is what a test looks for, not its class.
import "./fold";
import { t } from "../lang";
import { h, layer, portal, tabbables, uid } from "./dom";
import { glyph } from "./bits";

export interface DialogOptions {
  title: string;
  description?: string;
  body?: Node | Node[];
  footer?: Node | Node[];
  kind?: "dialog" | "alert" | "sheet";
  side?: "right" | "left" | "top" | "bottom";
  className?: string;
  /** What tests find it by: `[data-dialog="<name>"]`; every dialog has the attribute, empty without a name. */
  name?: string;
  /** The close (X) button, on by default except in an alert. */
  closeButton?: boolean;
  /** The close button's name for assistive technology; "Đóng" by default. */
  closeLabel?: string;
  onClose?: () => void;
  /** Asked before the X, the overlay or Esc closes it; false keeps it open (a note being written asks first, U1.5).
   *  close() called from code always closes. `beside`: by a press on the overlay, which may be a slip of the hand. */
  canClose?: (beside: boolean) => boolean;
}

export function dialog(o: DialogOptions) {
  const kind = o.kind ?? "dialog";
  const titleId = uid("dlg-title"),
    descId = o.description ? uid("dlg-desc") : undefined;
  const close = (beside = false) => {
    if (o.canClose?.(beside) !== false) api.close();
  };
  const x = (o.closeButton ?? kind !== "alert") ? h("button", { type: "button", data: { hook: "dialog-close" }, class: "ui-dialog-x", "aria-label": o.closeLabel ?? t("Close"), on: { click: () => close() } }, glyph("close")) : null;
  const content = h(
    "div",
    {
      class: `ui-dialog ${kind === "sheet" ? "ui-sheet" : ""} ${o.className ?? ""}`.trim(),
      role: kind === "alert" ? "alertdialog" : "dialog",
      "aria-modal": "true",
      "aria-labelledby": titleId,
      "aria-describedby": descId,
      tabIndex: -1,
      data: { dialog: o.name ?? "", side: kind === "sheet" ? (o.side ?? "right") : undefined, state: "open" },
    },
    h("div", { class: "ui-dialog-header" }, h("h2", { data: { hook: "dialog-title" }, class: "ui-dialog-title", id: titleId }, o.title), o.description && h("p", { class: "ui-dialog-desc", id: descId }, o.description)),
    o.body && h("div", { class: "ui-dialog-body" }, o.body),
    o.footer && h("div", { data: { hook: "dialog-footer" }, class: "ui-dialog-footer" }, o.footer),
    x,
  );
  // The focus stays in the window when a press beside it does not close it: outside, the keys are the Studio's (keymap.ts), Esc too.
  const overlay = h("div", { class: "ui-overlay", data: { state: "open" }, on: { mousedown: (e) => e.preventDefault(), click: () => kind !== "alert" && close(true) } });
  const root = h("div", { class: "ui-dialog-layer" }, overlay, content);
  content.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const list = tabbables(content);
    if (!list.length) return e.preventDefault();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const to = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : i === list.length - 1 || i < 0 ? 0 : i + 1;
    e.preventDefault();
    list[to].focus();
  });

  let opener: HTMLElement | null = null,
    pop: (() => void) | null = null,
    muted: Element[] = [];
  const api = {
    root,
    content,
    get opened() {
      return !!pop;
    },
    open() {
      if (pop) return;
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      const host = portal();
      host.append(root);
      // Everything else becomes inert: the page beside the portal, and earlier layers inside it. Not the messages'
      // live region (apps/studio/toast.ts, U1.3): an inert region is not read out, and its Hoàn tác stays usable.
      muted = [...document.body.children, ...host.children].filter((e) => e !== host && e !== root && !e.hasAttribute("inert") && !e.matches('[data-ui="toasts"]'));
      for (const e of muted) e.setAttribute("inert", "");
      pop = layer({ el: content, dismiss: () => close() });
      const first = kind === "alert" ? content.querySelector<HTMLElement>("[data-cancel]") : null;
      (first ?? tabbables(content).find((e) => e !== x) ?? x ?? content).focus();
    },
    close() {
      if (!pop) return;
      pop();
      pop = null;
      for (const e of muted) e.removeAttribute("inert");
      muted = [];
      root.remove();
      if (opener?.isConnected) opener.focus();
      o.onClose?.();
    },
  };
  return api;
}
