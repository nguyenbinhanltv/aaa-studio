// Thư viện động tác in the shell (docs/planning/motion-library.md, "The page"): its groups in the browser, its cards over the picture, the
// motion chosen in the inspector (../motions/page.ts, a chunk of its own), and the way from the character that tries one back to the cards.
import { t } from "../lang";
import { trial } from "../motions/trying";
import { button } from "../ui/button";
import { part } from "../ui/chunks";
import { commands, type Command } from "../ui/commands";
import { h } from "../ui/dom";
import { icon } from "../ui/icons";
import { lazyPart } from "../ui/lazy";
import { computed, effect } from "../ui/store";
import type { MotionBench } from "./motions";
import type { Shell } from "./parts";

const pageChunk = part(() => import("../motions/page"));

export function motionWorkspace(o: {
  sh: Pick<Shell, "ws" | "section" | "over" | "main" | "mainNow" | "tabs" | "stage">;
  motions: MotionBench;
  /** Who stands on the stage. */
  item(): { id: string; name: string };
  /** The clip on the bar. */
  clip(): string | null;
}) {
  const { sh, motions } = o;
  const groups = sh.section(h("section", { class: "sh-panel", data: { pane: "motions" } }), "motions"),
    main = sh.main("motions", t("Motion library")),
    toCards = button({ variant: "secondary", size: "sm", cmd: "motions.grid", attrs: { class: "sh-back pointer-events-auto absolute top-3 left-3 z-2 shadow-float", title: t("Go back to the cards. A motion you did not keep is given back") } }, icon("grid"), t("Back to the motions"));
  sh.over(toCards);
  /** The keyboard goes on from the card once the cards are back, as a dialog gives the focus back to what opened it. */
  let back = false,
    /** A card was chosen with the keyboard: it goes on at Keep, under the character. */
    keys = false;
  effect(() => {
    toCards.hidden = sh.ws() !== "motions" || sh.mainNow() !== null;
    if (sh.mainNow() === null) return;
    if (back && sh.mainNow() === "motions") main.querySelector<HTMLElement>('[data-hook="thumb-grid"]')?.focus({ preventScroll: true });
    back = false;
  });
  effect(() => {
    if (!trial() || motions.coming() || !keys) return;
    keys = false;
    [...document.querySelectorAll<HTMLButtonElement>('[data-ui="trying"] :is([data-cmd="clip.keep"], [data-cmd="clip.back"])')].reverse().find((b) => !b.hidden && !b.disabled)?.focus({ preventScroll: true });
  });
  const shown = computed(() => sh.ws() === "motions"),
    plays = computed(() => (void motions.seen(), shown() && sh.mainNow() === null ? o.clip() : null));
  const pages = lazyPart({
    pane: main,
    shown,
    what: t("the motion library"),
    cmd: "motions.load",
    group: t("Motion library"),
    load: () => pageChunk().then((m) => m.motionPage({ main, browser: groups, inspector: sh.tabs.inspector.pane("entry"), shown, plays, motions, item: o.item, chosen: (by) => void (keys = by) })),
  });
  /** The cards again. */
  function grid() {
    if (sh.mainNow.peek() !== null) return;
    back = true;
    keys = false;
    sh.stage(false);
  }
  const list: Command[] = [
    {
      id: "motions.grid",
      title: t("Back to the cards of the motion library"),
      group: t("Motion library"),
      enabled: () => sh.ws.peek() === "motions",
      why: () => t("only in the Motion library"),
      run(by) {
        if (sh.mainNow.peek() !== null) return by !== "Escape";
        return trial.peek() || motions.coming.peek() ? commands.run("clip.back") : grid();
      },
    },
  ];
  return { grid, open: pages.open, commands: list };
}
