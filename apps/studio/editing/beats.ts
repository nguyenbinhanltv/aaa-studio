// The scene follower and the inspector see the same swing detector. Reading a draft never seeks the live rig.
import { moved, type Body } from "../../../packages/animation/body";
import type { Motion } from "../../../packages/animation/clip";
import { tickAt } from "../../../packages/animation/edit";
import { FPS } from "../../../packages/animation/text";
import { bladeOf, inHand, type InHand } from "../../../packages/animation/weapon";
import type { Clip } from "../../../packages/project-api/scene";
import { swingBeats } from "../vfx/swings";

export type BeatKind = "trail" | "burst" | "whoosh" | "strike" | "step";
export interface Suggestion {
  kind: BeatKind;
  frame: number;
  socket: string;
  reason: "hit" | "swing" | "speed" | "brake" | "contact";
  confidence: "high" | "medium" | "low";
}

/** Advisory only, in the edited clip's 60 Hz clock. Never adds a hit to the motion. */
export function suggestions(body: Body, motion: Motion, clip: Pick<Clip, "swings" | "blade">,
  grip?: (t: number) => InHand | undefined) {
  const { frames, hits = [] } = motion, end = frames.length - 1, result: Suggestion[] = [];
  const hand = motion.sword ?? clip.blade?.hand;
  const armed = hand && inHand(body, hand);
  const at = grip ?? (() => armed);
  const tip = new Float32Array(frames.length * 3);
  const held: (string | undefined)[] = [];
  const samples = frames.map((frame, i) => {
    const prop = at(i / FPS);
    const root = frame.at.get("hips")!;
    if (prop) {
      const carry = moved(body, frame, [`${prop.hand}Hand`]);
      bladeOf(prop, [carry])[0].tip.toArray(tip, i * 3);
    } else root.toArray(tip, i * 3);
    held.push(prop?.hand);
    return { root: root.toArray() };
  });
  const swings = swingBeats({ clip: { ...clip, hits: hits.map((i) => i / FPS) },
    blades: [{ tip }], samples, dt: 1 / FPS, n: frames.length });
  const put = (kind: BeatKind, frame: number, socket: string, reason: Suggestion["reason"], confidence: Suggestion["confidence"]) => {
    if (frame >= 0 && frame < end && !result.some((s) => s.kind === kind && s.frame === frame && s.socket === socket))
      result.push({ kind, frame, socket, reason, confidence });
  };
  // A single following effect already draws every stroke in the take.
  for (const s of swings) {
    const peak = tickAt(s.peak), first = tickAt(s.from), last = tickAt(s.to);
    if (!held[peak] || held.slice(first, last + 1).some((side) => side !== held[peak])) continue;
    const socket = held[peak] + "Hand";
    if (!result.some((cue) => cue.kind === "trail")) put("trail", first, socket, clip.swings?.length ? "swing" : "speed", "medium");
    put("whoosh", Math.max(first, peak - 3), socket, "speed", "medium");
    if (!hits.length && !s.marked && s.slow > s.peak && s.slow < s.to) put("burst", tickAt(s.slow), "tip", "brake", "low");
  }
  for (const hit of hits.slice(0, 64)) {
    put("burst", hit, held[hit] ? "tip" : "pos", "hit", "high");
    put("strike", hit, held[hit] ? held[hit] + "Hand" : "pos", "hit", "high");
  }
  for (const side of ["left", "right"] as const) {
    const spans = motion.stands[side];
    let prior = -Infinity;
    for (const [start, stop] of spans) {
      const already = !start && (!motion.loop || (spans.at(-1)?.[1] ?? end) >= end - 1);
      if (!already && stop - start >= 2 && start - prior >= 6) put("step", start, side + "Foot", "contact", "medium");
      prior = stop;
      if (result.length >= 192) break;
    }
  }
  return result.sort((a, b) => a.frame - b.frame).slice(0, 96);
}
