// The panes the shell's regions hold, by their tab's name; taken out of apps/studio/studio.ts (U4.2).
import { h } from "../ui/dom";
import { computed, type Read } from "../ui/store";
import type { Shell } from "./parts";

export interface Panes {
  /** A browser part or a floating layer's content. */
  part(name: string): HTMLElement;
  /** Tab `name` is on screen. */
  shown(name: string): Read<boolean>;
  /** A tool's section in its tab. */
  lab(name: string): HTMLElement;
}

export function shellPanes(sh: Pick<Shell, "tabs" | "seen">): Panes {
  // What the regions hold. The old panel's sections move in whole, so their ids
  // and the handlers src/main.ts gave them keep working.
  const paneOf = (name: string) => h("section", { class: "sh-panel", data: { pane: name } });
  // What is on screen, for the Lab tools' store effects (Studio v2 L3b): a tool shows while its panel is open and its
  // tab is the one selected there.
  const shownSection = (name: string) => {
    const where = sh.tabs.inspector.has(name) ? "inspector" : "dock";
    return computed(() => sh.seen(where)() && sh.tabs[where].now() === name);
  };
  // The measuring tools (docs/roadmap.md): a tab each, in the dock or (Rig, Shader) in the inspector.
  const labSection = (name: string) => (sh.tabs.inspector.has(name) ? sh.tabs.inspector : sh.tabs.dock).pane(name).appendChild(h("div", { class: "lab-section" }));
  return { part: paneOf, shown: shownSection, lab: labSection };
}
