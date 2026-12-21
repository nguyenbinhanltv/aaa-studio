// Types for impact.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V2).
import type * as T from "three";
import type { LabTextures } from "./textures.mjs";

export interface Impact {
  mesh: T.Group;
  seek(age: number, confirmed?: boolean): void;
  dispose(): void;
}
export function impact(tex: LabTextures, color?: T.ColorRepresentation, seed?: number): Impact;
