// Frames shared by the effects and the sound of HIYUKI's katana skill (clip ue_katana_iai, 30 fps, 0-based).

// The leading edge changes plane at each of these accents, in clip frames.
// Each entry drives a single sweep through the shared dome and its audible accent.
export const DOME_SWEEPS = [
  { f: 166.5, yaw: 0.32, tilt: 1.34 },
  { f: 171, yaw: -0.55, tilt: 0.64 },
  { f: 175, yaw: 0.23, tilt: 0.42 },
  { f: 179, yaw: 1.1, tilt: 1.36 },
  { f: 183, yaw: 0.26, tilt: 1.07 },
  { f: 187, yaw: -1.02, tilt: 0.5 },
  { f: 191, yaw: 0.06, tilt: 1.28 },
  { f: 195, yaw: 1.4, tilt: 1.42 },
] as const;

// Clustered slices after the white-out. Leave the first crossing legible at f205.
export const CUT_BORN = [201.6, 202.8, 204.5, 206.2, 207.7, 208.5, 210, 211.2, 212, 213.5, 215.4, 217.2, 219, 220.4];
