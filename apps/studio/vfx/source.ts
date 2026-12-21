// One contract for every effect the Studio can show (docs/studio/guide.md): the game's own moves,
// effects driven by a clip's time, effects written as a pure function of the frame, library rooms and third-party
// references. The player (player.ts) drives any of them on one frame clock.
import type * as T from "three";

import type { Layer } from "../../../packages/project-api/effects"
export type {Scrub, Outcome, SeekState, Licence, Layer, EffectSource} from "../../../packages/project-api/effects"

export function layerSet(list: { id: string; name: string; hint?: string; resim?: boolean; on?: boolean; nodes: () => T.Object3D[] }[]) {
  const off = new Set<string>(list.filter((l) => l.on === false).map((l) => l.id));
  return {
    layers: (): Layer[] => list.map((l) => ({ id: l.id, name: l.name, on: !off.has(l.id), hint: l.hint, resim: l.resim })),
    set(id: string, on: boolean) {
      if (on) off.delete(id);
      else off.add(id);
    },
    has: (id: string) => !off.has(id),
    apply() {
      for (const l of list) if (off.has(l.id)) for (const n of l.nodes()) n.visible = false;
    },
  };
}
