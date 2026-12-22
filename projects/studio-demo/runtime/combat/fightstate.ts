// The fight's shared state: the `S` object that fight/runtime.ts (projects/studio-demo/studio/arena/fight/) owns and the
// modules split out of it (projects/studio-demo/content/practice/skills.ts, projects/studio-demo/content/practice/combat.ts ...) read and write. Fields are the former `let` variables of
// the old start().

/** Seconds each skill key waits after use (Studio v2 G8: from src/ui.ts). */
export const cooldowns = { Shift: 0.64, Q: 9, E: 4, F: 1, R: 18 };
export type Key = keyof typeof cooldowns;

/** A press the fight acts on: an attack, a jump (Space) or a skill key. */
export type Action = "attack" | "jump" | Key;
/** What an input attempt came to. */
export type Result = "ok" | "busy" | "no";

// Constants of the fight that the runtime and the split-out modules share.
// FLOOR: the lowest the camera goes.
export const FLOOR = 0.38;
// How long an early press is remembered before it is dropped.
export const BUFFER = 0.18;
// Hitstop tiers (seconds of frozen game time).
export const STOP_LIGHT = 0.05,
  STOP_HEAVY = 0.072;

/** An opponent's data file (projects/studio-demo/content/practice/tacet.data.ts): its numbers, read by the fight, the
 *  Studio's host, the HUD and the boss rows instead of constants of their own. */
export interface BossStats {
  id: string;
  name: string;
  /** Its life when it stands; the target dummy and boss mode never let it fall under half. */
  life: number;
  /** Its stagger ("vibration") gauge when full: hits take their shred off it, at 0 it breaks. */
  stagger: number;
  /** Seconds it stays broken, and what a hit deals then, times the hit's power. */
  brokenFor: number;
  brokenTaken: number;
  /** Seconds before it stands again once defeated. */
  respawn: number;
  /** Its strike, on the attack clock (S.attackTime): it is under way from `windup` (boss mode holds the clock under
   *  it), the strike's clip starts at `start`; its warning, its blow and its end are seconds into that clip. The blow
   *  takes `damage` off a fighter within `reach` metres who is not invincible. */
  strike: { windup: number; start: number; warn: number; blow: number; end: number; damage: number; reach: number };
}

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

/** The fight as it starts (Studio v2 G8: the object literal of the old start()): the opponent's life and stagger from
 *  its data, the fighter's health `hp`. */
export function fightState(boss: BossStats, hp: number): FightState {
  return {
    parry: false,
    attackTime: 0,
    life: boss.life,
    flash: 0,
    flashKind: 0,
    aoe: 0,
    pulse: 0,
    echoTime: 0,
    mistAcc: 0,
    broken: 0,
    flinch: 0,
    vib: boss.stagger,
    stop: 0,
    respawn: 0,
    test: false,
    invincible: 0,
    hp,
    buffered: null,
    heading: Math.PI,
    counter: 0,
    cd: { Shift: 0, E: 0, Q: 0, F: 0, R: 0 },
    locked: false,
    slow: 0,
    slowAge: 1,
  };
}
