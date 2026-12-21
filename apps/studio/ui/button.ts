// Studio v2 L3a: Button in the look of shadcn/ui (MIT, LICENSES/shadcn-ui.txt), on a native <button>, so Enter
// and Space press it as in any browser. Variants default, secondary, outline, ghost, destructive, link; sizes sm
// (h-8), default (h-9), lg (h-10), icon (36 x 36). A button with only an icon must be given `label`.
// Studio v2 L3b: every Studio button is made here. `cmd` runs a command of apps/studio/ui/commands.ts (data-cmd);
// variant "bare" adds no kit look, for the Studio's drawers and bars, which apps/studio/studio.css still styles
// on L2's tokens until the docked shell (L4) and the inspector controls (L6) move them onto the kit look.
import { h, type Props } from "./dom";
import { bind } from "./commands";

export type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive" | "link" | "bare";
export type ButtonSize = "sm" | "default" | "lg" | "icon";

export interface ButtonOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** The accessible name when the button shows only an icon. */
  label?: string;
  onClick?: (e: MouseEvent) => void;
  /** The command it runs (data-cmd), with its argument; `stop` keeps the click from the element around it. */
  cmd?: string;
  args?: unknown;
  stop?: boolean;
  disabled?: boolean;
  /** Any other attribute: class, data-*, title, aria-*, ... */
  attrs?: Props;
}

export function button(o: ButtonOptions, ...children: (Node | string)[]) {
  const bare = o.variant === "bare";
  const b = h(
    "button",
    {
      ...o.attrs,
      type: "button",
      class: bare ? o.attrs?.class : "ui-btn" + (o.attrs?.class ? " " + o.attrs.class : ""),
      data: bare ? o.attrs?.data : { ...(o.attrs?.data ?? {}), variant: o.variant ?? "default", size: o.size ?? "default" },
      "aria-label": o.label,
      disabled: o.disabled,
      on: { ...(o.attrs?.on ?? {}), ...(o.onClick ? { click: o.onClick } : {}) },
    },
    ...children,
  );
  return o.cmd ? bind(b, o.cmd, o.args, o.stop) : b;
}
