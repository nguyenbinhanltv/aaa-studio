// Studio v3 N1: the shared stage's colours and light levels, one place (approved by the user 2026-12-20: a seamless
// neutral grey cyclorama, a dark floor disc with a faint grid, the fixed A1 lights, no fog, no sky; two modes, Sáng and
// Tối, that change the backdrop only). The CSS side has the same values as tokens (apps/studio/styles/tokens.css,
// --st-stage-*): tests/studio-stagekit.mjs checks that the two agree.

/** The two approved modes. "light" is Sáng, "dark" is Tối (the names the arena book and old notes use). */
export type StageMode = "light" | "dark";
export const MODE_LABEL: Record<StageMode, string> = { light: "Sáng", dark: "Tối" };

/** The cyclorama: a vertical sweep in screen space (top, the horizon at 55 %, bottom), sRGB. */
export const BACKDROP: Record<StageMode, { top: string; mid: string; bottom: string }> = {
  light: { top: "#a7abb1", mid: "#bcbfc4", bottom: "#aeb1b6" },
  dark: { top: "#18191b", mid: "#121314", bottom: "#0e0e0f" },
};

/** The floor disc and its grid: the same in both modes. */
export const FLOOR = {
  colour: "#232427",
  line: "#7d838d",
  /** Line strengths: every 0.5 m and every 1 m. */
  minor: 0.12,
  major: 0.24,
  /** The subject's shadow on the floor. */
  shade: 0.45,
} as const;

/** The turntable a prop stands on. */
export const TURNTABLE = { colour: "#1b1c1f" } as const;

/** The floor disc of a stand (a VRM, a local model), by the mode of the stage round it. */
export const STAND_FLOOR: Record<StageMode, string> = { light: "#d9dbe0", dark: "#232427" };

/** The fixed rig's lights (packages/core/lights.ts, Studio v2 A1) the stage fades to: the backdrop's front fill. */
export const STAGE_LIGHTS = { fill: 0.9 } as const;
