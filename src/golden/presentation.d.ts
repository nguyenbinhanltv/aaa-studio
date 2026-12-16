import type * as T from "three";
import type { Clock } from "./motion";
export function presentation(
  model: T.Group,
  relic: T.Object3D,
  nodes: T.Object3D[],
  tone: { flash: { value: number }; rim: { value: T.Color } },
): Promise<{
  effects: T.Group;
  draw(camera: T.Camera, meta: Clock, time: number): void;
}>;
