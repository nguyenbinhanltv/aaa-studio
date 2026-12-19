// The fight's shared state: the `S` object that fight/runtime.ts (src/studio/arenas/legacy-game-arena/) owns and the
// modules split out of it (src/skills.ts, src/combat.ts, fight/rin.ts ...) read and write. Fields are the former `let`
// variables of the old start().
import type { Pose } from "./actors";

/** Seconds each skill key waits after use (Studio v2 G8: from src/ui.ts). */
export const cooldowns = { Shift: 0.64, Q: 9, E: 4, F: 1, R: 18 };
export type Key = keyof typeof cooldowns;

/** A press the fight acts on: an attack or a skill key. */
export type Action = "attack" | Key;
/** What an input attempt came to. */
export type Result = "ok" | "busy" | "no";

// Constants of the fight that the runtime and the split-out modules share.
export const GOLD = "#ffc64a";
// Arena floor disc is r=14; parapets/pylons stand at r~13.7. FLOOR: the lowest the camera goes.
export const ARENA = 12.8,
  FLOOR = 0.38;
// How long an early press is remembered before it is dropped.
export const BUFFER = 0.18;
// Hitstop tiers (seconds of frozen game time).
export const STOP_LIGHT = 0.05,
  STOP_HEAVY = 0.072;

export type FightState = {
  state: Pose;
  parry: boolean;
  attackTime: number;
  charge: number;
  duration: number;
  life: number;
  flash: number;
  flashKind: number;
  aoe: number;
  pulse: number;
  echoTime: number;
  mistAcc: number;
  scripted: boolean;
  broken: number;
  flinch: number;
  vib: number;
  stop: number;
  respawn: number;
  test: boolean;
  invincible: number;
  hp: number;
  buffered: Action | null;
  heading: number;
  counter: number;
  riposte: boolean;
  elapsed: number;
  /** seconds the clip that ended this tick ran past its end (0 on other ticks): a buffered chain press starts that far in */
  spill: number;
  empowered: boolean;
  combo: number;
  chain: number;
  cd: { Shift: number; E: number; Q: number; F: number; R: number; };
  forced: Pose | null;
  locked: boolean;
  slow: number;
  slowAge: number;
  /** Rin04: armour clusters left in the target, Toàn Thực seconds left, ultimates used this fight. */
  marks: number;
  eclipse: number;
  ults: number;
  /** Rin04: the current move has landed (Thực and clusters are counted once). */
  landed: boolean;
  /** Rin04: Hồi Thực in progress: clusters pulled so far of how many. */
  recall: { n: number; done: number; finished: boolean } | null;
  /** Rin04: Nhật Quỹ's columns still to fire, seconds to the next, spacing, power factor. */
  dial: { left: number; t: number; every: number; mul: number } | null;
};

/** The fight as it starts (Studio v2 G8: the object literal of the old start()). */
export function fightState(): FightState {
  return {
    state: "Idle_Graceful",
    parry: false,
    attackTime: 0,
    charge: 0,
    duration: 0,
    life: 100000,
    flash: 0,
    flashKind: 0,
    aoe: 0,
    pulse: 0,
    echoTime: 0,
    mistAcc: 0,
    scripted: false,
    broken: 0,
    flinch: 0,
    vib: 100,
    stop: 0,
    respawn: 0,
    test: false,
    invincible: 0,
    hp: 12000,
    buffered: null,
    heading: Math.PI,
    counter: 0,
    // The open counter came from a parry (not a dodge).
    riposte: false,
    elapsed: 0,
    spill: 0,
    empowered: false,
    combo: 0,
    chain: 0,
    cd: { Shift: 0, E: 0, Q: 0, F: 0, R: 0 },
    forced: null,
    locked: false,
    slow: 0,
    slowAge: 1,
    marks: 0,
    eclipse: 0,
    ults: 0,
    landed: false,
    recall: null,
    dial: null,
  };
}
