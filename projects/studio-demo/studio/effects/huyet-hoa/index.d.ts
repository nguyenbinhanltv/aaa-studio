import type { Group } from "three";

interface Preset { id: string; start: number; end: number; peak: number; duration: number }
export const presets: readonly Preset[];
export function createHuyetHoa(options?: { lightning?: boolean; reducedMotion?: boolean }): {
  group: Group;
  readonly preset: Preset | null;
  play(id: string): void;
  seek(seconds: number): void;
  dispose(): void;
};
