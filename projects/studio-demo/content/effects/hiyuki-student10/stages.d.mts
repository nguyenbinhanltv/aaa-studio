import type * as T from "three";
import type { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
export type Trace = { root: T.Vector3; g: T.Vector3; tip: T.Vector3; head: T.Vector3 };
export type Id = "loi-giang" | "anh-liet" | "hoa-luan";
export interface SetPiece {
  uniforms: Partial<Record<"feetA" | "feetB" | "hip" | "footL" | "footR" | "center", { value: T.Vector3 }>>;
  lens: ShaderPass | null;
  draw(frame: number, enabled: boolean, camera: T.PerspectiveCamera, view: string): void;
}
export const stages: Record<Id, {
  shot(frame: number, view: string): [number, number, number, number, number];
  stage(group: T.Group, trace: Trace[]): SetPiece;
}>;
