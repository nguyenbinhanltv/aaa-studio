import type * as T from "three";
export const tracks: {id: string; title: string; at: number[]; names: string[]}[];
export function create(renderer: T.WebGLRenderer): {
  camera: T.PerspectiveCamera;
  scene: T.Scene;
  original(): void;
  render(index: number, frame: number): void;
  dispose(): void;
};
