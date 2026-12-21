// The close-up light rig (from src/cutscene.ts, which went with the boss cutscenes on 2026-12-20, R0): the fight's frame
// turns it on for Qingxiao's ultimate and keeps both lights in the scene at 0 otherwise.
import * as T from "three";
import { Spring } from "../animation/motion";

const V = T.Vector3;

/**
 * Two-point lighting rig for close-ups: a warm key on the camera side of the
 * subject's face and a tinted rim behind it. Both lights exist for the whole
 * session, so switching the rig on never changes a shader's light count.
 */
export function heroLights(scene: T.Scene) {
  const key = new T.PointLight(0xfff0e2, 0, 7, 2),
    rim = new T.PointLight(0xffffff, 0, 7, 2);
  scene.add(key, rim);
  const amount = new Spring(0),
    toCam = new V(),
    side = new V(),
    up = new V(0, 1, 0),
    white = new T.Color(0xffffff);
  return (
    target: number,
    dt: number,
    camera: T.Camera,
    head: T.Vector3,
    tint: T.ColorRepresentation,
  ) => {
    const w = Math.max(0, amount.to(target, 40, dt));
    key.intensity = w * 9;
    rim.intensity = w * 22;
    if (w < 0.003) return;
    toCam.subVectors(camera.position, head).normalize();
    side.crossVectors(up, toCam).normalize();
    key.position
      .copy(head)
      .addScaledVector(toCam, 1.5)
      .addScaledVector(side, 0.9).y += 0.55;
    rim.position
      .copy(head)
      .addScaledVector(toCam, -1.3)
      .addScaledVector(side, -0.95).y += 0.8;
    rim.color.set(tint).lerp(white, 0.5);
  };
}
