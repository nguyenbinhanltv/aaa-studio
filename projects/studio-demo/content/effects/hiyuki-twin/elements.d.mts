import type { Group, Vector3 } from "three";
import type { create } from "./rose.mjs";

export const water: typeof create;
export const lightning: typeof create;
export function pathFor(make: typeof create, root: Group): undefined | ((frame: number) => {
  point: Vector3; angle: number; tilt: number; distance32: number;
});
