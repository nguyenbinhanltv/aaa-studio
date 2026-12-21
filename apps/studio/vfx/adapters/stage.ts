// A library room's stage (apps/studio/vfx/rooms/), timed in seconds, as an effect source: the player's frames become
// seconds at the source's rate. Pure: the room draws any moment from the time alone. Fractional frames are allowed, so
// a test can ask for the library's own comparison moments (0.817 s is frame 49.02 at 60 fps).
import { layerSet, type EffectSource, type Outcome, type SeekState } from "../source";

export interface Stage {
  id: string;
  name: string;
  fps: number;
  /** Read whenever the player asks: a room may change it. */
  seconds: number;
  loop: boolean;
  outcomes: Outcome[];
  /** Beats of the exercise, in seconds; read again whenever the player asks. */
  markers: { at: number; kind: string }[];
  /** Seconds in at which a cancel happens unless the player is given another frame. */
  cancelAt?: number;
  /** `on: false` starts a layer switched off; `hint` says what to look at when it is switched; `resim` marks a layer
   *  simulated on (going back resets it and steps it forward again). */
  layers(): { id: string; name: string; hint?: string; on?: boolean; resim?: boolean }[];
  /** Draw `t` seconds in, with these layers off. */
  draw(t: number, state: SeekState, off: (id: string) => boolean): void;
  /** Draw every layer of every outcome once, so playing links no program. */
  warm(): Promise<void>;
  dispose(): void;
}

export function stageSource(stage: Stage): EffectSource {
  const layers = layerSet(stage.layers().map((l) => ({ ...l, nodes: () => [] })));
  return {
    id: stage.id,
    name: stage.name,
    origin: "library",
    stage: "room",
    scrub: "pure",
    fps: stage.fps,
    // Read each time too: a room may change its length (Bàn phối's speed of the cast).
    get frames() {
      return Math.round(stage.seconds * stage.fps);
    },
    loop: stage.loop,
    root: null,
    // Read each time: a room may move its beats (Tam Ấn's contact is a setting of its preset).
    get markers() {
      return stage.markers.map((m) => ({ frame: m.at * stage.fps, kind: m.kind }));
    },
    outcomes: stage.outcomes,
    cancelAt: stage.cancelAt === undefined ? undefined : stage.cancelAt * stage.fps,
    // Names can change with the room's scene (the eclipse's energy layer is the seal in the duel).
    layers: () => stage.layers().map((l) => ({ id: l.id, name: l.name, hint: l.hint, resim: l.resim, on: layers.has(l.id) })),
    setLayer: layers.set,
    warm: () => stage.warm(),
    seek: (frame, state) => stage.draw(frame / stage.fps, state, (id) => !layers.has(id)),
    dispose: () => stage.dispose(),
  };
}
