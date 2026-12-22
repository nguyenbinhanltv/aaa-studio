// The fight's shared state: the `S` object that fight/runtime.ts (projects/studio-demo/studio/arena/fight/) owns and the
// modules split out of it (projects/studio-demo/content/practice/skills.ts, projects/studio-demo/content/practice/combat.ts ...) read and write. Fields are the former `let` variables of
// the old start().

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
  /** Its upright hurt volume, in metres around where it stands: a weapon lands inside it. */
  body: { radius: number; low: number; high: number };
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
  /** The action pressed too early, kept until it may start (BUFFER). */
  buffered: string | null;
  heading: number;
  counter: number;
  /** Seconds left of each action's cooldown, by the action's name; one never used has no entry. */
  cd: Record<string, number>;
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
    cd: {},
    locked: false,
    slow: 0,
    slowAge: 1,
  };
}
