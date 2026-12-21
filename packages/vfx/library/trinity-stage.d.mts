// Types for trinity-stage.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V8).
import type * as T from "three";
import type { Moment, Preset } from "./trinity-art.mjs";

/** The figure, one merged mesh in the preset's colours. */
export function champion(p: Preset): T.Mesh;
export interface Signature {
  root: T.Group;
  /** `layers`: form, elements, cracks, light, camera (the lab's first five buttons). With `locked` the camera holds. */
  seek(t: number, o: { hit?: boolean; camera: T.PerspectiveCamera; aspect?: number; locked?: boolean; layers?: boolean[] }): Moment;
  dispose(): void;
}
/** A preset (checked by validate()) on the brush masks of library(). */
export function signature(data: Preset, kit: { maps: Record<string, T.Texture> }): Signature;
