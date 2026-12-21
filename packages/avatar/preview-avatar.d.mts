// Types for preview-avatar.mjs (the engine's VRM player, from the Charakuru kit), for the Studio's TypeScript: Xưởng
// nhân vật's steps 5-7 (apps/studio/avatar/steps/vrm-view.ts, round A6) play the character's VRM with it. Only the
// members the Studio uses.
import type { AnimationAction, AnimationMixer, Object3D } from "three";
import type { VRM } from "@pixiv/three-vrm";

export declare class PreviewAvatar {
  constructor(o: { scene: Object3D; onChange?: () => void; beforeUnload?: () => void });
  model: Object3D | null;
  vrm: VRM | null;
  mixer: AnimationMixer | null;
  action: AnimationAction | null;
  /** The motion advances in tick(); writable to pause and resume without a restart. */
  playing: boolean;
  readonly springCount: number;
  loadVRM(file: File): Promise<boolean>;
  loadVRMA(file: File): Promise<boolean>;
  unload(): void;
  clearMotion(): void;
  play(): void;
  stop(): void;
  setPhysics(enabled: boolean): void;
  setActive(active: boolean): void;
  tick(delta: number): void;
  dispose(): void;
}
