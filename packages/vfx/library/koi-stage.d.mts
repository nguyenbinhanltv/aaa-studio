// Types for koi-stage.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V8).
import type * as T from "three";
import type { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import type { Phase, Variant, Result } from "./koi-runtime.mjs";

/** 57: the spirit koi, a skinned mesh of seven bones. */
export function koi(): T.SkinnedMesh & { seek(q: Phase): void };
/** Takes `root` out of its parent and disposes every mesh under it. */
export function disposeTree(root: T.Object3D): void;
export interface Tide {
  root: T.Group;
  /** `layers`: trail, sparks, refraction, camera, spirit, transform (52, 54, 55, 56, 57, 58). With `camera`, the shot
   *  sets it and the refraction pass follows. `active` is the impacts leased from the pool of three. */
  seek(seconds: number, p: Variant, o?: { mode?: Result; camera?: T.PerspectiveCamera; aspect?: number; layers?: boolean[] }): Phase & { active: number };
  /** The flow map the trail reads; its image is the 512 x 128 canvas of flowMap(). */
  map: T.Texture;
  distort: ShaderPass;
  /** The blade's tip at the contact. */
  origin: T.Vector3;
  dispose(): void;
}
export function tide(map?: T.Texture): Tide;
