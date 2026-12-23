import { say } from "../../../../../packages/project-api/words";
import { named } from "../hiyuki-words";
import * as T from "three";
import { kit, score, sequences, type Part } from "../../effects/hiyuki-combat/kit.mjs";
import { contact, type Edge, type Impact } from "../../effects/hiyuki-combat/contact.mjs";
import type { Clip } from "../../../../../packages/project-api/scene";

export type Step = Part & { target?: T.Vector3; event?: Impact | null };
export type Take = Clip & { ids: string };
/** The open-ended drill: the player chains moves from the guard. */
export const MANUAL = "HYK_LINK";

export function catalog(tools: Clip["tools"]) {
  const takes = new Map<string, Take>();
  function add(name: string, label: string, group: string, ids: string) {
    const take = { name, label, group, ids, fps: 60, dur: 0, tools };
    mark(take, score(ids));
    takes.set(name, take);
  }
  const group = say("Tuyết Mai · Combat · Combos", "Tuyết Mai · Combat · Phối hợp");
  const [label, ids] = sequences[sequences.length - 1];
  add("HYK_DEMO", named(label), group, ids);
  add(MANUAL, say("Chain moves yourself", "Tự nối đòn"), group, "G");
  takes.get(MANUAL)!.open = true;
  sequences.slice(0, -1).forEach(([text, moves], i) => add("HYK_CHAIN_" + (i+1), named(text), group, moves));
  for (const m of Object.values(kit)) {
    add("HYK_" + m.id, m.id + " · " + named(m.label), say("Tuyết Mai · Combat · Moves", "Tuyết Mai · Combat · Động tác"), m.id);
  }
  return takes;
}

export function mark(take: Take, parts: Step[]) {
  const last = parts[parts.length - 1];
  take.dur = (last.start + last.end) / 60;
  // On narrow timelines keep the numbered labels apart. All hit and swing markers remain.
  take.phases = [];
  let prev = -Infinity;
  for (const m of parts) {
    if (m.end && parts.length > 1 && m.start - prev >= take.dur * 60 / 7) {
      take.phases.push([m.start / 60, m.id + " · " + named(m.label)]);
      prev = m.start;
    }
  }
  take.swings = [];
  take.hits = [];
  take.cancel = parts.length === 1 && last.dodge ? last.dodge / 60 : undefined;
  for (const m of parts) {
    const hit = m.event === undefined ? (m.id === "D1" ? 11 : m.hit) : m.event?.at;
    if (hit != null && hit < m.end) take.hits.push((m.start + hit) / 60);
    if (m.trail && m.trail[0] < m.end)
      take.swings.push([(m.start + m.trail[0]) / 60, (m.start + Math.min(m.end, m.trail[1])) / 60]);
  }
}

export function targets(parts: Step[], traces: Record<string, Edge[]>, mode: string) {
  let target: T.Vector3 | undefined;
  parts.forEach((m, i) => {
    // Keep the post stationary through each attack chain, including the parry and riposte.
    if (!i || (!["A2","A3","C1","S2","J2"].includes(m.id) && !(parts[i-1].id === "A2" && m.id === "H1"))) {
      target = mode === "none" || m.range === null ? undefined :
        new T.Vector3(m.x0, 0, m.z0 + m.range + (mode === "miss" ? 1.12 : 0));
    }
    m.target = target;
    m.event = target ? contact(m, traces[m.id], target, mode) : undefined;
  });
}

// Keep travel independent of the moment an exit is chosen.
export function root(m: Step, f: number, samples: Float32Array) {
  const u = T.MathUtils.lerp(samples[Math.floor(f)], samples[Math.ceil(f)], f % 1);
  return new T.Vector3(m.x0 + m.x * u, 0, m.z0 + m.z * u);
}
