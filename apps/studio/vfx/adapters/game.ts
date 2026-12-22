// The game's own moves (the project's effects capability, `moves`) as effect sources. Live: the fight holds the clock, so a source can only
// be played again from the start; "back to frame N" plays it again and runs N fixed steps (apps/studio/replay.ts).
import type { Fx } from "../../../../packages/project-api/effects";
import type { EffectSource, Layer } from "../source";

export interface GameHost {
  /** Play the entry as its row in the VFX drawer does (apps/studio/mount/moves.ts run). */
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
      // The game warms its moves behind the loading screen.
      warm: async () => {},
      seek(frame) {
        if (frame <= 0) host.run(f);
        else void host.hold(f, frame);
      },
      dispose() {},
    }));
}
