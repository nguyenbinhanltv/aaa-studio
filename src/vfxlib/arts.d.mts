// Types for arts.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V7).
import type * as T from "three";
import type { LabTextures } from "./textures.mjs";

/** Vietnamese label, accent colour, contact in seconds, duration in seconds, inspection time in seconds. */
export type Spell = [name: string, color: number, contact: number, duration: number, initial: number];
/** The six families, each with its spells by id. */
export const packs: [title: string, items: Record<string, Spell>][];
/** Every spell of every family, by id. */
export const spells: Record<string, Spell>;
export interface Cast {
  group: T.Group;
  duration: number;
  contact: number;
  /** Pose the spell `t` seconds in; returns the camera weight, 0 unless the spell directs the camera. */
  seek(t: number, state?: { confirmed?: boolean; cancelAt?: number }): number;
  dispose(): void;
}
export function cast(id: string, tex: LabTextures): Cast;
