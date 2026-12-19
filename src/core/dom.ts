// Studio v2 G8: the page's few shared DOM calls, out of src/ui.ts unchanged. Nothing here touches the page when the
// module loads: `$` looks an element up by id, notice() writes the fight's one-line message (the HUD fades it on its
// own clock, reading `note.left`), colors() puts Rin's palette on the HUD and its button.
import { theme } from "../theme";

export const $ = (id: string) => document.getElementById(id)!;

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
