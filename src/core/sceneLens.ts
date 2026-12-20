import type { Scene } from "three";
import type { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";

// A stand can supply one temporary HDR pass for the current shot.
// Keep the pass out of the scene graph and out of serialized userData.
export const sceneLens = new WeakMap<Scene, ShaderPass>();
