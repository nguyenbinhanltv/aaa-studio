// Types for trinity-art.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V8).
import type * as T from "three";

/** 49: a signature's settings. `strike` is the contact in seconds (0.8-2), `spread` the wings' opening (0.6-1.25). */
export interface Preset {
  style: "fire" | "ice" | "storm";
  title: string;
  tint: string;
  accent: string;
  strike: number;
  spread: number;
  seed: number;
}
/** Hỏa Điệp, Băng Liên, Lôi Vũ. */
export const presets: Preset[];
/** The preset of `data.style` with `data`'s colours, strike, spread and seed; throws "Preset" for anything else. */
export function validate(data: unknown): Preset;
export interface Moment {
  t: number;
  /** Seconds after the contact (negative while charging). */
  age: number;
  charge: number;
  fade: number;
  /** A confirmed hit, from the contact on. */
  hit: boolean;
  open: number;
  power: number;
  view: number;
}
export function timeline(t: number, p: Preset, hit?: boolean): Moment;
/** 42: six 512 x 512 brush masks, grey in colour and alpha: wing, tail, petal, feather, flame, spark. */
export function library(): { maps: Record<string, T.CanvasTexture>; dispose(): void };
/** A wing's material: the mask tinted between the preset's two colours. */
export function pigment(map: T.Texture, p: Preset): T.ShaderMaterial;
/** The crack decal under the figure. */
export function ground(p: Preset): T.Mesh<T.PlaneGeometry, T.ShaderMaterial> & { seek(q: Moment): void };
/** Lôi Vũ's branching bolt. */
export function thunder(p: Preset): T.Mesh & { seek(q: Moment): void };
