// Types for koi-runtime.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V8).
import type * as T from "three";
import type { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

/** 60: a variant of the cut. `history` is the trail's length (0.15-0.65), `flow` the flow map's pull (0-1), `force`
 *  the refraction (0-0.08). */
export interface Variant {
  id: "tide" | "lotus" | "jade";
  name: string;
  tint: string;
  edge: string;
  flow: number;
  history: number;
  force: number;
}
/** Lam Triều, Hồng Liên, Ngọc Tuyền. */
export const catalog: Variant[];
/** The variant of `o.id` with `o`'s colours and values; throws "Invalid preset" for anything else. */
export function validate(o: unknown): Variant;
/** 51: the default flow map, 512 x 128 (red and green the direction, 128 none), flipY off. Needs a document. */
export function flowMap(): T.CanvasTexture;
export interface Pool<V> {
  readonly used: number;
  /** A free item, or null when all are leased or the pool is disposed. */
  acquire(): { value: V; release(): boolean } | null;
  dispose(): void;
}
/** 59: a fixed pool of `capacity` items; `clear` runs on release, `dispose` on each item when the pool goes. */
export function createPool<V>(capacity: number, make: (i: number) => V, clear: (v: V) => void, dispose: (v: V) => void): Pool<V>;
export interface Cue {
  time: number;
  name: string;
}
/** 53: the events crossed since the last call, in time order of the list. */
export function eventCursor<E extends { time: number }>(events: E[]): { advance(now: number): E[]; reset(time?: number): void };
/** open 0.54 s, contact 1.06 s, clear 1.72 s. */
export const markers: Cue[];
export type Result = "hit" | "miss" | "cancel";
export interface Phase {
  t: number;
  cancelled: boolean;
  /** The clip's time: held at 0.83 s after a cancel. */
  pose: number;
  hit: boolean;
  /** Seconds after the contact (1.06 s). */
  age: number;
  alpha: number;
  spirit: number;
}
export function phase(t: number, result: Result): Phase;
/** The blade's base and tip, sampled `hz` times a second over `duration` by setting the mixer's time; the function
 *  returned writes them for any moment into `a` and `b`. The mixer's time is put back. */
export function recordSockets(mixer: { time: number; setTime(t: number): unknown }, root: T.Object3D, base: T.Object3D, tip: T.Object3D, duration: number, hz?: number): (t: number, a: T.Vector3, b: T.Vector3) => void;
/** 52: the trail strip from the sockets. */
export function trace(map: T.Texture, sample: (t: number, a: T.Vector3, b: T.Vector3) => void, n?: number): T.Mesh<T.PlaneGeometry, T.ShaderMaterial> & { seek(q: Phase, p: Variant): void };
/** 54: one impact's sparks and ring, pooled by tide(). */
export function impact(seed?: number): T.Group & { seek(age: number, origin: T.Vector3, p: Variant): void };
/** 55: the screen-space refraction ring, a pass for the composer. */
export function refraction(): ShaderPass & { seek(q: Phase, camera: T.PerspectiveCamera, origin: T.Vector3, force: number): void };
