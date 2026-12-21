import type * as T from "three";

/** The four inks, in the order the room shows them: silk, quill, flame, shard. */
export const brushes: string[];
/** One ink as a 1024 x 256 alpha mask: left is the tail, right the tip. */
export function paintBrush(name: string): HTMLCanvasElement;
/** The eight drawings of an impact, 4 x 2 cells of 256, as an alpha mask. */
export function paintAtlas(name: "cuts" | "rings"): HTMLCanvasElement;
export interface BrushSet {
  /** The four inks, then "cuts" and "rings"; each texture's image is its canvas. */
  maps: Record<string, T.CanvasTexture>;
  dispose(): void;
}
export function makeBrushSet(): BrushSet;
