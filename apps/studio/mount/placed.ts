// The effects placed on the project's characters, on the stage (apps/studio/vfx/scene.ts): its chunk is asked for once the
// project has one on the item that stands there, or by the VFX library, where they are placed.
import { t } from "../lang";
import { onPlacements, placements } from "../vfx/placed";
import type { SceneEffects, SceneHost } from "../vfx/scene";

export function placedEffects(o: SceneHost & { /** Stop with the project. */ own(cleanup: () => void): void }) {
  let scene: SceneEffects | null = null,
    coming: Promise<SceneEffects> | null = null,
    changed = true,
    item = "";
  o.own(onPlacements(() => (changed = true)));
  const load = () =>
    (coming ??= import("../vfx/scene").then(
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
    tick(raw: number) {
      if (scene) return scene.tick(raw);
      if (coming || (!changed && item === o.item())) return;
      item = o.item();
      changed = false;
      if (here()) load().catch((e) => o.toast(t("The effects placed here could not be loaded: {why}", { why: e instanceof Error ? e.message : String(e) })));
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
