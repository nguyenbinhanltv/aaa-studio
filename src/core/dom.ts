// Studio v2 G8: the page's few shared DOM calls, out of src/ui.ts unchanged. Nothing here touches the page when the
// module loads: `$` looks an element up by id, notice() writes the fight's one-line message (the HUD fades it on its
// own clock, reading `note.left`), colors() puts the palette on the HUD and its button.
// Studio v3 B3: the fight's HUD and the old panel are built in code (src/studio/arenas/legacy-game-arena/hud/page.ts)
// and are in the page only where the fight shows (?qa, the Phòng tập). adopt() keeps their elements here, so `$` and
// byId() find them whether they are in the page or not.
import { theme } from "../theme";

const parts = new Map<string, HTMLElement>();
/** Keep `root` and every element under it that has an id, for `$` and byId() while they are out of the page. */
export function adopt(root: HTMLElement) {
  parts.set(root.id, root);
  for (const el of root.querySelectorAll<HTMLElement>("[id]")) parts.set(el.id, el);
}
/** An element by id: one adopt() kept, else one in the page; null if neither. */
export const byId = (id: string): HTMLElement | null => parts.get(id) ?? document.getElementById(id);
export const $ = (id: string) => byId(id)!;

/** Seconds the last notice still shows (the HUD counts it down and fades it). */
export const note = { left: 0 };
export function notice(s: string) {
  $("notice").textContent = s;
  note.left = 1.1;
}

export function colors() {
  $("theme").querySelector("span")!.textContent = theme.name;
  $("hud").style.setProperty("--accent", theme.core);
}
