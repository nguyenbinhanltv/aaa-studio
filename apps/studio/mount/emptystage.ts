// U4.8: what the picture says while the stage stands empty. A project that lists no items (one made in the Studio, or a
// package that contributes none) has one row for its stage (STAGE_ITEM, ../workspaces.ts); this says where a model comes from.
import { t } from "../lang";
import { emptyState } from "../ui/bits";
import { button } from "../ui/button";
import { h } from "../ui/dom";
import { icon } from "../ui/icons";
import { effect, type Read } from "../ui/store";
import { STAGE_ITEM } from "../workspaces";
import type { Cast } from "./cast";
import type { Shell } from "./parts";

export function emptyStage(o: { sh: Pick<Shell, "ws" | "over">; cast: Pick<Cast, "find">; onStage: Read<string> }) {
  if (!o.cast.find(STAGE_ITEM)) return;
  const root = h(
    "section",
    { class: "pointer-events-none absolute inset-0 grid place-items-center overflow-auto p-6", "aria-label": t("Empty stage"), hidden: true, data: { ui: "stage-empty" } },
    h(
      "div",
      { class: "pointer-events-auto w-full max-w-sm rounded-2xl bg-ground shadow-float" },
      emptyState({
        icon: icon("folder"),
        say: t("The stage is empty. Add a GLB or VRM model in Assets and save, or choose an item that is here."),
        actions: [button({ cmd: "project.edit" }, t("Open Assets"))],
      }),
    ),
  );
  o.sh.over(root);
  effect(() => {
    const ws = o.sh.ws();
    root.hidden = o.onStage() !== STAGE_ITEM || (ws !== "character" && ws !== "animation");
  });
}
