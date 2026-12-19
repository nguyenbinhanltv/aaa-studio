// One contract for every effect the Studio can show (STUDIO_PLAN_V2.md section 8, loop V1): the game's own moves,
// effects driven by a clip's time, effects written as a pure function of the frame, library rooms and third-party
// references. The player (player.ts) drives any of them on one frame clock.
import type * as T from "three";

/** How a source can be scrubbed. pure: the picture depends on the frame number only. resim: going back means reset
 *  and step forward again. live: the fight holds the clock, so it can only be played again from the start. */
export type Scrub = "pure" | "resim" | "live";
export type Outcome = "hit" | "miss" | "cancel" | "block";
export interface SeekState {
  outcome: Outcome;
  /** The frame a cancel happened. */
  cancelAt: number;
}
export interface Licence {
  spdx: "MIT";
  holder: string;
  page: string;
  sha256: string;
}
export interface Layer {
  id: string;
  name: string;
  on: boolean;
}

export interface EffectSource {
  /** "game:rin:E" | "clip:rin:Held_Burst" | "spec:sample" | "lib:eclipse" | "vendor:fireball" */
  readonly id: string;
  readonly name: string;
  readonly origin: "game" | "spec" | "library" | "vendor";
  /** scene: drawn in the Studio's own scene; room: in a room's viewport. */
  readonly stage: "scene" | "room";
  readonly scrub: Scrub;
  readonly fps: number;
  readonly frames: number;
  readonly loop: boolean;
  /** null for live sources: the game draws them. */
  readonly root: T.Object3D | null;
  readonly markers: readonly { frame: number; kind: string }[];
  readonly outcomes: readonly Outcome[];
  readonly licence?: Licence;
  layers(): Layer[];
  setLayer(id: string, on: boolean): void;
  /** After warm, playing links no new shader program. */
  warm(gl: T.WebGLRenderer, camera: T.Camera, scene: T.Scene): Promise<void>;
  seek(frame: number, state: SeekState): void;
  /** The frame it is on, for live sources that keep their own clock. */
  at?(): number | undefined;
  dispose(): void;
}

/** Visibility overrides for a source's layers, applied after each seek. */
export function layerSet(list: { id: string; name: string; nodes: () => T.Object3D[] }[]) {
  const off = new Set<string>();
  return {
    layers: (): Layer[] => list.map((l) => ({ id: l.id, name: l.name, on: !off.has(l.id) })),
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
