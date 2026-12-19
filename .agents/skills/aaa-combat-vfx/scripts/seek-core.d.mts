// Types for seek-core.mjs (the project Studio imports it from TypeScript).
import type * as THREE from "three";

export interface SeekEffect {
  root: THREE.Object3D;
  frames: number;
  fps: number;
  markers?: { frame: number; kind: string }[];
  seek(frame: number, state?: { outcome?: string; cancelAt?: number }): unknown;
  dispose(): void;
}
export interface SeekReport {
  frames: number;
  probes: number;
  errors: string[];
}
/** Everything visible about the effect at this moment, as text. */
export function snapshot(root: THREE.Object3D): string;
/** Runs the frame contract's checks on fresh instances from `make`. */
export function check(T: typeof THREE, make: () => SeekEffect): SeekReport;
