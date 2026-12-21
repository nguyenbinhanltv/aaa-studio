import type * as T from "three";
import type { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

/** 09: shards along precomputed tracks of a swirling field. A pure function of the seconds. */
export function flow(count?: number, seed?: number): T.InstancedMesh<T.OctahedronGeometry, T.MeshBasicMaterial> & { seek(t: number): void };
/** 10: a trunk with limbs and forks in one mesh; the return stroke at 1.2 s shows only on a hit. */
export function lightning(seed?: number): T.Mesh<T.BufferGeometry, T.ShaderMaterial> & { seek(t: number, hit?: boolean): void };
/** 11: the distortion pass, to sit right after the RenderPass. seek() enables it from 1.2 s to 1.86 s while `world`
 *  is on screen. */
export type Ripple = ShaderPass & { seek(t: number, camera: T.PerspectiveCamera, world: T.Vector3, enabled?: boolean): void };
export function ripple(protectedRadius?: number): Ripple;
/** 12: the ground mark. */
export function sigil(radius?: number): T.Mesh<T.PlaneGeometry, T.ShaderMaterial> & { seek(t: number, hit?: boolean): void };
/** 13: the shot. Sets the camera's aspect, field of view, place and aim for `t`. */
export function direct(camera: T.PerspectiveCamera, t: number, aspect: number, motion?: boolean): void;
export interface Ultimate {
  group: T.Group;
  pass: Ripple;
  /** `layers`: flow, lightning, ripple, sigil, shot direction and halo, in that order. */
  seek(seconds: number, camera: T.PerspectiveCamera, aspect: number, o?: { hit?: boolean; motion?: boolean; layers?: boolean[]; controlCamera?: boolean }): void;
  dispose(): void;
}
export function ultimate(o?: { count?: number; seed?: number; radius?: number }): Ultimate;
