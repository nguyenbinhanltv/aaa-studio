// The Sovereign form's shared state: the `F` object that src/dualform.ts dualForm() owns and the modules
// split out of it read and write, and the constants they share. Fields are former `let` variables of
// dualForm().
import * as T from "three";
import type { Pose } from "./actors";

export const UP = new T.Vector3(0, 1, 0);
// Radius she stays inside while in the form.
export const ARENA = 11.4;

// D2: Skyrend's black-and-white frames: the post pass's kind, frames held.
// vfx-r53: timed on the clip (0.95 s, r48 0.73 s): white, the strokes inverted, the brush mass, white strokes on
// black, the white line, inverted again.
export const INK: [number, number][] = [
  [8, 4],
  [9, 8],
  [7, 9],
  [5, 18],
  [6, 12],
  [9, 6],
];
export const SKETCH_HOLD = 0.7; // vfx-r53: the line drawing holds as long as the clip's (0.42)
export const INK_LONGER = (57 - 12) / 60 + (SKETCH_HOLD - 0.42); // vfx-r53: seconds later than r44's ink and line drawing, for the hand-back

// Sovereign basic chain: clip, damage per hit, Zeal per hit.
export const CHAIN: [Pose, number, number][] = [
  ["Sov_Combo_1", 1500, 8],
  ["Sov_Combo_2", 1750, 10],
  ["Sov_Combo_3", 2300, 6],
  ["Sov_Combo_4", 3000, 14],
  ["Sov_Combo_5", 3400, 18],
];

/** The form's core state as a fight starts (dualForm's `s`; reset() assigns it again). */
export const freshCore = () => ({
  // 0 = base, 1 = Sovereign. `left` > 0 with form 0 is the mid-form shift.
  form: 0,
  left: 0,
  zeal: 0,
  energy: 0,
  sta: 100,
  rest: 0,
  scars: 0,
  scarLeft: 0,
  tickIn: 0,
  alt: 0,
  vy: 0,
  air: false,
  glide: false,
  // Seconds of a scripted rise (the rising half of the enhanced heavy).
  lift: 0,
  // Plunge: the height it started from and the seconds until it lands.
  fall: 0,
  fallFrom: 0,
  stasis: 0,
  stage: 0,
  chainLeft: 0,
  // Windows for the follow-ups: heavy stage two, skill stage two.
  heavy2: 0,
  skill2: 0,
  stature: 1,
  buffs: [false, false, false],
  last: "",
});

/** A move in progress: what kind, its clip, its chain stage and how many times it has hit. */
export type Move = { kind: string; clip: Pose; stage: number; count: number };

export type FormState = {
  move: Move | null;
  fin: {
    t: number;
    hit: number;
    frames: number;
    side: number;
    beat: number;
    drawn: number;
    lance: boolean; // vfx-r42: the lance of light and the eye glint have fired
    glint: boolean;
    star: boolean; // vfx-r43: the white star at the wide shot has fired
  } | null;
  streak: number;
  lineLeft: number;
  riftLeft: number;
  beamLeft: number;
};
