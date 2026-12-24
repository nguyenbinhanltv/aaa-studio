// The window in which a person reads and copies a text for an agent (docs/planning/agent-access.md, AX9): the whole text,
// one press that copies it, then what to do with it. Two things open it: "Ask an agent" (mount/ask.ts) and the Character
// workshop's request (avatar/requests.ts). Nothing is sent from here: the person pastes the text themself.
import { t } from "../lang";
import { toast } from "../toast";
import { button } from "../ui/button";
import { dialog } from "../ui/dialog";
import { h } from "../ui/dom";
import { field, textarea } from "../ui/field";
import { keyText } from "../ui/keymap";

/** Copy text: the Clipboard API, else a selected text box and execCommand (a page without clipboard rights). */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Refused (no permission, not focused): try the old way below.
  }
  const box = h("textarea", { value: text, readOnly: true, class: "fixed top-0 left-0 size-px opacity-0", "aria-hidden": "true", tabIndex: -1 });
  const had = document.activeElement as HTMLElement | null;
  // In the open dialog: what lies outside it takes no focus.
  (had?.closest("[data-dialog]") ?? document.body).append(box);
  box.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  box.remove();
  had?.focus();
  return ok;
}

/** A box for the text of a request: small, even letters, as tall as what is in it. */
export const TEXT_BOX = "max-h-64 font-mono text-xs";

export function requestWindow(o: {
  title: string;
  description?: string;
  /** `[data-dialog="<name>"]`, with `data-stage` "preview" until the text is copied, then "copied" (tools/test/studio-hooks.mjs reads the names). */
  name: string;
  /** What stands in it before the copy, the box with the text among it. */
  body: Node[];
  /** What stands under it before and after. */
  always?: Node;
  /** The text to copy, once whoever asks may have it; nothing: the window stays as it is. */
  take(): Promise<string | undefined>;
  /** The text is copied: under the two steps, and its buttons; the last has the focus. */
  after: { say?: Node; buttons: HTMLButtonElement[]; close?: string };
  /** The text is copied, or could not be; the window waits for this. */
  copied?(): Promise<unknown>;
  /** Words of the person that go with the window: asked before they do. */
  own?: { name: string; changed(): boolean; title: string; description: string; discard: string };
  onClose?(): void;
}) {
  const manual = h("div", { class: "grid gap-4", hidden: true }),
    first = h("li", null, t("The request is copied."));
  const before = h("div", { class: "grid gap-4" }, ...o.body),
    after = h(
      "div",
      { class: "grid gap-4", hidden: true },
      h("ol", { class: "m-0 grid gap-1 ps-5 text-sm" }, first, h("li", null, t("Paste it into a Claude Code or Codex session."))),
      o.after.say ?? null,
      manual,
    );
  const copyButton = button({ onClick: () => void copy(), attrs: { title: keyText(t("Copy the whole text (Ctrl+Enter)")), data: { act: "copy-request" } } }, t("Copy the request"));
  // From the box one writes in, as a note is saved: the button is past the examples and the text.
  before.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !(e.ctrlKey || e.metaKey) || e.isComposing) return;
    e.preventDefault();
    e.stopPropagation();
    if (!copyButton.disabled) void copy();
  });
  const kept = () => !done && !!o.own?.changed();
  let done = false,
    asking = false;
  function leave() {
    if (!kept()) return d.close();
    if (asking) return;
    asking = true;
    const a = dialog({
      kind: "alert",
      title: o.own!.title,
      description: o.own!.description,
      name: o.own!.name,
      footer: [
        button({ variant: "outline", onClick: () => a.close(), attrs: { data: { cancel: "true" } } }, t("Keep writing")),
        button({ variant: "destructive", onClick: () => (a.close(), d.close()), attrs: { data: { act: "discard-request" } } }, o.own!.discard),
      ],
      onClose: () => (asking = false),
    });
    a.open();
  }
  const d = dialog({
    title: o.title,
    description: o.description,
    name: o.name,
    body: [before, after, ...(o.always ? [o.always] : [])],
    footer: [button({ variant: "outline", onClick: leave }, t("Cancel")), copyButton],
    canClose() {
      if (!kept()) return true;
      leave();
      return false;
    },
    onClose: o.onClose,
  });
  d.content.dataset.stage = "preview";

  async function copy() {
    copyButton.disabled = true;
    const text = await o.take();
    if (text === undefined) return void (copyButton.disabled = false);
    done = true;
    const ok = await copyText(text);
    await o.copied?.();
    before.hidden = true;
    after.hidden = false;
    d.content.dataset.stage = "copied";
    d.content.querySelector('[data-hook="dialog-footer"]')!.replaceChildren(
      ...o.after.buttons,
      button({ onClick: () => d.close(), attrs: { data: { act: "hide" }, title: o.after.close } }, t("Close")),
    );
    if (!ok) {
      // It is here to copy by hand.
      first.hidden = true;
      const again = textarea({ value: text, rows: 6, readOnly: true, class: TEXT_BOX, data: { field: "request-copy" } });
      manual.replaceChildren(field({ label: t("Copy it by hand"), control: again, hint: keyText(t("It could not be copied to the clipboard. Select the text in the box, then press Ctrl+C.")) }).root);
      manual.hidden = false;
      again.select();
    } else o.after.buttons.at(-1)?.focus();
    toast(ok ? t("The request is copied. Paste it to the agent to start.") : t("It could not be copied to the clipboard: copy the request by hand."));
  }
  return Object.assign(d, { copyButton });
}
