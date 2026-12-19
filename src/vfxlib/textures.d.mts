// Types for textures.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V2).
import type * as T from "three";

/** A seeded linear congruential generator: the same seed gives the same numbers on every machine. */
export function random(seed?: number): () => number;
export interface LabTextures {
  field: T.DataTexture;
  ramp: T.DataTexture;
  atlas: T.DataTexture;
  dispose(): void;
}
export function textures(seed?: number): LabTextures;
