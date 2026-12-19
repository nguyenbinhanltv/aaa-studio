import type * as T from "three";
import type { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import type { Cue, Element } from "./bloom.mjs";

export interface Regalia {
  group: T.Group;
  /** The grading pass (bloom.mjs grade()); seek() enables it with the layer. */
  pass: ShaderPass;
  /** `layers`: warp, dissolve, motes, aura, fracture, grade, shot direction, in that order. With `camera`, the shot
   *  sets its aspect, field of view, place and aim. `bias` is added to the dissolve threshold. */
  seek(seconds: number, o?: { element?: Element; hit?: boolean; motion?: boolean; layers?: boolean[]; bias?: number; camera?: T.PerspectiveCamera; aspect?: number }): Cue;
  /** Does not dispose `map`: it is the caller's. */
  dispose(): void;
}
export function regalia(map: T.Texture): Regalia;
