// Studio v2 G7: the fight's test hook, out of src/main.ts unchanged, with its keys frozen in an interface.
//   window.__qa      on ?qa, the bare fight: the audit steps the game itself, at any frame rate, and reads the fighter
//                    after every frame (the VFX skill's capture.mjs, pipelines/audio/check-runtime.mjs).
// Since 2026-12-21 the fighter is the stand-in (projects/studio-demo/content/practice/stand-in.ts). The team hook
// (?teamQA, window.__qingQA) and Qingxiao's own keys (expression, jadeRig) went with her.
// Scripts outside git read these names: a key added, dropped or renamed fails tsc here. Nothing here changes play.
import type * as T from "three";
import type { actors } from "../../../../projects/studio-demo/content/practice/actors";
import type { Action, FightState } from "../../../../packages/runtime/fightstate";
import type { renderer } from "../../../../packages/renderer/render";
import { combatAudio } from "../../../../packages/audio/sound";
import type { StandIn } from "../../../../projects/studio-demo/content/practice/stand-in";
import { Mv } from "./fight/flags";

type Stage = ReturnType<typeof renderer>;
type Cast = Awaited<ReturnType<typeof actors>>;

/** `window.__qa`: 12 keys. */
export interface QaHandle {
  scene: Stage["scene"];
  hero: Cast["hero"];
  camera: Stage["camera"];
  render: Stage["render"];
  device: Stage["device"];
  party: StandIn;
  /** The audio engine, for the runtime audio check (it was __qingQA.audio). */
  audio: typeof combatAudio;
  /** Advance everything by `raw` seconds and render. */
  tick(raw: number): void;
  /** The old inspector's clip demos ("idle", ...; the stand-in has none) and "echo". */
  preview(kind: string): void;
  fight: FightState;
  press(a: Action): void;
  /** What the last tick left: the fighter's clip, its phase and length (0 for a loop), the fighter's own time step. */
  frame(): { clip: string; p: number; dur: number; dt: number; stop: number; speed: number; tip: T.Vector3 };
}

/** Rig QA: `fight` is the shared state `S`, `tip` the active weapon's point as of the last tick. */
export function exposeQa(g: Omit<QaHandle, "frame" | "audio">, tip: T.Vector3) {
  const S = g.fight;
  const handle: QaHandle = {
    scene: g.scene,
    hero: g.hero,
    camera: g.camera,
    render: g.render,
    device: g.device,
    party: g.party,
    audio: combatAudio,
    tick: g.tick,
    preview: g.preview,
    fight: S,
    press: g.press,
    frame: () => ({
      clip: g.party.action?.clip ?? g.party.s.clip,
      p: g.party.action ? Math.min(1, g.party.action.t / g.party.action.duration) : 0,
      dur: g.party.action?.duration ?? 0,
      dt: Mv.heroDt,
      stop: S.stop,
      speed: Mv.speed,
      tip,
    }),
  };
  (window as unknown as { __qa: QaHandle }).__qa = handle;
}
