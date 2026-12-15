// The game's cutscenes, as data for the director in cutscene.ts. Points are
// [right, up, forward] metres from the anchor (Rin, facing the construct, unless a
// sequence says otherwise) or from the actor a shot follows; times are seconds on
// the sequence's own clock. Beats name things the game knows how to do: Rin's
// clips (tools/blender/rin_clips.py), the construct's control-rig tracks
// (tools/blender/cam_rig.py), and the effects and overlays in src/boss.ts.
import type { Cutscene } from "./cutscene";

// Resonance Liberation cut-in. Runs on Rin's clock against Ultimate_Liberation:
// coil 0.00, surge 0.50, leap 0.55, blade charge 0.82, swing 1.58, cleave 1.67,
// landing 2.28. The world is all but frozen until the cleave lands.
export const LIBERATION: Cutscene = {
  name: "liberation",
  clock: "hero",
  duration: 2.4,
  blend: 0.5,
  shots: [
    // From the gameplay camera into a low telephoto close-up as she coils.
    {
      at: 0,
      ease: "out",
      eye: [[0.95, 0.85, 2.25]],
      look: [[0, 1.14, 0]],
      fov: 30,
      roll: -3,
      light: 1,
      solo: 0.3,
    },
    // Surge and leap, wide and low from behind her off side.
    {
      at: 0.5,
      cut: true,
      ease: "out",
      eye: [
        [-3.3, 0.55, -0.9],
        [-3.0, 0.8, -1.4],
      ],
      look: [
        [0, 1.5, 0],
        [0, 2.1, 0],
      ],
      lift: 0.6,
      fov: [60, 56],
      roll: -9,
      shake: [0.55, 0.15],
    },
    // Suspended in the air, blade charging: telephoto on the face.
    {
      at: 0.86,
      cut: true,
      eye: [
        [1.45, 1.85, 2.3],
        [1.05, 2.0, 1.9],
      ],
      look: [[0, 1.5, 0]],
      lift: 1,
      fov: [26, 28],
      roll: [5, 9],
      light: 1,
      solo: true,
    },
    // Over her shoulder as the blade comes down; the impact frame lands here.
    {
      at: 1.52,
      cut: true,
      ease: "out",
      eye: [
        [-1.0, 2.9, -2.8],
        [-0.8, 2.6, -2.3],
      ],
      look: [[0, 1.0, 0]],
      lookGap: 0.65,
      lift: 0.5,
      fov: [40, 62],
      roll: -6,
      shake: [0, 0.5],
    },
    // The rift and the waves from a wide crane, through her landing.
    {
      at: 1.74,
      cut: true,
      ease: "out",
      eye: [
        [4.4, 5.6, -4.4],
        [6.0, 4.3, -1.6],
      ],
      look: [[0, 0.5, 0]],
      lookGap: 0.5,
      fov: [60, 55],
      roll: [4, 0],
      shake: [0.6, 0.1],
    },
  ],
  bars: [
    [0.02, 0],
    [0.26, 1],
    [2.2, 1],
    [2.6, 0],
  ],
  world: [
    [0, 1],
    [0.14, 0.03],
    [1.6, 0.03],
    [1.95, 1],
  ],
  domain: [
    [0, 0],
    [0.34, 1],
    [2.15, 1],
    [2.84, 0],
  ],
  exposure: [
    [0, 1],
    [0.3, 0.9],
    [1.64, 0.9],
    [1.7, 1.25],
    [2.3, 1],
  ],
};

// ---------------------------------------------------------------------------
// The four boss-fight sequences, played by the boss cutscene director (boss.ts).

// 1. Boss Awakening. Rin stands with her hand on the hilt (first frame of
// Intro_Draw) and the construct sleeps on the first frame of Boss_Awaken until
// their beats come: gauntlets align 2.33, roar 2.73, draw cut 3.31.
export const BOSS_INTRO: Cutscene = {
  name: "intro",
  clock: "real",
  duration: 4.5,
  blend: 0.4,
  skippable: true,
  shots: [
    // Dolly a hand above the engraved paving toward the torii (Blender track).
    { at: 0, cut: true, track: "Intro_Dolly" },
    // Tight orbit round the construct as it powers up.
    {
      at: 1.5,
      cut: true,
      ease: "out",
      follow: "boss",
      eye: [
        [2.1, 0.55, -2.2],
        [0.8, 0.75, -2.9],
        [-1.25, 1.1, -2.55],
      ],
      look: [
        [0, 1.15, 0],
        [0, 1.5, 0],
      ],
      fov: [40, 34],
      roll: [8, 3],
      shake: [0, 0.3],
    },
    // Rin draws: telephoto close-up, golden-hour rim on her hair and the edge.
    {
      at: 3.0,
      cut: true,
      eye: [
        [0.95, 1.36, 2.0],
        [0.6, 1.4, 1.7],
      ],
      look: [[0, 1.34, 0]],
      fov: [24, 27],
      roll: -5,
      light: 1,
      tint: "#ffb04a",
    },
    // Swing round behind her into the gameplay camera's own position.
    {
      at: 3.9,
      ease: "inOut",
      eye: [
        [1.7, 1.5, -1.0],
        [2.7, 1.75, -3.41],
      ],
      look: [[0.92, 1.32, 0.42]],
      fov: 52,
      roll: 0,
    },
  ],
  beats: [
    { at: 0, hero: "Intro_Draw", hold: true },
    { at: 0, boss: "Boss_Awaken", wait: 1.55 },
    { at: 0.02, vfx: "leaves" },
    { at: 0.55, vfx: "leaves" },
    { at: 1.55, vfx: "stir" },
    { at: 1.55, sfx: "warn" },
    { at: 2.0, cue: "release" },
    { at: 2.33, vfx: "align" },
    { at: 1.8, ui: "title", show: true },
    { at: 2.73, vfx: "roar" },
    { at: 2.73, sfx: "boom" },
    { at: 3.31, impact: 2 },
    { at: 3.31, vfx: "glint" },
    { at: 2.82, ui: "title", show: false },
  ],
  bars: [
    [0, 0],
    [0.3, 1],
    [4.05, 1],
    [4.5, 0],
  ],
  exposure: [
    [0, 0.62],
    [1.3, 0.95],
    [2.68, 0.86],
    [2.8, 1.22],
    [3.4, 1],
  ],
};

// 2. Phase 2 enrage, at half health. The pair is restaged 5 m apart with 3.4 m of
// clear floor behind Rin for her slide. Surge 0.92, shockwave 1.2, Rin braces
// from 1.1 and slides until 2.45; the atmosphere turns from the shockwave on.
export const PHASE2: Cutscene = {
  name: "phase2",
  clock: "real",
  duration: 4.0,
  blend: 0.5,
  skippable: true,
  shots: [
    // Beat 1: low under the construct as it coils and surges upward.
    {
      at: 0,
      cut: true,
      ease: "in",
      follow: "boss",
      eye: [
        [1.75, 0.42, -2.9],
        [1.6, 0.45, -3.3],
      ],
      look: [
        [0, 1.25, 0],
        [0, 3.0, 0],
      ],
      fov: [40, 46],
      roll: -6,
      shake: [0, 0.35],
    },
    // The shockwave, wide from Rin's flank.
    {
      at: 0.98,
      cut: true,
      ease: "out",
      eye: [
        [-3.3, 0.6, -1.0],
        [-3.7, 0.85, -1.7],
      ],
      look: [[0, 2.3, 0]],
      lookGap: 0.75,
      fov: 62,
      roll: 8,
      shake: [0.25, 0.95],
    },
    // Beat 2: Rin braces and is driven back across the paving, from ankle height.
    {
      at: 1.42,
      cut: true,
      ease: "out",
      follow: "hero",
      eye: [
        [1.55, 0.3, 2.4],
        [1.1, 0.4, 1.9],
      ],
      look: [[0, 0.98, 0]],
      fov: [30, 35],
      roll: [8, 4],
      shake: [0.6, 0.12],
      light: 0.7,
      tint: "#ff5a3c",
    },
    // Beat 3: the sky, fog and floor runes turn; both of them under the eclipse.
    {
      at: 2.65,
      cut: true,
      ease: "out",
      follow: "hero",
      eye: [
        [-2.3, 0.5, -2.3],
        [-1.6, 1.05, -3.3],
      ],
      look: [[0.4, 2.3, 6]],
      fov: [58, 53],
      roll: [-5, 0],
      shake: [0.2, 0],
    },
  ],
  beats: [
    { at: 0, impact: 2, crimson: true },
    { at: 0, boss: "Boss_Enrage" },
    { at: 0, vfx: "gather" },
    { at: 0, sfx: "rise", gain: 0.8 },
    { at: 0.9, vfx: "surge" },
    { at: 1.1, hero: "Phase2_Brace" },
    { at: 1.2, impact: 2, crimson: true },
    { at: 1.2, vfx: "shockwave" },
    { at: 1.2, sfx: "drop" },
    { at: 1.3, cue: "blast" },
    { at: 2.7, vfx: "runes" },
    { at: 2.7, sfx: "boom", rate: 0.7, gain: 0.7 },
  ],
  bars: [
    [0, 0.6],
    [0.12, 1],
    [3.55, 1],
    [4.0, 0],
  ],
  exposure: [
    [0, 1],
    [1.12, 0.82],
    [1.2, 1.35],
    [1.7, 1],
  ],
  // Phase-two atmosphere, 0..1: the game keeps the value the sequence leaves.
  values: {
    eclipse: [
      [1.2, 0],
      [3.3, 1],
    ],
  },
};

// 3. Stagger break / blade clash finisher. Restaged blade to gauntlet, 2.1 m
// apart, with 3 m of clear floor behind the construct. Lock 0-0.5, shove 0.5,
// leap 0.6, the cut lands at 0.97 and throws it back; too short to skip.
export const CLASH: Cutscene = {
  name: "clash",
  clock: "real",
  duration: 2.2,
  blend: 0.4,
  shots: [
    // Side profile on the locked blades.
    {
      at: 0,
      cut: true,
      ease: "out",
      eye: [
        [4.5, 1.05, 1.0],
        [4.1, 1.12, 1.05],
      ],
      look: [[0, 1.15, 1.05]],
      fov: [30, 27],
      roll: -4,
      shake: [0.55, 0.2],
      light: 0.8,
      tint: "#ffc64a",
    },
    // Low and behind as she leaves the ground for the follow-through.
    {
      at: 0.5,
      cut: true,
      ease: "out",
      eye: [
        [-1.5, 0.4, -1.5],
        [-1.05, 0.5, -0.7],
      ],
      look: [
        [0, 1.4, 1.0],
        [0, 2.0, 1.3],
      ],
      lift: 0.35,
      fov: [56, 62],
      roll: [10, 14],
      shake: 0.15,
    },
    // The blow and the knock-back shockwave, wide from the side.
    {
      at: 0.98,
      cut: true,
      ease: "out",
      eye: [
        [4.3, 1.2, 0.6],
        [5.0, 1.7, -0.5],
      ],
      look: [[0, 1.0, 2.7]],
      fov: [50, 45],
      roll: [-6, 0],
      shake: [1, 0.1],
    },
  ],
  beats: [
    { at: 0, impact: 1 },
    { at: 0, hero: "Clash_Finisher" },
    { at: 0, boss: "Boss_Clash" },
    { at: 0, vfx: "lock" },
    { at: 0, sfx: "parry" },
    { at: 0.5, vfx: "shove" },
    { at: 0.5, sfx: "hit", rate: 0.8 },
    { at: 0.97, impact: 2 },
    { at: 1.0, vfx: "execute" },
  ],
  bars: [
    [0, 0.7],
    [0.1, 1],
    [1.85, 1],
    [2.2, 0],
  ],
  exposure: [
    [0, 1.2],
    [0.25, 0.95],
    [0.95, 0.9],
    [1.0, 1.35],
    [1.5, 1],
  ],
};

// 4. Defeat and victory. The anchor is Rin facing the torii gate, so her
// close-up is framed against it. The killing blow plays at 0.15x; the construct
// fractures and dissolves upward; she flicks the blade clean and sheathes it.
export const VICTORY: Cutscene = {
  name: "victory",
  clock: "real",
  duration: 3.6,
  blend: 0.8,
  skippable: true,
  shots: [
    // Wide orbit round the construct as it comes apart.
    {
      at: 0,
      cut: true,
      ease: "linear",
      follow: "boss",
      eye: [
        [2.5, 0.8, -3.4],
        [3.6, 1.3, -1.7],
        [3.9, 1.9, 0.4],
      ],
      look: [
        [0, 1.4, 0],
        [0, 2.3, 0],
      ],
      fov: [46, 40],
      roll: [6, 0],
      shake: [0.45, 0],
    },
    // Slow telephoto orbit round Rin, the gate behind her.
    {
      at: 1.6,
      cut: true,
      ease: "linear",
      follow: "hero",
      eye: [
        [1.7, 1.15, -3.5],
        [0.3, 1.25, -3.9],
        [-1.2, 1.32, -3.6],
      ],
      look: [[0, 1.2, 0]],
      fov: [27, 24],
      roll: -2,
      light: 0.85,
      tint: "#ffb04a",
    },
  ],
  beats: [
    { at: 0, impact: 2 },
    { at: 0, cue: "dilate" },
    { at: 0.05, boss: "Boss_Fall" },
    { at: 0.05, vfx: "fracture" },
    { at: 0.8, sfx: "drop", rate: 0.8 },
    { at: 1.55, cue: "turn" },
    { at: 1.55, hero: "Victory_Sheathe" },
    { at: 2.0, vfx: "scatter" },
    { at: 3.0, ui: "victory", show: true },
  ],
  bars: [
    [0, 0.5],
    [0.15, 1],
    [3.2, 1],
    [3.6, 0],
  ],
  // Extreme slow motion on the killing blow, easing back to real time.
  world: [
    [0, 0.15],
    [0.55, 0.15],
    [0.95, 1],
  ],
  hero: [
    [0, 0.15],
    [0.55, 0.15],
    [0.95, 1],
  ],
  exposure: [
    [0, 1.3],
    [0.5, 1],
  ],
  values: {
    dissolve: [
      [0.3, 0],
      [2.05, 1],
    ],
  },
};
