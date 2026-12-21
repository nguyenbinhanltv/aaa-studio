// Types for shaders.mjs (moved byte for byte from the aaa-combat-vfx skill library, Studio v2 V2).
import type * as T from "three";
import type { LabTextures } from "./textures.mjs";

export const output: string;
export const plane: string;
export function shader(vertexShader: string, fragment: string, values?: Record<string, unknown>, add?: boolean): T.ShaderMaterial;
export function energy(tex: LabTextures, color?: T.ColorRepresentation): T.ShaderMaterial;
