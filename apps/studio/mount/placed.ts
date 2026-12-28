// The effects placed on the project's characters, on the stage (apps/studio/vfx/scene.ts): its chunk is asked for once the
// project has one on the item that stands there, or by the VFX library, where they are placed.
import { t } from "../lang";
import { onlyLook } from "../project/shared";
import type { Bar, BarHost } from "../ui/bars";
import { part, ways, why } from "../ui/chunks";
import { commands } from "../ui/commands";
import { history } from "../ui/history";
import { beginsAt } from "../project/laid";
import { idOfRow } from "../project/starts";
import { toast } from "../toast";
import { onPlacements, placements } from "../vfx/placed";
import { placeStep, startStep } from "../vfx/steps";
import type { SceneEffects, SceneHost } from "../vfx/scene";

const sceneChunk = part(() => import("../vfx/scene"));

export function placedEffects(o: SceneHost & { /** Stop with the project. */ own(cleanup: () => void): void }) {
  let scene: SceneEffects | null = null,
    coming: Promise<SceneEffects> | null = null,
    changed = true,
    item = "";
  o.own(onPlacements(() => (changed = true)));
  const load = () =>
    (coming ??= sceneChunk().then(
      (m) => {
        scene = m.sceneEffects(o);
        o.own(scene.dispose);
        return scene;
      },
      (e) => {
        coming = null;
        throw e;
      },
    ));
  const here = () => [...placements().values()].some((p) => p.item === item);
  return {
    load,
    /** Those on the clip that plays (scene.ts); null while the project shows none. */
    rows: () => scene?.rows() ?? null,
    labelOf: (effect: string) => scene?.labelOf(effect) ?? effect,
    tick(raw: number) {
      if (scene) return scene.tick(raw);
      if (coming || (!changed && item === o.item())) return;
      item = o.item();
      changed = false;
      if (here()) load().catch((e) => o.toast(t("The effects placed here could not be loaded: {why}", { why: why(e) }), { error: true, action: ways(e, () => (changed = true)) }));
    },
    /** For the tests and for programs (window.__studio.vfx): each effect placed in the project, and a promise that settles
     *  once those that belong on the stage now are there. */
    api: {
      placed: () => scene?.list() ?? [],
      without: (id: string) => scene?.without(id) ?? (() => {}),
      async settled() {
        // One frame, so that the item and the clip just chosen are known.
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await (await coming)?.settled();
        return scene?.list() ?? [];
      },
    },
  };
}
export type PlacedEffects = ReturnType<typeof placedEffects>;

const NONE: readonly Bar[] = [];
/** They on the timeline of the clip they are on (apps/studio/ui/bars.ts). */
export const effectRows = (placed: () => PlacedEffects | null): BarHost => ({
  kind: "effect",
  list: () => placed()?.rows() ?? NONE,
  has: (row) => placements().has(idOfRow(row, placements())),
  move(id, frame) {
    const p = placements().get(id);
    if (p) placeStep(id, { ...p, ...beginsAt(p.item, frame) }, { label: t("When it plays"), mergeKey: startStep(id) });
  },
  settled: () => history.seal(),
  open: (row) => void commands.run("time.effectOpen", idOfRow(row, placements())),
  remove(id) {
    const p = placements().get(id);
    if (p) placeStep(id, null, { label: t("{label} taken out of the scene", { label: placed()!.labelOf(p.effect) }) });
  },
  locked: () => onlyLook() ?? "",
  say: toast,
});
