// Types for slash.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V2).
import type * as T from "three";
import type { LabTextures } from "./textures.mjs";

export interface Ribbon {
  mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  setPairs(n: number, write: (position: T.BufferAttribute, index: number, u: number) => void): void;
  arc(head: number, length: number, radius: number, width: number): void;
  dispose(): void;
}
export function ribbon(tex: LabTextures, color?: T.ColorRepresentation, capacity?: number): Ribbon;
