// Optional performance for otherwise unkeyed VRM channels. Film, stills and scrubbing share the same time.
import type { VRM } from "@pixiv/three-vrm";
import type { AnimationClip } from "three";
import { MathUtils } from "three";
import type { Look } from "../project/actor-look";

const expression = new WeakMap<VRM, Pick<Look, "gaze" | "blink">>();
const release = new WeakMap<VRM, () => void>();
const authored = new WeakMap<AnimationClip, { blink: boolean; gaze: boolean }>();
export function eyeProfile(vrm: VRM, looks: readonly Look[]) {
  let blink = 0, gaze = 0;
  for (const entry of looks) if (entry.role === "eye") {
    blink = Math.max(blink, entry.blink);
    gaze = Math.max(gaze, entry.gaze);
  }
  if (blink || gaze) expression.set(vrm, { blink, gaze });
  else expression.delete(vrm);
}
export function releaseEyes(vrm: VRM) {
  release.get(vrm)?.();
  release.delete(vrm);
}
export function eyePose(vrm: VRM, clip: AnimationClip, seconds: number) {
  const p = expression.get(vrm);
  if (!p) return;
  const m = vrm.expressionManager, at = vrm.lookAt;
  let manual = authored.get(clip);
  if (!manual) {
    const blinks = ["blink", "blinkLeft", "blinkRight"].map((x) => m?.getExpressionTrackName(x));
    manual = {
      blink: clip.tracks.some((t) => blinks.includes(t.name)),
      gaze: clip.tracks.some((t) => /look(at|up|down|left|right)|(?:left|right)eye/i.test(t.name)),
    };
    authored.set(clip, manual);
  }
  // Period in whole frames and a neutral seam. Eyelids close quickly, pause, recover slowly.
  const n = Math.round(seconds * 60) % 207;
  const mask = MathUtils.smoothstep(seconds, 0, 0.08) * MathUtils.smoothstep(clip.duration - seconds, 0, 0.08);
  let lid = 0, x = 0, y = 0;
  if (p.blink && !manual.blink && m?.getExpression("blink") && !m.getValue("blink")) {
    lid = p.blink / 100 * MathUtils.smoothstep(n, 65, 68) * (1 - MathUtils.smoothstep(n, 69, 75)) * mask;
    m.setValue("blink", lid);
  }
  if (p.gaze && !manual.gaze && at && !at.yaw && !at.pitch) {
    const strength = mask * p.gaze / 100;
    at.yaw = x = Math.sin(seconds * 1.8) * strength * 7;
    at.pitch = y = Math.sin(seconds * 2.5) * strength * 3;
  }
  if (lid || x || y) release.set(vrm, () => {
    if (lid && m?.getValue("blink") === lid) m.setValue("blink", 0);
    if (at && at.yaw === x && at.pitch === y) { at.yaw = 0; at.pitch = 0; }
  });
}
