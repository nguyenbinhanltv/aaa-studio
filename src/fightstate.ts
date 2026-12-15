// The fight's shared state: the `S` object that src/main.ts start() owns and the modules split out of
// it (src/rinclassic.ts, src/combat.ts) read and write. Fields are the former `let` variables of start().
import type { Pose } from "./actors";
import type { Voice } from "./sound";
import type { Key } from "./ui";
import type { autopilot } from "./showcase";

/** A press the fight acts on: an attack or a skill key. */
export type Action = "attack" | Key;

// Constants of the fight that main.ts and the split-out modules share.
export const GOLD = "#ffc64a";
// Hitstop tiers (seconds of frozen game time).
export const STOP_LIGHT = 0.05,
  STOP_HEAVY = 0.072;

export type FightState = {
  state: Pose;
  parry: boolean;
  attackTime: number;
  charge: number;
  shatterIn: number;
  duration: number;
  life: number;
  flash: number;
  flashKind: number;
  aoe: number;
  pulse: number;
  phasing: boolean;
  riser: Voice | null;
  pullAcc: number;
  echoTime: number;
  mistAcc: number;
  scripted: boolean;
  broken: number;
  pilot: ReturnType<typeof autopilot> | null;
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
};
