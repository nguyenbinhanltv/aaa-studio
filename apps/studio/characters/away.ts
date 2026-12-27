// A material that is put away for now (HU12, ./hidden.ts). three.js draws nothing with a material that is not `visible`, in the
// picture and in the shadows, and links no program for it. The game may write the same switch, to fade a cloak say: while the
// part is away it is told "not visible" and what it writes is kept, so the part comes back as the game wants it by then.
import type * as T from "three";

const own = new WeakMap<T.Material, { visible: boolean }>();
export const isAway = (m: T.Material) => own.has(m);
/** Whether its own code draws it, put away or not. */
export const ownVisible = (m: T.Material) => own.get(m)?.visible ?? m.visible;
export function putAway(m: T.Material) {
  if (own.has(m)) return;
  const kept = { visible: m.visible };
  own.set(m, kept);
  Object.defineProperty(m, "visible", { configurable: true, enumerable: true, get: () => false, set: (v: boolean) => (kept.visible = v) });
}
export function bringBack(m: T.Material) {
  const kept = own.get(m);
  if (!kept) return;
  own.delete(m);
  Object.defineProperty(m, "visible", { configurable: true, enumerable: true, writable: true, value: kept.visible });
}
