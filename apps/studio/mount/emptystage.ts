// U4.8: what the picture says while the stage stands empty. A project that lists no items (one made in the Studio, or a
// package that contributes none) has one row for its stage (STAGE_ITEM, ../workspaces.ts); this says where a model comes from.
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
    { class: "pointer-events-none absolute inset-0 grid place-items-center overflow-auto p-6", "aria-label": "Sân trống", hidden: true, data: { ui: "stage-empty" } },
    h(
      "div",
      { class: "pointer-events-auto w-full max-w-sm rounded-2xl bg-ground shadow-float" },
      emptyState({
        icon: icon("folder"),
        say: "Sân trống. Thêm model GLB hoặc VRM trong Tài nguyên rồi lưu, hoặc chọn một mục có sẵn.",
        actions: [button({ cmd: "project.edit" }, "Mở Tài nguyên")],
      }),
    ),
  );
  o.sh.over(root);
  effect(() => {
    const ws = o.sh.ws();
    root.hidden = o.onStage() !== STAGE_ITEM || (ws !== "character" && ws !== "animation");
  });
}
