import type { Group, LoadingManager } from "three";
/** The numbers of the file's GlobalSettings (UpAxis, FrontAxis, UnitScaleFactor...); {} when it has none, or is a text. */
export function fbxSettings(bytes: Uint8Array): Record<string, number>;
/** three's FBXLoader, with the file's axes and unit in userData.fbxSettings. `before` sees the bytes it is about to read. */
export function parseFBX(data: ArrayBuffer | Uint8Array, manager?: LoadingManager, o?: { skipTextures?: boolean; skipClips?: boolean; before?: (bytes: Uint8Array) => void }): Group;
