// Types for wyrm-art.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V8).
import type * as T from "three";

export type Quality = "low" | "medium" | "high";
/** 40: per tier, the lab's pixel ratio, the core sphere's segments and the flecks drawn. */
export const levels: Record<Quality, [number, number, number]>;
/** The cue's timing: world turn, call, cut from 1.76 s, contact at 2.25 s; `frame` is the flipbook frame (0-5) for
 *  half a second after a confirmed contact, -1 otherwise. */
export interface Timing {
  t: number;
  age: number;
  world: number;
  call: number;
  cut: number;
  alpha: number;
  energy: number;
  frame: number;
  impact: number;
}
export function timing(t: number, hit?: boolean): Timing;
/** 32: six 128 x 128 impact frames side by side on a 768 x 128 canvas, white in alpha; the texture's image. */
export function frames(): T.CanvasTexture;
/** 32: one frame of the sheet on a plane; -1 hides it. */
export type Cel = T.Mesh<T.PlaneGeometry, T.ShaderMaterial> & { seek(frame: number): void };
export function cel(map: T.Texture): Cel;
/** 31: the crescent slash. */
export type Crescent = T.Mesh<T.PlaneGeometry, T.ShaderMaterial> & { seek(q: Timing): void };
export function crescent(): Crescent;
/** 39: the core's node graph: source A, source B, a blend, a curve, a colour (#rrggbb) and a strength (0-4). */
export interface Graph {
  source: "veins" | "rings" | "storm";
  second: "veins" | "rings" | "storm";
  blend: "solo" | "product" | "add" | "difference";
  curve: "smooth" | "steps" | "inverse";
  color: string;
  power: number;
}
export const graphDefault: Graph;
/** The graph as a material; throws "Invalid graph" for a node, colour or strength it does not know. */
export function compileGraph(g: Graph): T.ShaderMaterial;
/** 35: the backdrop that turns into the other world. */
export type Landscape = T.Mesh<T.PlaneGeometry, T.ShaderMaterial> & { seek(q: Timing, aspect: number): void };
export function landscape(): Landscape;
/** 36: the impact rays over the whole screen. */
export function impactPass(): T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
