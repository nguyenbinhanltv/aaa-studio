import type * as T from "three";

export interface SwingOptions {
  /** One of brushes.mjs's inks. */
  brush?: string;
  confirmed?: boolean;
  cancelled?: boolean;
  /** The two trailing arcs. */
  echo?: boolean;
  /** The impact plates and sparks. */
  burst?: boolean;
  /** Hold the arcs for up to 48 ms after a confirmed contact. */
  freeze?: boolean;
}
export interface Swing {
  group: T.Group;
  /** Pose the swing `ms` in (contact at 300, a cancel holds at 210). `frame` is the impact drawing shown, or -1;
   *  `kick` is the camera's sideways shake. */
  seek(ms: number, o?: SwingOptions): { hit: boolean; frame: number; kick: number };
  dispose(): void;
}
export function swing(set: { maps: Record<string, T.Texture> }): Swing;
