// Studio v2 L3a: Input, Textarea and Label in the look of shadcn/ui (MIT, LICENSES/shadcn-ui.txt), plus `field()`,
// which ties a label (for=), a hint and an error message to one control: the hint and the error are read out
// through aria-describedby, and an error sets aria-invalid.
import { h, uid, type Props } from "./dom";

export const input = (props: Props = {}) => h("input", { type: "text", ...props, class: "ui-input" + (props.class ? " " + props.class : "") });
export const textarea = (props: Props = {}) => h("textarea", { rows: 3, ...props, class: "ui-input ui-textarea" + (props.class ? " " + props.class : "") });
export const label = (text: string, forId?: string) => h("label", { class: "ui-label", htmlFor: forId }, text);

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** A labelled control with an optional hint; error(msg) shows or clears a message and aria-invalid. */
export function field(o: { label: string; control: Control; hint?: string; error?: string }) {
  const c = o.control;
  if (!c.id) c.id = uid("field");
  const hint = o.hint ? h("p", { class: "ui-hint", id: uid("hint") }, o.hint) : null;
  const msg = h("p", { class: "ui-error", id: uid("err"), hidden: true });
  const root = h("div", { class: "ui-field" }, label(o.label, c.id), c.closest(".ui-select") ?? c, hint, msg);
  const error = (text: string | null) => {
    msg.hidden = !text;
    msg.textContent = text ?? "";
    if (text) c.setAttribute("aria-invalid", "true");
    else c.removeAttribute("aria-invalid");
    c.setAttribute("aria-describedby", [hint?.id, text ? msg.id : null].filter(Boolean).join(" "));
    if (!c.getAttribute("aria-describedby")) c.removeAttribute("aria-describedby");
  };
  error(o.error ?? null);
  return { root, control: c, error };
}
