import type * as T from "three";
export const beats: number[];
export function cameraShot(camera: T.PerspectiveCamera, frame: number): void;
export function create(three: typeof T, options: {fragmentShader: string}): {
  root: T.Group;
  seek(frame: number): void;
  dispose(): void;
};
