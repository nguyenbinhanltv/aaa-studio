// Clip clocks for Rin04, with the exports the game expects from a hero motion module
// (the 08G module it replaced had the same ones). Game roles map to the approved clips; roles the
// new kit has no clip for keep the older M05 takes (idle, walk, side dodges).
import * as T from "three";
import clips from "./clips.json";
import golden from "./legacy-motion.json"; // 08G clocks, kept for the travel curves below
import { KIT } from "./kit";

export type Take = keyof typeof clips;
export type Clock = {
  duration: number;
  loop: boolean;
  end: number;
  /** Seconds to blend in from the previous take. */
  blend: number;
  beats?: number[];
  held?: boolean;
  distance?: number[];
  path?: number[][];
};
type Raw = { src: string; frames: number; duration: number; loop: boolean; hits: number[]; forward: number[]; side: number[]; turn: number[] };
const raw = clips as Record<Take, Raw>;
// The M05 takes are in place without a root track: they move on the 08G curves.
const legacy: Partial<Record<Take, keyof typeof golden>> = {
  Walk: "Walk",
  Run: "Run",
  Dash: "Dash",
  DodgeL: "DodgeL",
  DodgeR: "DodgeR",
  DodgeBack: "DodgeBack",
  StepL: "StepL",
  StepR: "StepR",
};
const attack = new Set(Object.keys(KIT));
export const takes = Object.fromEntries(
  (Object.keys(raw) as Take[]).map((k) => {
    const r = raw[k];
    const c: Clock = { duration: r.duration, loop: r.loop, end: r.frames, blend: attack.has(k) ? 0.05 : 0.105 };
    if (k === "Held_Ready" || k === "EI") c.blend = 0.25;
    const g = legacy[k] ? (golden as Record<string, { distance?: number[]; path?: number[][] }>)[legacy[k]!] : undefined;
    if (g?.distance) c.distance = g.distance;
    else if (g?.path) c.path = g.path;
    else if (Math.abs(r.forward[r.forward.length - 1]) > 0.02 || r.side.some((s) => Math.abs(s) > 0.02)) {
      c.distance = r.forward;
      if (r.side.some((s) => Math.abs(s) > 0.02)) c.path = r.side.map((s, i) => [s, r.forward[i]]);
    }
    const m = KIT[k];
    if (m) c.beats = [m.wind, m.wind, (m.at ?? r.hits)[0] ?? m.wind, m.next ?? r.frames - 1];
    return [k, c];
  }),
) as Record<Take, Clock>;

// The arena and boss director address actions by role.
const bindings = {
  Idle_Graceful: "Held_Ready",
  Run_Loop: "RL",
  Sprint_Loop: "RL",
  Dodge_Forward: "S",
  Dodge_Left: "DodgeL",
  Dodge_Right: "DodgeR",
  Dodge_Back: "DodgeBack",
  Combo_1: "A1",
  Combo_2: "A2",
  Combo_3: "A3",
  Combo_4: "A4",
  Combo_5: "A5",
  Eclipse_1: "B1",
  Eclipse_2: "B2",
  Eclipse_3: "B3",
  Eclipse_4: "B4",
  Eclipse_Skill: "N",
  Eclipse_Open: "K",
  Eclipse_Idle: "EI",
  Recall: "F",
  Dodge_Counter: "C",
  Skill_Resonance: "E",
  Skill_Forte: "F",
  Ultimate_Liberation: "R",
  Ultimate_Short: "Held_Burst",
  Parry_Deflect: "P",
  Jump_Attack: "J",
  Swap_In: "IN",
  Swap_Out: "OUT",
  Hit_React: "HL",
  Hit_Heavy: "HH",
  Intro_Draw: "DR",
  Phase2_Brace: "Held_Ready",
  Clash_Finisher: "Held_Burst",
  Victory_Sheathe: "SH",
  Jump: "JU",
} as const satisfies Record<string, Take>;
export type Pose = Take | keyof typeof bindings;
export const combo: Pose[] = ["Combo_1", "Combo_2", "Combo_3", "Combo_4", "Combo_5"];
export const eclipseCombo: Pose[] = ["Eclipse_1", "Eclipse_2", "Eclipse_3", "Eclipse_4"];
/** Toàn Thực: the idle becomes the eclipse idle. */
export const mode = { eclipse: false };
export const takeFor = (name: Pose): Take =>
  Object.hasOwn(takes, name)
    ? (name as Take)
    : name === "Idle_Graceful" && mode.eclipse
      ? "EI"
      : bindings[name as keyof typeof bindings];
/** Blend into `next` from `prev`: 3 frames inside the chains, 12 frames from running into a move. */
export function blendFor(prev: Take, next: Take) {
  const run = prev === "RL" || prev === "RS" || prev === "Walk" || prev === "Run";
  return run && attack.has(next) ? 0.2 : takes[next].blend;
}
export type ClipEvent = { name: string; t: number; i?: number };
export type ClipInfo = {
  duration: number;
  loop: boolean;
  events: ClipEvent[];
  cancel?: number;
  root?: { forward: number[]; side: number[] };
  /** Yaw of the clip's root per frame (radians, about +Y): the game turns the hero by it. */
  turn?: number[];
};
/** Approved pull-in caps (milestone 2): A1–A3 0.5 m, A4/A5 1.5 m, packed into the flight frames. */
export const pull: Partial<Record<Take, number>> = { A1: 0.5, A2: 0.5, A3: 0.5, A4: 1.5, A5: 1.5 };

function clock(name: Pose): ClipInfo {
  const k = takeFor(name),
    r = raw[k],
    m = takes[k],
    move = KIT[k];
  const duration = name === "Jump" ? 0.72 : m.duration;
  const clip: ClipInfo = { duration, loop: m.loop, events: [] };
  if (r.turn?.some((v) => Math.abs(v) > 1e-3)) clip.turn = r.turn;
  if (m.distance) clip.root = { forward: m.distance, side: m.path ? m.path.map((v) => v[0]) : m.distance.map(() => 0) };
  // The side and back dodges have a path only ([side, forward] a frame), from the 08G curves.
  else if (m.path) clip.root = { forward: m.path.map((v) => v[1]), side: m.path.map((v) => v[0]) };
  if (move) {
    const n = r.frames - 1;
    clip.cancel = (move.next ?? n) / n;
    for (const f of [move.cue ?? move.wind].flat()) clip.events.push({ name: "swing", t: f / n });
    if (move.hits.length) (move.at ?? r.hits).forEach((f, i) => clip.events.push({ name: "hit", t: f / n, i }));
    clip.events.push({ name: "swingEnd", t: clip.cancel });
    clip.events.sort((a, b) => a.t - b.t);
    const cap = pull[k];
    if (cap !== undefined) {
      // The step-in follows the clip's own approach (its running maximum), scaled to
      // the cap; a move filmed in place packs it between the swing and the first hit.
      const f = r.forward,
        first = (move.at ?? r.hits)[0] ?? n;
      let top = 0;
      const env = f.map((v) => (top = Math.max(top, v)));
      const flight =
        top > 0.05
          ? env.map((v) => v / top)
          : f.map((_, i) => T.MathUtils.smoothstep(i, move.wind, first));
      clip.root = { forward: flight.map((v) => v * cap), side: f.map(() => 0) };
    }
  }
  return clip;
}
export const clipInfo = Object.fromEntries(
  [...Object.keys(takes), ...Object.keys(bindings)].map((n) => [n, clock(n as Pose)]),
) as Record<Pose, ClipInfo>;
export const contactPhase = (name: Pose) => {
  const hits = clipInfo[name].events.filter((e) => e.name === "hit");
  return hits.length ? hits[hits.length - 1].t : 1;
};

export function goldenGait() {
  const out = {
    state: "Idle_Graceful" as Pose,
    heading: 0,
    step: new T.Vector3(),
    speed: 0,
    p: 0,
    snap: false,
    events: [] as ClipEvent[],
  };
  let phase = 0;
  return {
    reset(yaw: number) {
      out.heading = yaw;
      phase = 0;
    },
    update(dt: number, move: T.Vector3, sprint: boolean, walking: boolean) {
      const moving = move.lengthSq() > 1e-6;
      const state = moving ? (walking ? "Walk" : "Run_Loop") : "Idle_Graceful";
      if (state !== out.state) phase = 0;
      out.state = state;
      const m = takes[takeFor(state)],
        rate = sprint && moving ? 1.85 : 1;
      if (moving) out.heading = Math.atan2(move.x, move.z);
      out.speed = m.distance ? (m.distance[m.distance.length - 1] * rate) / m.duration : 0;
      phase = (phase + (dt * rate) / m.duration) % 1;
      out.p = phase;
      out.step
        .copy(move)
        .normalize()
        .multiplyScalar(dt * out.speed);
      return out;
    },
  };
}
