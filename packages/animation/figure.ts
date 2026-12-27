// The grey figure: the body on every card of the library, the one that stands in on an empty stage, and the one agents work on.
import type { Rig } from "./body";
import { ARM, bends, make, over, SHIRT, TROUSERS, type Build } from "./build";

/** A woman of 1.60 m with slender limbs, in a close top, short trousers and flat shoes, without a face. */
export const FIGURE: Build = {
  joints: {
    hips: [0, 0.9, 0], spine: [0, 0.985, -0.004], chest: [0, 1.09, -0.006], upperChest: [0, 1.19, -0.01], neck: [0, 1.325, -0.012], head: [0, 1.405, 0],
    Shoulder: [0.025, 1.288, -0.008], UpperArm: [0.145, 1.288, -0.012], LowerArm: [0.4, 1.288, -0.014], Hand: [0.625, 1.288, -0.012],
    UpperLeg: [0.085, 0.865, 0], LowerLeg: [0.085, 0.475, 0.004], Foot: [0.085, 0.075, -0.012], Toes: [0.085, 0.02, 0.103],
  },
  head: [1.6, 1.385], girth: 1, fingers: true, vrm: 1, toes: bends,
  clothes: {
    trousers: { grey: 0x5f6472, trunk: TROUSERS.trunk, legs: over(TROUSERS.legs, -0.15, 0.55, 0) },
    top: { grey: 0x9499a6, trunk: SHIRT, arms: over(ARM, 0.5, 1.35, 0.008) },
  },
  shoe: [
    [-0.055, 0.01, 0.052, 0.012], [-0.051, 0.005, 0.064, 0.022], [-0.043, 0.001, 0.076, 0.029], [-0.033, 0, 0.083, 0.032], [0, 0, 0.09, 0.034], [0.06, 0, 0.066, 0.038],
    [0.115, 0, 0.045, 0.043], [0.14, 0.001, 0.041, 0.041], [0.16, 0.003, 0.035, 0.034], [0.176, 0.005, 0.028, 0.022], [0.185, 0.009, 0.018, 0.008],
  ],
};
export const figure = (): Rig => make(FIGURE);
