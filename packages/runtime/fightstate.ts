// The fight's shared state: the `S` object that fight/runtime.ts (apps/studio/arenas/legacy-game-arena/) owns and the
// modules split out of it (projects/studio-demo/content/practice/skills.ts, projects/studio-demo/content/practice/combat.ts ...) read and write. Fields are the former `let` variables of
// the old start().

/** Seconds each skill key waits after use (Studio v2 G8: from src/ui.ts). */
export const cooldowns = { Shift: 0.64, Q: 9, E: 4, F: 1, R: 18 };
export type Key = keyof typeof cooldowns;

/** A press the fight acts on: an attack or a skill key. */
export type Action = "attack" | Key;
/** What an input attempt came to. */
export type Result = "ok" | "busy" | "no";

// Constants of the fight that the runtime and the split-out modules share.
export const GOLD = "#ffc64a";
// FLOOR: the lowest the camera goes.
export const FLOOR = 0.38;
// How long an early press is remembered before it is dropped.
export const BUFFER = 0.18;
// Hitstop tiers (seconds of frozen game time).
export const STOP_LIGHT = 0.05,
  STOP_HEAVY = 0.072;

export type FightState = {
  parry: boolean;
  attackTime: number;
  life: number;
  flash: number;
  flashKind: number;
  aoe: number;
  pulse: number;
  echoTime: number;
  mistAcc: number;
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
  cd: { Shift: number; E: number; Q: number; F: number; R: number; };
  locked: boolean;
  slow: number;
  slowAge: number;
};

/** The fight as it starts (Studio v2 G8: the object literal of the old start()). */
export function fightState(): FightState {
  return {
    parry: false,
    attackTime: 0,
    life: 100000,
    flash: 0,
    flashKind: 0,
    aoe: 0,
    pulse: 0,
    echoTime: 0,
    mistAcc: 0,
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
    cd: { Shift: 0, E: 0, Q: 0, F: 0, R: 0 },
    locked: false,
    slow: 0,
    slowAge: 1,
  };
}
