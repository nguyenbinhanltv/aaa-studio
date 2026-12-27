// The types of preview-gltf.mjs for the TypeScript that calls it.
/** Throws for a file that is broken, too large, not of that kind, or that points at anything outside itself. */
export function inspectPreviewGLTF(buffer: ArrayBuffer, kind: "vrm" | "vrma" | "gltf"): Record<string, unknown>;
