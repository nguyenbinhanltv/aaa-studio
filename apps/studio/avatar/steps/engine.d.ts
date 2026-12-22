// Round A4: the parts of the avatar engine (packages/avatar, the Charakuru kit's own browser modules, plain JS) that
// steps 1-3 of Xưởng nhân vật use, typed for the Studio's TypeScript. Declared by a pattern so this file stays the
// steps' own: a declaration next to the engine file (packages/avatar/**/*.d.mts) wins over it when one is added.

declare module "*/packages/avatar/steps/early-data.mjs" {
  /** The 8 images, in the kit's order: head front, left, right, back, then the body's. */
  export const IMAGE_KEYS: readonly ("head-front" | "head-left" | "head-right" | "head-back" | "body-front" | "body-left" | "body-right" | "body-back")[];
  export const MARK_TYPES: readonly ("pen" | "ring" | "arrow" | "pin" | "whole")[];
  export const FEATURES_LIMIT: number;
  export const NOTE_LIMIT: number;
  export const MARK_LIMIT: number;
  export const POINT_LIMIT: number;
  /** The marks as the screen sends them, checked and trimmed (the server's check); throws on bad input. */
  export function cleanMarks(m: unknown): { seq: number; items: { id: string; key: string; type: string; color: string; points: number[][]; note: string }[] };
}

declare module "*/packages/avatar/fbx.mjs" {
  import type { Group, LoadingManager } from "three";
  /** three's FBXLoader, with the file's axes and unit in userData.fbxSettings. */
  export function parseFBX(data: ArrayBuffer | Uint8Array, manager?: LoadingManager, o?: { skipTextures?: boolean }): Group;
}

declare module "*/packages/avatar/models.mjs" {
  import type { Group, Object3D } from "three";
  /** A binary FBX 7.x read as the kit reads it (its axes and unit, back faces shown); throws on a file it refuses. */
  export function parseModel(data: Uint8Array, o?: { path?: string; resources?: { path: string }[]; files?: Map<string, Uint8Array>; ignoreTextures?: boolean }): Promise<Group>;
  /** The model wrapped in its recorded source orientation (Blender XYZ degrees). */
  export function orient(root: Object3D, orientation?: number[] | null): Object3D;
}
