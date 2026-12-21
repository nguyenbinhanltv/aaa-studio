// Types for eclipse-fx.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V2).
import type * as T from "three";

export function ink(): T.CanvasTexture;
export function crescent(map: T.Texture): T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
export function sigil(dye?: T.Color): T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
export function curl(field: T.Texture, count?: number): T.Points<T.BufferGeometry, T.ShaderMaterial>;
export function eclipse(field: T.Texture): T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
export function shafts(field: T.Texture): T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
export function manga(): T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
