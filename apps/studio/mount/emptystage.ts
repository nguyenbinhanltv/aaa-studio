// U4.8: what the picture says while the stage stands empty. A project that lists no items (one made in the Studio, or a
// package that contributes none) has one row for its stage (STAGE_ITEM, ../workspaces.ts); this says where a model comes from.
import { t } from "../lang";
import { onlyLook, ownerName } from "../project/shared";
import { BESIDE_LIST, emptyState } from "../ui/bits";
import { button } from "../ui/button";
import { h } from "../ui/dom";
import { icon } from "../ui/icons";
import { computed, effect, every, type Read } from "../ui/store";
import { STAGE_ITEM } from "../workspaces";
import type { Cast } from "./cast";
import type { Shell } from "./parts";

export function emptyStage(o: { sh: Pick<Shell, "ws" | "over">; cast: Pick<Cast, "find" | "items">; onStage: Read<string> }) {
  if (!o.cast.find(STAGE_ITEM)) return;
  const words = document.createTextNode(""),
    /** In Animation there is somebody to move without a model. */
    tryOne = button({ variant: "outline", cmd: "clip.add" }, t("Try a motion on the grey figure"));
  const root = h(
    "section",
    { class: "pointer-events-none absolute inset-0 grid place-items-center overflow-auto p-6 " + BESIDE_LIST, "aria-label": t("Empty stage"), hidden: true, data: { ui: "stage-empty" } },
    h(
      "div",
      { class: "pointer-events-auto w-full max-w-sm rounded-2xl bg-ground shadow-float" },
      emptyState({
        icon: icon("folder"),
        say: words,
        actions: onlyLook() ? [] : [button({ cmd: "project.edit" }, t("Open Assets")), tryOne],
      }),
    ),
  );
  o.sh.over(root);
  const shown = computed(() => o.onStage() === STAGE_ITEM && ["character", "animation"].includes(o.sh.ws()));
  // The saved models and the workshop's characters come into the list later, on their own.
  const say = () => {
    const text = onlyLook()
      ? o.cast.items.length > 1 ? t("Choose an item to look at.") : t("{owner} shows no model here yet.", { owner: ownerName() })
      : o.cast.items.length > 1 ? t("The stage is empty. Add a GLB or VRM model in Assets and save, or choose an item that is here.") : t("The stage is empty. Add a GLB or VRM model in Assets and save.");
    if (words.data !== text) words.data = text;
  };
  effect(() => {
    root.hidden = !shown();
    tryOne.hidden = o.sh.ws() !== "animation";
    if (shown()) say();
  });
  every(shown, say);
}
