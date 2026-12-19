// Types for moon-motion.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V8).
import type * as T from "three";

/** 21: the RGB brush mask, 512 x 128, on a canvas the texture reads (red body, green fire, blue core). */
export function brushMap(): T.CanvasTexture;
/** Local positions, one full row per frame: a float texture `count` wide and `frames` high. */
export function bakeVAT(geometry: T.BufferGeometry, frames: number, positionAt: (p: T.Vector3, f: number, i: number) => void): T.DataTexture;
/** Decoded source pixels into rows in the order of gl_VertexID; throws on a bad shape or lookup. */
export function unpackVAT(o: {
  pixels: ArrayLike<number>;
  width: number;
  height: number;
  frames: number;
  indices: ArrayLike<number>;
  bounds?: { min: number[]; max: number[] };
  flipY?: boolean;
  channels?: number;
}): T.DataTexture;
/** 22: the red scarf, 48 frames of vertex animation at 36 a second. */
export type Scarf = T.Mesh<T.PlaneGeometry, T.ShaderMaterial> & { seek(t: number): void; vat: T.DataTexture };
export function scarf(): Scarf;
/** 27: the evaluated surfaces of `root` in world space, additive; the caller owns the buffers. */
export type Snapshot = T.Group & { fade(alpha: number): void; dispose(): void };
export function snapshot(root: T.Object3D): Snapshot;
/** 26: the blade trail between two sockets, painted with the mask's channels. */
export type Ribbon = T.Mesh<T.PlaneGeometry, T.ShaderMaterial> & {
  sample(start: number, end: number, pair: (t: number, a: T.Vector3, b: T.Vector3) => void, alpha: number, paint?: boolean): void;
};
export function ribbon(tex: T.Texture, n?: number): Ribbon;
/** The cut's timing: charge, strike from 0.96 s, contact at 1.48 s, recovery; `phase` names the moment. */
export interface Cut {
  t: number;
  charge: number;
  strike: number;
  recover: number;
  age: number;
  confirmed: boolean;
  gate: number;
  trail: number;
  push: number;
  pan: number;
  phase: string;
}
export function cut(t: number, hit?: boolean): Cut;
/** Camera keys: [seconds, vertical field of view in degrees, x, y]. */
export type ShotKey = [number, number, number, number];
export const defaultShot: ShotKey[];
/** The field of view, x and y at `t`, eased between keys; throws on an empty track. */
export function shotAt(keys: number[][], t: number): number[];
/** 30: sets the camera's aspect, field of view, place and aim for the cut; fixed framing without `motion`. */
export function frameShot(camera: T.PerspectiveCamera, aspect: number, q: Cut, motion: boolean, keys?: number[][]): void;
