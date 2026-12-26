// Loading an item in the page, taken out of apps/studio/studio.ts (U4.2).
// Studio v2 G9b and G9c: the page's item set (Studio Demo's content/items.ts), and loading an item in the page
// The page loaded the fight only if the item it opened on needed it (G9b). Choosing an item outside that set
// loads what it needs in the page (G9c): behind a cover over the viewport ("Đang nạp <tên>… n%"), into the slot made at
// start-up, through the warm gate (Studio Demo's studio/arena/warm.ts warmObject); the item row, the timeline and the effect list wait
// until it is done. Nothing here navigates. If the load fails the item is refused as in G9b, with a message whose
// button opens the page on it.
import { t } from "../lang";
import { needPicture } from "../../../packages/renderer/covered";
import type { ShellHost } from "../project/host";
import { projectLink } from "../project/links";
import { toast } from "../toast";
import { h } from "../ui/dom";
import type { Item } from "./parts";

type SlotId = "fight";

export function pageLoader(o: {
  host: Pick<ShellHost, "needsFight" | "items" | "load">;
  /** The viewport cell, which the cover lies on. */
  box(): { left: number; top: number; right: number; bottom: number };
  /** The rows, the timeline and the effect list: inert (no click, no focus, no key) while an item loads. */
  waits(): HTMLElement[];
  /** The item on stage has a spot of its own: its moves do not run on the fight. */
  apart(): boolean;
}) {
  const { host } = o;
  /** This page can show the item now: what it needs is loaded (a local model needs nothing). */
  const loaded = (id: string) => !host.needsFight(id) || host.items.fight;
  function refuse(it: Item, url = projectLink({ item: it.id }), why = t("is not loaded on this page")) {
    toast(`${it.name}${it.group === t("Characters") ? "" : " · " + it.sub} ${why}`, { action: { label: t("Open the page with this item"), run: () => location.assign(url) } });
    return new Error(`item ${it.id} is not loaded on this page; open ${url}`);
  }
  /** What the item needs that the page has not loaded. */
  const missing = (id: string): SlotId[] => (host.needsFight(id) && !host.items.fight ? ["fight"] : []);
  const cover = h("div", { data: { hook: "load-cover" }, class: "st-loadcover", role: "status", "aria-live": "polite", hidden: true });
  // Its display is written with `hidden` (an inline display would show it through the hidden attribute).
  const showCover = (on: boolean) => {
    cover.hidden = !on;
    cover.style.display = on ? "grid" : "none";
  };
  Object.assign(cover.style, {
    position: "fixed",
    zIndex: "40",
    display: "none",
    placeItems: "center",
    background: "var(--background)",
    color: "var(--foreground)",
    font: "500 14px/1.4 var(--st-font, system-ui)",
    pointerEvents: "auto",
    // Not quite opaque, as the loading screen (apps/studio/boot-screen.ts): what is under it is still composited, so
    // Chrome rasters a layer that shows up behind it (the fight's HUD) before the cover goes, not in the frame after.
    opacity: "0.996",
  });
  document.body.append(cover);
  let bringing: Promise<void> | null = null;
  /** Load the slots `want()` names (asked again when this load's turn comes) behind the cover, `label` on it, then run
   *  `under` while the cover is still up. One load at a time: a second waits. */
  function loadSlots(want: () => SlotId[], label: string, under?: () => Promise<void>): Promise<void> {
    const run = async () => {
      const left = want();
      if (!left.length) return;
      const box = o.box();
      Object.assign(cover.style, { left: box.left + "px", top: box.top + "px", width: box.right - box.left + "px", height: box.bottom - box.top + "px" });
      cover.textContent = t("Loading {label}… 0%", { label });
      showCover(true);
      for (const el of o.waits()) el.inert = true, el.setAttribute("aria-busy", "true");
      // What loads is compiled by being drawn once behind the cover.
      const drawn = needPicture();
      try {
        for (const [i, id] of left.entries())
          await host.load(id, (done, total) => {
            cover.textContent = t("Loading {label}… {i}%", { label, i: Math.round(((i + done / total) / left.length) * 100) });
          });
        await under?.();
      } finally {
        drawn();
        showCover(false);
        for (const el of o.waits()) el.inert = false, el.removeAttribute("aria-busy");
      }
    };
    const job = (bringing ?? Promise.resolve()).then(run);
    const settled: Promise<void> = job.catch(() => {}).finally(() => {
      if (bringing === settled) bringing = null;
    });
    bringing = settled;
    return job;
  }
  /** Load what `it` needs in the page; resolves once it passed the warm gate. */
  function bring(it: Item, url?: string): Promise<void> {
    if (!missing(it.id).length) return Promise.resolve();
    return loadSlots(() => missing(it.id), it.name).catch((e) => {
      console.warn("in-page load", it.id, e);
      throw refuse(it, url, t("could not be loaded on this page"));
    });
  }
  // Studio v3 B2: the fight (Studio Demo's studio/arena/fight/runtime.ts) is a slot too. A page opened on an item
  // that does not need it (/?item=hiyuki) has not loaded it: the Phòng tập, a fighter's move and a boss load it first,
  // behind the same cover ("Đang nạp trận đấu… n%"), through its warm gate. Once in, it stays.
  /** Load the fight in the page if it is not in; `under` runs while the cover is still up (only when it had to load). */
  function needFight(under?: () => Promise<void>): Promise<void> {
    if (host.items.fight) return Promise.resolve();
    return loadSlots(() => (host.items.fight ? [] : ["fight"]), t("the fight"), under).catch((e) => {
      console.warn("in-page load", "fight", e);
      toast(t("The fight could not be loaded on this page"), { action: { label: t("Reload the page"), run: () => location.reload() } });
      throw e;
    });
  }
  /** Before a move of the item on stage: a fighter's moves run on the fight; a weapon, a VRM character or a local
   *  model's do not. Never rejects (a failed load said so already). */
  const fightFirst = (): Promise<void> => (o.apart() || host.items.fight ? Promise.resolve() : needFight().catch(() => {}));
  return { loaded, bring, needFight, fightFirst };
}
