// Rin's own staged sequences, played by the game's cutscene director (see
// src/cutscene.ts for Shot, Beat and Cutscene, src/cinematics.ts for the others).
// The kit (src/dualform.ts) starts them and answers their cue beats with effects.
import type { Cutscene } from "./cutscene";

/** Cue beats the kit answers, in order. "transform-depth" also goes out through
 * the host's optional cue hook, for a video layer laid over it later. */
export type TransformCue = "wrists" | "brow" | "wrap" | "star" | "transform-depth" | "swirl" | "sword" | "flash" | "land"; // vfx-r44

// vfx-r44: Sovereign transformation rebuilt after the clip the user gave (C:/Users/PC/Videos/1215/1215-1.mp4,
// 0-2.9 s), 2.95 s with the hand-back. Points are [right, up, forward] from where she stands, facing her target.
// vfx-r46: the clip Transform_In_Cine (2.9 s) plays under these shots, keyed on the same beats
// (tools/patches/rin-transform-cine.py); Transform_In (1.1 s) is only for play without the director.
export const RIN_TRANSFORM: Cutscene = {
  name: "rin-transform",
  clock: "real",
  duration: 2.95,
  blend: 0.3,
  shots: [
    // 1. Close, from above and in front: head bowed, wrists crossed, palms out; motes in the dark.
    {
      at: 0,
      cut: true,
      ease: "out",
      eye: [
        [0.0, 1.6, 1.05], // vfx-r49: level with her face and crossed wrists (r48 looked down on her hair)
        [0.0, 1.56, 0.9],
      ],
      look: [[0, 1.45, 0]],
      lift: 1,
      fov: [36, 33],
      roll: 0,
      light: 1,
      tint: "#7eeaff",
      solo: true,
    },
    // 2. Her chest and palms: deep water closes round her, the light at her hands turns violet.
    {
      at: 0.42,
      cut: true,
      ease: "out",
      eye: [
        [0.55, 1.65, 1.5],
        [0.42, 1.6, 1.3],
      ],
      look: [[0, 1.6, 0]],
      lift: 1,
      fov: 34,
      roll: [-3, -1],
      light: 1,
      tint: "#9370db",
      solo: true,
    },
    // 3. Straight on, a white star bursting from her chest.
    {
      at: 0.52,
      cut: true,
      ease: "out",
      eye: [
        [0, 1.26, 3.1],
        [0, 1.26, 2.9],
      ],
      look: [[0, 1.45, 0]],
      lift: 1,
      fov: 42,
      roll: 0,
      light: 1,
      tint: "#ecffff",
      solo: true,
    },
    // 4. The void: she floats in deep blue under a shaft of light from straight above; a slow push in.
    {
      at: 0.72,
      cut: true,
      ease: "inOut",
      eye: [
        [0, 1.4, 6.0], // vfx-r48: wide, small in the void under the shaft, as the clip (r45 2.7 m)
        [0, 1.5, 5.2],
      ],
      look: [[0, 1.95, 0]],
      lift: 1,
      fov: [38, 35],
      roll: [0, 2],
      light: 1,
      tint: "#28bcff",
      solo: true,
    },
    // 5. A rush through a bright cyan swirl: the lens swings and rolls, the field opens.
    {
      at: 1.65,
      ease: "in",
      eye: [
        [0.7, 1.4, 2.3],
        [-0.6, 1.65, 1.15],
      ],
      look: [[0, 1.5, 0]],
      lift: 1,
      fov: [50, 74],
      roll: [2, 28],
      light: 1,
      tint: "#7eeaff",
      solo: true,
    },
    // 6. Low and close, three-quarter from the front, round to her back as her arm rises and the greatsword forms.
    {
      at: 1.95,
      cut: true,
      ease: "inOut",
      eye: [
        [-0.85, 1.45, 1.45], // vfx-r49: her face under the raised arm, from the front-left; vfx-r53: round to her back-left, as the clip
        [-1.0, 1.5, 0.5],
        [-0.75, 1.55, -0.7],
      ],
      look: [[0, 2.2, 0]], // vfx-r57: up, so the glass greatsword over her hand is in frame (1.8)
      lift: 0.6,
      fov: [40, 37],
      roll: [6, 3],
      light: 1,
      tint: "#ecffff",
      solo: true,
    },
    // 7. High behind her, back in the arena (the kit draws the white flash first); then the play camera.
    {
      at: 2.74,
      cut: true,
      ease: "out",
      eye: [
        [0, 3.5, -4.9],
        [0, 3.15, -4.4],
      ],
      look: [[0, 0.4, 1.8]],
      fov: 56,
    },
  ],
  beats: [
    { at: 0.02, cue: "wrists" },
    { at: 0.28, cue: "brow" },
    { at: 0.42, cue: "wrap" },
    { at: 0.52, cue: "star" },
    { at: 0.72, cue: "transform-depth" },
    { at: 1.65, cue: "swirl" },
    { at: 1.98, cue: "sword" },
    { at: 2.66, cue: "flash" },
    { at: 2.75, cue: "land" },
  ],
  bars: [
    [0, 0],
    [0.12, 1],
    [2.72, 1],
    [3.0, 0],
  ],
  // The construct waits, as it does through her other sequences.
  world: [
    [0, 1],
    [0.12, 0.04],
    [2.74, 0.04],
    [3.05, 1],
  ],
  domain: [
    [0.38, 0],
    [0.5, 1],
    [2.62, 1],
    [2.76, 0],
  ],
  exposure: [
    [0, 1],
    [0.5, 1],
    [0.56, 1.6],
    [0.72, 1.0], // vfx-r50: the dome is darker, she is lit (r49 0.7, r48 0.8, r47 0.5)
    [1.6, 1.0],
    [1.78, 1.5],
    [1.95, 1.0],
    [2.6, 1.0],
    [2.7, 1.6],
    [2.82, 1],
  ],
};
