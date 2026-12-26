// Apart from ./vrm.ts, which brings three.js: the project list, which has none, asks this too.
/** Whether the bytes of a glTF binary hold a VRM (0.x or 1.0), read from its JSON chunk without parsing the model.
 *  False for anything that is not a GLB. */
export function isVrm(bytes: ArrayBuffer | Uint8Array): boolean {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b.byteLength < 20) return false;
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // "glTF", then the JSON chunk's length and type ("JSON").
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(16, true) !== 0x4e4f534a) return false;
  const length = view.getUint32(12, true);
  if (length > b.byteLength - 20) return false;
  try {
    const json = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + length))) as { extensionsUsed?: unknown };
    const used = Array.isArray(json.extensionsUsed) ? json.extensionsUsed : [];
    return used.includes("VRMC_vrm") || used.includes("VRM");
  } catch {
    return false;
  }
}
