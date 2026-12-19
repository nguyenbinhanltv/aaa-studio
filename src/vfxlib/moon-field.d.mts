// Types for moon-field.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V8).
import type * as T from "three";

/** 23: 1,024 embers simulated on the GPU at 30 steps a second. Going back resets and steps again from the seed.
 *  Needs EXT_color_buffer_float on `renderer`; throws if the compute pass does not build. */
export type Embers = T.Points<T.BufferGeometry, T.ShaderMaterial> & { seek(t: number, hit?: boolean): void; release(): void };
export function embers(renderer: T.WebGLRenderer, side?: number): Embers;
/** 28: the moon gate, a mountain scene drawn into its own target each frame; 24 is its rays. */
export type Gateway = T.Mesh<T.PlaneGeometry, T.ShaderMaterial> & { renderWorld(renderer: T.WebGLRenderer, t: number, open: number, rays: boolean): void; release(): void };
export function gateway(size?: number): Gateway;
/** 29: grass that sways and bends away from the contact on a confirmed hit. */
export type Meadow = T.Mesh<T.BufferGeometry, T.ShaderMaterial> & { seek(t: number, confirmed: boolean): void };
export function meadow(count?: number): Meadow;
/** 25: the contact's flash and smoke puffs, `age` seconds after the contact. */
export type Smoke = T.InstancedMesh<T.IcosahedronGeometry, T.ShaderMaterial> & { seek(age: number, hit: boolean): void };
export function smoke(): Smoke;
