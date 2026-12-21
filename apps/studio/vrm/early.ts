// The early steps' values as the kit keeps them (its early-data module): marks over the 8 images, the head and
// body balance that becomes project.json placements, and the three-view guides behind the model. The kit server
// checks every value again; this file only lets the Studio show a change before the save returns.
import type { Placement } from "./models";

export const IMAGE_KEYS = ["head-front", "head-left", "head-right", "head-back", "body-front", "body-left", "body-right", "body-back"] as const;
export type ImageKey = (typeof IMAGE_KEYS)[number];

export type MarkType = "pen" | "ring" | "arrow" | "pin" | "whole";
export interface Mark {
  id: string;
  key: ImageKey;
  type: MarkType;
  color: string;
  /** In a viewBox 1000 wide and as tall as the image's aspect gives. */
  points: number[][];
  note: string;
}
export interface Marks {
  seq: number;
  items: Mark[];
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}
export interface Proportion {
  headScale: number;
  bodyScale: number;
  headOff: Vec3;
  bodyOff: Vec3;
}

export interface ThreeView {
  visible: boolean;
  opacity: number;
  scale: number;
  y: number;
  x: { front: number; side: number };
  base: number | null;
}
export const defaultThreeView = (): ThreeView => ({ visible: true, opacity: 40, scale: 1, y: 0, x: { front: 0, side: 0 }, base: null });

// The head sits on its seat 1.60 m above the body's origin; the body's origin is 0.725 m above its feet.
const HEAD_SEAT = 1.6;
const BODY_HALF = 0.725;
const MIN_SCALE = 0.01;

const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

/** The balance as placements (Blender metres); rotations already in the project are kept, the hair follows the head. */
export function toPlacements(v: Proportion, placements: Record<string, Placement | null> = {}) {
  const bs = v.bodyScale;
  const bo = v.bodyOff;
  const ho = v.headOff;
  const rot = (k: string) => (placements[k]?.rotation ?? [0, 0, 0]).slice();
  const body: Placement = { position: [bo.x, -bo.z, bo.y + BODY_HALF * bs].map(r6), rotation: rot("body"), scale: r6(bs) };
  const head: Placement = { position: [bo.x + bs * ho.x, -(bo.z + bs * ho.z), bo.y + bs * (HEAD_SEAT + ho.y)].map(r6), rotation: rot("head"), scale: r6(bs * v.headScale) };
  return { body, head, hair: structuredClone(head) };
}

const validPlacement = (t: Placement) => t.position.every((n) => Number.isFinite(n) && Math.abs(n) <= 100) && Number.isFinite(t.scale) && t.scale > 0 && t.scale <= 100;

/** A part's new size and offset, or null when the server would refuse them. */
export function clampPart(part: "head" | "body", scale: number, off: Vec3, current: Proportion): Proportion | null {
  if (![scale, off.x, off.y, off.z].every(Number.isFinite)) return null;
  const s = Math.max(MIN_SCALE, scale);
  const next: Proportion = part === "head" ? { ...current, headScale: s, headOff: { ...off } } : { ...current, bodyScale: s, bodyOff: { ...off } };
  const pl = toPlacements(next);
  return validPlacement(pl.head) && validPlacement(pl.body) ? next : null;
}
