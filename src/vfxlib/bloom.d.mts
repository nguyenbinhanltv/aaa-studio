import type * as T from "three";
import type { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

export type Element = "fire" | "water" | "ice" | "wind";
/** Each element's low and high colour. */
export const palettes: Record<Element, [low: number, high: number]>;
/** The mantle's dissolve mask, 512 x 256 greys on black, painted on `canvas` (a new one if none is given). Bright
 *  parts dissolve last. The texture's image is that canvas. */
export function ink(canvas?: HTMLCanvasElement): T.CanvasTexture;
/** 14, 15: twelve ribbons that bend and dissolve by the mask. */
export function mantle(map: T.Texture): T.InstancedMesh<T.PlaneGeometry, T.ShaderMaterial> & { seek(t: number, element: Element, open: number, cut: number, warp?: boolean): void };
/** 17: the rim and rising band of the shells around the actor. */
export function auraMaterial(): T.ShaderMaterial;
/** 18: the ring of stones; they fly only on a hit. `age` is seconds since the seal opened. */
export function fracture(seed?: number): T.InstancedMesh<T.DodecahedronGeometry, T.MeshStandardMaterial> & { seek(age: number, hit: boolean): void };
/** 19: the grading pass, to sit after the bloom and before the OutputPass. */
export function grade(): ShaderPass;
export interface Cue {
  open: number;
  cut: number;
  power: number;
  front: number;
  burst: number;
  push: number;
}
/** The exercise's curves at `t` seconds. */
export function cue(t: number, hit?: boolean): Cue;
