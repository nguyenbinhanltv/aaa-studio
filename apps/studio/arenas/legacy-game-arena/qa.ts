// Studio v2 G7: the fight's two test hooks, out of src/main.ts unchanged, with their keys frozen in two interfaces.
//   window.__qa      on ?qa, the bare fight: the audit steps the game itself, at any frame rate, and reads the rig
//                    after every frame (the xiao-* tests, the VFX skill's capture.mjs).
//   window.__qingQA  on ?teamQA: the team's handles (tests/team.mjs, tests/practice.mjs, tools/studio/warm-audit.mjs).
// Scripts outside git read these names: a key added, dropped or renamed fails tsc here. Nothing here changes play.
import type * as T from "three";
import type { actors } from "../../../../projects/studio-demo/content/practice/actors";
import type { Action, FightState } from "../../../../packages/runtime/fightstate";
import type { foxBoss } from "../../../../projects/studio-demo/content/practice/foxboss";
import type { Expression } from "../../../../packages/renderer/portrait";
import type { renderer } from "../../../../packages/renderer/render";
import { ALL_COMBAT_AUDIO_SLOTS, combatAudio } from "../../../../packages/audio/sound";
import type { stringblade } from "../../../../projects/studio-demo/content/vfx/stringblade";
import type { team } from "../../../../projects/studio-demo/content/practice/team";
import { Mv } from "./fight/flags";

type Stage = ReturnType<typeof renderer>;
type Cast = Awaited<ReturnType<typeof actors>>;
type Fox = Awaited<ReturnType<typeof foxBoss>> | null;
type Party = ReturnType<typeof team>;

/** `window.__qa`: 14 keys. */
export interface QaHandle {
  scene: Stage["scene"];
  hero: Cast["hero"];
  camera: Stage["camera"];
  render: Stage["render"];
  device: Stage["device"];
  expression: Expression;
  jadeRig: Awaited<ReturnType<typeof stringblade>>;
  fox: Fox;
  party: Party;
  /** Advance everything by `raw` seconds and render. */
  tick(raw: number): void;
  /** The old inspector's clip demos ("idle", "combo1", ...). */
  preview(kind: string): void;
  fight: FightState;
  press(a: Action): void;
  /** What the last tick left: Qingxiao's clip, its phase and length (0 for a loop), the fighter's own time step. */
  frame(): { clip: string; p: number; dur: number; dt: number; stop: number; speed: number; tip: T.Vector3 };
}

/** `window.__qingQA`: 9 keys. */
export interface TeamQaHandle {
  device: Stage["device"];
  party: Party;
  audio: typeof combatAudio;
  audioSlots: typeof ALL_COMBAT_AUDIO_SLOTS;
  fox: Fox;
  setRate(r: number): void;
  getRate(): number;
  // Studio v2 G5: the kit's fills and the opponent without the old panel's buttons.
  fill(what: "forte" | "fly" | "energy"): void;
  opponent(kind: "dummy" | "tacet" | "fox" | null): void;
}

/** Rig QA: `fight` is the shared state `S`, `tip` the active weapon's point as of the last tick. */
export function exposeQa(g: Omit<QaHandle, "frame">, tip: T.Vector3) {
  const S = g.fight;
  const handle: QaHandle = {
    scene: g.scene,
    hero: g.hero,
    camera: g.camera,
    render: g.render,
    device: g.device,
    expression: g.expression,
    jadeRig: g.jadeRig,
    fox: g.fox,
    party: g.party,
    tick: g.tick,
    preview: g.preview,
    fight: S,
    press: g.press,
    frame: () => ({
      clip: String(g.party.action?.clip ?? g.party.s.clip),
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

export function exposeTeamQa(g: Omit<TeamQaHandle, "audio" | "audioSlots" | "setRate" | "getRate">) {
  const handle: TeamQaHandle = {
    device: g.device,
    party: g.party,
    audio: combatAudio,
    audioSlots: ALL_COMBAT_AUDIO_SLOTS,
    // Studio v2 G9c: read when asked, so Suhsin loaded in the page shows here too.
    get fox() {
      return g.fox;
    },
    setRate: (r: number) => {
      Mv.slowmo = r;
    },
    getRate: () => Mv.slowmo,
    fill: g.fill,
    opponent: g.opponent,
  };
  (window as unknown as { __qingQA: TeamQaHandle }).__qingQA = handle;
}
