// Types for wyrm-stage.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V8).
import type * as T from "three";
import type { Graph, Quality, Timing } from "./wyrm-art.mjs";

/** 34: the spirit dragon. */
export function serpent(): T.Group & { seek(q: Timing): void };
/** The figure; 37 lights its robe from `source` in `color` while `on`. */
export function warden(): T.Group & { seek(q: Timing, source: T.Vector3, color: string, on: boolean): void };
export interface Shrine {
  root: T.Group;
  /** A new core graph (compileGraph() checks it); only colour and strength changed keep the material. */
  change(next: Graph): void;
  /** `layers`: slash, frames, core, dragon, world, rays, glow, choreography (31-38), in that order. With `camera`,
   *  the shot sets its aspect, field of view, place and aim. */
  seek(t: number, o?: { layers?: boolean[]; hit?: boolean; camera?: T.PerspectiveCamera; aspect?: number; quality?: Quality; motion?: boolean }): Timing;
  dispose(): void;
  /** The flipbook sheet; its image is the 768 x 128 canvas. */
  map: T.CanvasTexture;
}
export function shrine(map?: T.CanvasTexture): Shrine;
