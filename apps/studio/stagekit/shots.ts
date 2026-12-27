// Studio v3 N1: the shared stage's preset shots. The studio camera (apps/studio/camera.ts) frames them; the transport
// row shows them as buttons (apps/studio/mount/topbar.ts). "Xoay" turns the view: the camera circles a character, and a prop
// turns on its turntable (./turntable.ts) under a still camera.
// The exact sides beside them are angles only: they count from the figure's own front, and what the picture shows stays.
import { t } from "../lang";
export type Side = "front" | "right" | "left" | "behind" | "above";
export type Shot = "full" | "portrait" | "back" | Side;

export interface ShotSpec {
  id: Shot;
  label: string;
  /** For a narrow transport row. */
  short: string;
  /** Orbit around the subject, relative to the way it faces (radians). */
  yaw: number;
  pitch: number;
}

export interface SideSpec {
  id: Side;
  label: string;
  /** What the command says it does. */
  title: string;
  /** Where the number pad has it. */
  key: string;
  /** Round from the figure's own front, and up (radians). */
  yaw: number;
  pitch: number;
}

export const SHOTS: readonly ShotSpec[] = [
  { id: "full", label: t("Whole body"), short: t("Body"), yaw: 0.35, pitch: 0.06 },
  { id: "portrait", label: t("Portrait"), short: t("Face", "camera"), yaw: 0.28, pitch: 0.02 },
  { id: "back", label: t("Behind"), short: t("Back", "view"), yaw: Math.PI + 0.3, pitch: 0.14 },
];

/** The steepest look down: a hair short of straight, where a picture would have no upper edge. */
export const TOP = (89.9 * Math.PI) / 180;
/** Right and left are the figure's own. From above its front is at the lower edge of the picture. */
export const SIDES: readonly SideSpec[] = [
  { id: "front", label: t("Front", "view"), title: t("Look exactly from the front"), key: "5", yaw: 0, pitch: 0 },
  { id: "right", label: t("Right side", "view"), title: t("Look exactly from its right side"), key: "4", yaw: -Math.PI / 2, pitch: 0 },
  { id: "left", label: t("Left side", "view"), title: t("Look exactly from its left side"), key: "6", yaw: Math.PI / 2, pitch: 0 },
  { id: "behind", label: t("Behind", "view"), title: t("Look exactly from behind"), key: "7", yaw: Math.PI, pitch: 0 },
  { id: "above", label: t("Above", "view"), title: t("Look exactly from above"), key: "8", yaw: 0, pitch: TOP },
];

/** "Xoay": radians a second, for the camera's circle and the turntable alike. */
export const SPIN = { label: t("Turn"), title: t("Turn round by itself"), rate: 0.45 } as const;

export const isSide = (id: Shot): id is Side => SIDES.some((s) => s.id === id);
export const shotOf = (id: Shot): { yaw: number; pitch: number } => [...SHOTS, ...SIDES].find((s) => s.id === id)!;
