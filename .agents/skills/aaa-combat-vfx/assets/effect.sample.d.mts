// Types for effect.sample.mjs (the project Studio imports it from TypeScript).
import type * as THREE from "three";

export type Outcome = "hit" | "miss" | "cancel" | "block";
export interface SampleOptions {
  impact?: number;
  frames?: number;
  fps?: number;
  seed?: number;
}
export interface SampleEffect {
  root: THREE.Group;
  frames: number;
  fps: number;
  markers: { frame: number; kind: string }[];
  seek(frame: number, state?: { outcome?: Outcome; cancelAt?: number }): SampleEffect;
  dispose(): void;
}
export const clamp: (x: number) => number;
export const smooth: (a: number, b: number, f: number) => number;
export const windowed: (a: number, b: number, c: number, d: number, f: number) => number;
export const bell: (c: number, w: number, f: number) => number;
export const kick: (f: number, k?: number) => number;
export const seeded: (seed: number) => () => number;
export function create(T: typeof THREE, opt?: SampleOptions): SampleEffect;
