// Studio Demo's few HUD DOM calls (out of packages/core/dom.ts on 2026-12-22: they are the game's, not the Studio's).
// Nothing here touches the page when the module loads: `$` looks an element up by id, notice() writes the fight's
// one-line message (the HUD fades it on its own clock, reading `note.left`), colors() puts the palette on the HUD.
// Studio v3 B3: the fight's HUD and the old panel are built in code (projects/studio-demo/studio/arena/hud/page.ts)
// and are in the page only where the fight shows (?qa, the Phòng tập). adopt() keeps their elements here, so `$` and
// byId() find them whether they are in the page or not.
import { theme } from "../effects/theme";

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
/** One line of the fight's; the next one takes its place. It stays by its length, 4 to 12 s, as the Studio's own messages
 *  do (apps/studio/toast.ts). */
export function notice(s: string) {
  $("notice").textContent = s;
  note.left = Math.max(4, Math.min(12, 1.5 + 0.06 * s.length));
}

export function colors() {
  $("hud").style.setProperty("--accent", theme.core);
}
