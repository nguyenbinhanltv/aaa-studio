// Types for prism.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V9).
import type * as T from "three";

/** 70: a recipe of the composition editor. `seed` 1-255, `emission` 0.5-4, `speed` 0.25-2. */
export interface Recipe {
  name: string;
  shape: "silk" | "quill" | "flame" | "shard";
  tone: string;
  edge: string;
  seed: number;
  emission: number;
  speed: number;
}
/** Thiên Hồ, Xích Diệm, Nguyệt Ảnh. */
export const recipes: Recipe[];
/** The recipe's seven fields, or throws "Invalid preset" for anything else. */
export function validate(p: unknown): Recipe;
/** A Cẩm Lý, Tam Ấn or Long Ấn JSON's colours on the matching recipe; throws "Unknown palette" otherwise. */
export function adaptPalette(doc: unknown): Recipe;
/** 63: the 256 x 256 elemental field of a seed (red contour, green ridges, blue emission gate), wrapped. */
export function element(seed: number): T.CanvasTexture;
/** 69: `limit` instances shared by `count` casters (1-7): the first takes 55 %, the rest split what is left. */
export function budget(count: number, limit?: number): number[];
export interface Caster {
  group: T.Group;
  /** `layers`: 61 slash, 64 bloom (the host's), 65 dissolve, 66 fragments, 67 energy paths, 68 environment (the host's). */
  seek(t: number, p: Recipe, field: T.Texture | undefined, quota: number, layers: boolean[], main?: boolean): void;
  dispose(): void;
}
/** One figure with its slash strips, dissolve, fragments and energy paths, on the mask texture `mask`. */
export function caster(mask: T.Texture, style?: number): Caster;
/** 68: the full-screen environment behind the casters. */
export function horizon(): T.Mesh & { seek(t: number, p: Recipe, aspect: number, on: boolean): void };
