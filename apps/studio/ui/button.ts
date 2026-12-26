// The Studio's button (UX3), in Tailwind utilities on a native <button>, so Enter and Space press it as in any
// browser. `default` is the main button, one a region; secondary, outline, ghost, destructive and link stand behind it.
// Sizes sm (28 px), default (32), lg (40), icon (32 x 32). A button with only an icon must be given `label`.
// Studio v2 L3b: every Studio button is made here. `cmd` runs a command of apps/studio/ui/commands.ts (data-cmd);
// variant "bare" adds no kit look, for the Studio's drawers and bars, which apps/studio/studio.css still styles
// on L2's tokens until the docked shell (L4) and the inspector controls (L6) move them onto the kit look.
import { h, type Props } from "./dom";
import { bind } from "./commands";

export type ButtonVariant = "default" | "secondary" | "outline" | "ghost" | "destructive" | "link" | "bare";
export type ButtonSize = "sm" | "default" | "lg" | "icon";

const BASE =
  "ui-btn inline-flex flex-none cursor-pointer items-center justify-center rounded-pill border font-sans font-medium whitespace-nowrap no-underline transition-colors duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-(--st-focus-offset) focus-visible:outline-focus disabled:pointer-events-none disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50";
const LOOK: Record<Exclude<ButtonVariant, "bare">, string> = {
  default: "border-transparent bg-fill text-fill-text hover:bg-fill-hover",
  secondary: "border-transparent bg-inset text-fg hover:bg-hover",
  outline: "border-edge bg-transparent text-fg hover:bg-hover aria-pressed:border-transparent aria-pressed:bg-tint aria-pressed:text-accent aria-pressed:shadow-glow aria-pressed:hover:shadow-mark-hover",
  ghost: "border-transparent bg-transparent text-dim hover:bg-hover hover:text-fg",
  destructive: "border-transparent bg-danger-fill text-danger-text hover:opacity-90",
  link: "border-transparent bg-transparent text-fg underline-offset-4 hover:underline",
};
const SIZE: Record<ButtonSize, string> = {
  sm: "h-7 min-h-7 gap-1.5 px-3 text-xs",
  default: "h-8 min-h-8 gap-2 px-4 text-sm",
  lg: "h-10 min-h-10 gap-2 px-6 text-md",
  icon: "size-8 min-h-8 p-0",
};

/** For the row or column that holds buttons with long words in a narrow panel: the words take a second line there. */
export const WRAP = "[&>button]:h-auto [&>button]:py-1 [&>button]:text-center [&>button]:text-balance [&>button]:whitespace-normal";

/** A small tool on a bar (the transport row, the stage's camera): with variant "bare". Chosen is the tinted pill. */
export const TOOL =
  "inline-flex h-7 min-w-7 flex-none cursor-pointer items-center justify-center gap-1.5 rounded-pill border-0 bg-transparent px-1.5 font-sans text-xs whitespace-nowrap text-dim hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-default disabled:text-off aria-pressed:bg-tint aria-pressed:text-accent aria-pressed:hover:shadow-mark-hover aria-expanded:bg-hover aria-expanded:text-fg";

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
  const b = h(
    "button",
    {
      ...o.attrs,
      type: "button",
      class: o.variant === "bare" ? o.attrs?.class : [BASE, LOOK[o.variant ?? "default"], SIZE[o.size ?? "default"]].join(" ") + (o.attrs?.class ? " " + o.attrs.class : ""),
      data: o.variant === "bare" ? o.attrs?.data : { ...(o.attrs?.data ?? {}), variant: o.variant ?? "default", size: o.size ?? "default" },
      "aria-label": o.label,
      disabled: o.disabled,
      on: { ...(o.attrs?.on ?? {}), ...(o.onClick ? { click: o.onClick } : {}) },
    },
    ...children,
  );
  return o.cmd ? bind(b, o.cmd, o.args, o.stop) : b;
}

/** Give a button another look: the main button of a region goes to the next thing to do. Its size and state stay. */
export function lookAs(b: HTMLButtonElement, variant: Exclude<ButtonVariant, "bare">) {
  const was = b.dataset.variant as typeof variant;
  if (was === variant) return;
  b.classList.remove(...LOOK[was].split(" "));
  b.classList.add(...LOOK[variant].split(" "));
  b.dataset.variant = variant;
}

/** The title each button was made with, and why it is off now (empty while it is on). */
const own = new WeakMap<HTMLButtonElement, string>(),
  off = new WeakMap<HTMLButtonElement, string>();
export const offReason = (b: HTMLButtonElement) => off.get(b) || undefined;
/** Turn a button off with `why` as its title, so it says what would turn it on; or on (no `why`), with its own title:
 *  `title` from now on, when what it does has changed. */
export function offWhy(b: HTMLButtonElement, why?: string | false | null, title?: string) {
  if (title !== undefined || !own.has(b)) own.set(b, title ?? b.title);
  off.set(b, why || "");
  if (b.disabled !== !!why) b.disabled = !!why;
  // While a running job locks it, the title is the job's (ui/progress.ts lockWhileBusy), which puts this one back.
  const say = why || own.get(b)!;
  if (b.title !== say && b.getAttribute("aria-disabled") !== "true") b.title = say;
}
