// Types for moon-stage.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V8).
import type * as T from "three";
import type { Cut } from "./moon-motion.mjs";

export interface MoonStage {
  root: T.Group;
  /** `layers`: mask, scarf, embers, rays, burst, trail, echoes, gate, grass, shot, in that order (21-30). With
   *  `camera`, the shot sets its aspect, field of view, place and aim. Draws the gate's world with the renderer. */
  seek(t: number, o?: { camera?: T.PerspectiveCamera; keys?: number[][]; aspect?: number; hit?: boolean; motion?: boolean; layers?: boolean[] }): Cut;
  dispose(): void;
  /** The trail's RGB mask; its image is the canvas painted on. */
  map: T.CanvasTexture;
  /** The scarf's baked vertex animation. */
  vat: T.DataTexture;
  /** Whether the GPU embers run (EXT_color_buffer_float). */
  gpu: boolean;
}
/** The whole exercise on `renderer`, which the gate and the embers draw with. */
export function moonStage(renderer: T.WebGLRenderer): MoonStage;
