// Frames shared by the effects and the sound of HIYUKI's katana skill (clip ue_katana_iai, 30 fps, 0-based).
import { rng } from "./prims";

/** The 14 straight space cuts after the white flash: one born every ~1.5 frames from f201. */
export const CUT_BORN: number[] = (() => {
  const r = rng(4243);
  return Array.from({ length: 14 }, (_, k) => 201 + k * 1.45 + r() * 0.8);
})();
