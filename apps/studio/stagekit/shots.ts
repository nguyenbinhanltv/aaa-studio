// Studio v3 N1: the shared stage's preset shots. The studio camera (apps/studio/camera.ts) frames them; the transport
// row shows them as buttons (apps/studio/mount/topbar.ts). "Xoay" turns the view: the camera circles a character, and a prop
// turns on its turntable (./turntable.ts) under a still camera.
export type Shot = "full" | "portrait" | "back";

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
  { id: "full", label: "Toàn thân", short: "Thân", yaw: 0.35, pitch: 0.06 },
  { id: "portrait", label: "Chân dung", short: "Mặt", yaw: 0.28, pitch: 0.02 },
  { id: "back", label: "Phía sau", short: "Sau", yaw: Math.PI + 0.3, pitch: 0.14 },
];

/** "Xoay": radians a second, for the camera's circle and the turntable alike. */
export const SPIN = { label: "Xoay", title: "Tự quay vòng", rate: 0.45 } as const;

export const shotOf = (id: Shot) => SHOTS.find((s) => s.id === id)!;
