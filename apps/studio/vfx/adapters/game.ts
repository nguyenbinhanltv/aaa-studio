// The game's own moves (apps/studio/fxlist.ts) as effect sources. Live: the fight holds the clock, so a source can only
// be played again from the start; "back to frame N" plays it again and runs N fixed steps (apps/studio/replay.ts).
import type { Fx } from "../../fxlist";
import type { EffectSource, Layer } from "../source";

export interface GameHost {
  /** Play the entry as its row in the VFX drawer does (studio.ts runFx). */
  run(f: Fx): void;
  /** Play it again in fixed 1/60 s steps and hold after `frames` of them. */
  hold(f: Fx, frames: number): Promise<void>;
  /** Studio v2 A4: the layers of a move (apps/studio/vfx/layers.ts), the same for every move of the scene. */
  layers?(): Layer[];
  setLayer?(id: string, on: boolean): void;
}

const FPS = 60;

export function gameSources(item: string, list: Fx[], host: GameHost): EffectSource[] {
  return list
    .filter((f) => f.id !== "hand")
    .map((f) => ({
      id: `game:${item}:${f.id}`,
      name: f.name,
      origin: "game",
      stage: "scene",
      scrub: "live",
      fps: FPS,
      frames: Math.round((f.lasts ?? 1.6) * FPS),
      loop: false,
      root: null,
      markers: [],
      outcomes: [],
      layers: () => host.layers?.() ?? [],
      setLayer: (id, on) => host.setLayer?.(id, on),
      // The game warms its moves behind the loading screen (tools/studio/warm-audit.mjs checks it).
      warm: async () => {},
      seek(frame) {
        if (frame <= 0) host.run(f);
        else void host.hold(f, frame);
      },
      dispose() {},
    }));
}
