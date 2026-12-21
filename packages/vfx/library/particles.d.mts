// Types for particles.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V2).
import type * as T from "three";

export interface Particles {
  mesh: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>;
  seek(t: number): void;
  dispose(): void;
}
export function particles(options?: { count?: number; seed?: number; color?: T.ColorRepresentation; mode?: "spark" | "ember" | "crystal" | "vortex" }): Particles;
