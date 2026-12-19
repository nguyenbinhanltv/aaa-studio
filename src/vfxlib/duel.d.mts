// Types for duel.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V2).
import type * as T from "three";
import type { LabTextures } from "./textures.mjs";
import type { Cinematic } from "./cinematic.mjs";

/** The layer switches the eclipse lab passes in: checkboxes in the old page, plain objects in the Studio room. */
export type DuelLayers = Record<"energy" | "slash" | "dust" | "hit" | "post", { checked: boolean }>;
export interface Duel {
  render(renderer: T.WebGLRenderer, target: T.WebGLRenderTarget, post: Cinematic, camera: T.PerspectiveCamera, t: number, mode: string, on: DuelLayers): void;
  dispose(): void;
}
export function duel(tex: LabTextures): Duel;
