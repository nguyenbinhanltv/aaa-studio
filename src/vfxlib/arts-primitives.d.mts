// Types for arts-primitives.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V7).
import type * as T from "three";

export function V(x?: number, y?: number, z?: number): T.Vector3;
export const tau: number;
export const S: (x: number, min: number, max: number) => number;
export function instances(g: T.BufferGeometry, n: number, color: T.ColorRepresentation): T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
/** Write instance `i`: at `pos`, its Y axis along `direction`, scaled to `width` by `length`. */
export function put(mesh: T.InstancedMesh, i: number, pos: T.Vector3, direction: T.Vector3, width: number, length: number, twist?: number): void;
/** A tapered two-edge strip; `trace` writes each sample's left and right vertex. */
export interface Stroke extends T.Mesh<T.PlaneGeometry, T.ShaderMaterial> {
  trace(fn: (x: number, position: T.BufferAttribute, left: number, right: number) => void, strength?: number): void;
}
export function stroke(color: T.ColorRepresentation, n?: number, ink?: boolean): Stroke;
export interface SwordFleet extends T.Group {
  place(i: number, tip: T.Vector3, dir: T.Vector3, scale: number): void;
}
export function swordFleet(n: number, color: T.ColorRepresentation): SwordFleet;
export function disk(field: T.Texture, color: T.ColorRepresentation, gravity?: boolean): T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
export function motes(n: number, color: T.ColorRepresentation): T.Points<T.BufferGeometry, T.ShaderMaterial>;
