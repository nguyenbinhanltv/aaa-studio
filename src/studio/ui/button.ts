// Studio v2 L3a: Button in the look of shadcn/ui (MIT, LICENSES/shadcn-ui.txt), on a native <button>, so Enter
// and Space press it as in any browser. Variants default, secondary, outline, ghost, destructive, link; sizes sm
// (h-8), default (h-9), lg (h-10), icon (36 x 36). A button with only an icon must be given `label`.
import { h, type Props } from "./dom";

export type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive" | "link";
export type ButtonSize = "sm" | "default" | "lg" | "icon";

export interface ButtonOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** The accessible name when the button shows only an icon. */
  label?: string;
  onClick?: (e: MouseEvent) => void;
  disabled?: boolean;
  /** Any other attribute: data-cmd, title, aria-*, ... */
  attrs?: Props;
}

export function button(o: ButtonOptions, ...children: (Node | string)[]) {
  return h(
    "button",
    {
      ...o.attrs,
      type: "button",
      class: "ui-btn" + (o.attrs?.class ? " " + o.attrs.class : ""),
      data: { ...(o.attrs?.data ?? {}), variant: o.variant ?? "default", size: o.size ?? "default" },
      "aria-label": o.label,
      disabled: o.disabled,
      on: { ...(o.attrs?.on ?? {}), ...(o.onClick ? { click: o.onClick } : {}) },
    },
    ...children,
  );
}
