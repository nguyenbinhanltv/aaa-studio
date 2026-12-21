// Effects that run on a clip's own time (Qingxiao's R with packages/vfx/tsvk/heaven.ts and packages/animation/sword-rig.ts):
// playing the clip and moving it to frame / fps draws that frame. Pure by design; the replay check shows where not.
import type { Clip } from "../../timeline";
import type { EffectSource } from "../source";

export interface ClipHost {
  playClip(name: string): void;
  seek(t: number): void;
}

const FPS = 30;

export function clipSources(item: string, clips: Clip[], host: ClipHost): EffectSource[] {
  return clips.map((c) => {
    const fps = c.fps ?? FPS;
    return {
      id: `clip:${item}:${c.name}`,
      name: c.label ?? c.name.replace(/_/g, " "),
      origin: "game",
      stage: "scene",
      scrub: "pure",
      fps,
      frames: Math.max(1, Math.round(c.dur * fps)),
      loop: false,
      root: null,
      markers: [...(c.hits ?? []).map((t) => ({ frame: Math.round(t * fps), kind: "hit" })), ...(c.cues ?? []).map(([t, kind]) => ({ frame: Math.round(t * fps), kind }))].sort(
        (a, b) => a.frame - b.frame,
      ),
      outcomes: [],
      layers: () => [],
      setLayer() {},
      warm: async () => {},
      seek(frame) {
        host.playClip(c.name);
        host.seek(frame / fps);
      },
      dispose() {},
    };
  });
}
