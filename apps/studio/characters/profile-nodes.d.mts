import type * as T from "three";
import type { Look } from "../project/actor-look";
export type Surface = { domElement: HTMLCanvasElement; render(scene: T.Scene, camera: T.Camera): void };
export function gpuViews(p: Look, geometry: T.BufferGeometry, colour: number, size: number,
  capture: (renderer: Surface, scene: T.Scene, view: (yaw: number) => void) => void,
  active: () => boolean): Promise<boolean>;
