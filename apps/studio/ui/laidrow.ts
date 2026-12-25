// One of what is laid on the character's clips, in the list of a library's inspector (the effects', the sounds'): its name,
// where it lies, and the way to take it out.
import { button } from "./button";
import { h } from "./dom";
import { icon } from "./icons";

const ROW =
  "vx-placedrow flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-between gap-2 rounded-lg border-0 bg-transparent px-2 text-left font-sans text-sm text-dim hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus aria-pressed:bg-tint aria-pressed:text-accent";

export const laidRow = (o: { id: string; label: string; title: string; /** Where it lies, in short. */ at: string; /** Not on the clip that plays. */ away: boolean; chosen: boolean; cmd: string; out: string; outSays: string }) =>
  h(
    "div",
    { class: "flex items-center gap-1", data: { placed: o.id } },
    button(
      { variant: "bare", cmd: o.cmd, args: o.id, attrs: { class: ROW, "aria-pressed": String(o.chosen), title: o.title } },
      h("span", { class: "min-w-0 flex-1 truncate" }, o.label),
      h("small", { class: "max-w-[60%] flex-none truncate text-xs tabular-nums " + (o.away ? "text-faint" : "text-dim") }, o.at),
    ),
    button({ variant: "ghost", size: "icon", cmd: o.out, args: o.id, label: o.outSays, attrs: { class: "size-7 flex-none" } }, icon("trash")),
  );
