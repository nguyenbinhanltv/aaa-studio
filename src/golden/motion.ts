import * as T from "three";
import clocks from "./motion.json";

export type Take = keyof typeof clocks;
export type Clock = {
  duration: number;
  loop: boolean;
  end: number;
  beats?: number[];
  held?: boolean;
  style?: number;
  distance?: number[];
  path?: number[][];
};
export const takes: Record<Take, Clock> = clocks;

// The arena and boss director address actions by role. Only 08G tracks are sampled.
const bindings = {
  Idle_Graceful: "Held_Ready",
  Run_Loop: "Run",
  Sprint_Loop: "Run",
  Dodge_Forward: "Dash",
  Dodge_Left: "DodgeL",
  Dodge_Right: "DodgeR",
  Dodge_Back: "DodgeBack",
  Combo_1: "Held_Atk_01",
  Combo_2: "Held_Atk_02",
  Combo_3: "Held_Atk_03",
  Dodge_Counter: "Held_Atk_02",
  Skill_Resonance: "Held_Skill_R",
  Skill_Forte: "Held_Atk_03",
  Ultimate_Liberation: "Held_Burst",
  Parry_Deflect: "Held_Atk_01",
  Hit_React: "T07",
  Intro_Draw: "Held_Ready",
  Phase2_Brace: "Held_Ready",
  Clash_Finisher: "Held_Burst",
  Victory_Sheathe: "T01",
  Jump: "Held_Ready",
} as const satisfies Record<string, Take>;
export type Pose = Take | keyof typeof bindings;
export const combo: Pose[] = ["Combo_1", "Combo_2", "Combo_3"];
export const takeFor = (name: Pose): Take =>
  Object.hasOwn(takes, name) ? (name as Take) : bindings[name as keyof typeof bindings];
export type ClipEvent = { name: string; t: number };
export type ClipInfo = {
  duration: number;
  loop: boolean;
  events: ClipEvent[];
  cancel?: number;
  root?: { forward: number[]; side: number[] };
};

function clock(name: Pose): ClipInfo {
  const m = takes[takeFor(name)];
  const duration =
    name === "Hit_React" ? 0.36 : name === "Jump" ? 0.72 : name === "Parry_Deflect" ? 0.62 : m.duration;
  const clip: ClipInfo = { duration, loop: m.loop, events: [] };
  if (m.distance) clip.root = { forward: m.distance, side: m.distance.map(() => 0) };
  if (m.path) clip.root = { forward: m.path.map((v) => v[1]), side: m.path.map((v) => v[0]) };
  if (m.beats) {
    const [wind, , impact, end] = m.beats.map((f) => f / (m.duration * 60));
    clip.cancel = end;
    clip.events = [
      { name: "swing", t: wind },
      { name: "hit", t: impact },
      { name: "swingEnd", t: end },
    ];
    // Studio takes are in place. Game actions advance on the 08G dash curve,
    // resampled to finish at the action's own contact frame.
    const length =
      name === "Skill_Resonance" ? 6 : name === "Dodge_Counter" ? 1.72 : combo.includes(name) ? 0.55 : 0;
    if (length) {
      const path = clocks.Dash.distance;
      const forward = Array.from({ length: m.end }, (_, i) => {
        const u = T.MathUtils.clamp((i / (m.end - 1) - wind) / (impact - wind), 0, 1);
        return (path[Math.round(u * (path.length - 1))] / path[path.length - 1]) * length;
      });
      clip.root = { forward, side: forward.map(() => 0) };
    }
  }
  return clip;
}
export const clipInfo = Object.fromEntries(
  Object.keys({ ...takes, ...bindings }).map((n) => [n, clock(n as Pose)]),
) as Record<Pose, ClipInfo>;
export const contactPhase = (name: Pose) => clipInfo[name].events.find((e) => e.name === "hit")?.t ?? 1;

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
