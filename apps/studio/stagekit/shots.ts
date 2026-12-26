// Studio v3 N1: the shared stage's preset shots, and since HU4 the exact views. The studio camera (apps/studio/camera.ts)
// frames them; the bar on the picture lists them (apps/studio/mount/topbar.ts). "Xoay" turns the view: the camera circles a
// character, and a prop turns on its turntable (./turntable.ts) under a still camera.
import { t } from "../lang";
/** Exactly from one side. Left and right are the figure's own. */
export type Exact = "front" | "right" | "left" | "behind" | "above";
export type Shot = "full" | "portrait" | "back" | Exact;

export interface ShotSpec {
  id: Shot;
  label: string;
  /** For a narrow transport row. */
  short: string;
  /** Orbit around the subject, relative to the way it faces (radians). */
  yaw: number;
  pitch: number;
}

export const SHOTS: readonly ShotSpec[] = [
  { id: "full", label: t("Whole body"), short: t("Body"), yaw: 0.35, pitch: 0.06 },
  { id: "portrait", label: t("Portrait"), short: t("Face", "camera"), yaw: 0.28, pitch: 0.02 },
  { id: "back", label: t("Behind"), short: t("Back", "view"), yaw: Math.PI + 0.3, pitch: 0.14 },
];

/** The steepest look down (radians): straight from above the picture would have no lower edge. */
export const STEEP = (89.9 * Math.PI) / 180;

export interface ExactSpec extends Pick<ShotSpec, "label" | "yaw" | "pitch"> {
  id: Exact;
  /** Its name as a command. */
  title: string;
  /** Its key, which lies as on a number pad. */
  key: string;
}

/** HU4: the exact views, as angles only, round the figure's own front (Subject.front in apps/studio/camera.ts): +90° is its own
 *  left. From above its front is at the lower edge of the picture. */
export const EXACT: readonly ExactSpec[] = [
  { id: "front", label: t("Front", "exact view"), title: t("Exactly from the front"), key: "5", yaw: 0, pitch: 0 },
  { id: "right", label: t("Right side", "exact view"), title: t("Exactly from its right side"), key: "4", yaw: -Math.PI / 2, pitch: 0 },
  { id: "left", label: t("Left side", "exact view"), title: t("Exactly from its left side"), key: "6", yaw: Math.PI / 2, pitch: 0 },
  { id: "behind", label: t("Back", "exact view"), title: t("Exactly from behind"), key: "7", yaw: Math.PI, pitch: 0 },
  { id: "above", label: t("Above", "exact view"), title: t("Exactly from above"), key: "8", yaw: 0, pitch: STEEP },
];

/** "Xoay": radians a second, for the camera's circle and the turntable alike. */
export const SPIN = { label: t("Turn"), title: t("Turn round by itself"), rate: 0.45 } as const;

export const exactOf = (id: unknown) => EXACT.find((s) => s.id === id);
export const isShot = (id: unknown): id is Shot => !!exactOf(id) || SHOTS.some((s) => s.id === id);
/** The angles of a shot or an exact view; there is none by another name. */
export function shotOf(id: Shot): Pick<ShotSpec, "label" | "yaw" | "pitch"> {
  const found = exactOf(id) ?? SHOTS.find((s) => s.id === id);
  if (!found) throw new Error("no such camera angle: " + String(id));
  return found;
}
