// Types for cinematic.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V2).
import type * as T from "three";

export interface Cinematic {
  /** The final pass: reads `target` (linear scene colour) and draws to the current render target. */
  render(renderer: T.WebGLRenderer, target: T.WebGLRenderTarget, domain: number, age: number, origin: T.Vector2): void;
  dispose(): void;
}
export function cinematic(): Cinematic;
