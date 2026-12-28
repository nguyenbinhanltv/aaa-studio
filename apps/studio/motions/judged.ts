// What the rules of the Motion library found, as an agent reads it: in English, whatever the page speaks (./words.ts says it to a
// person). It comes with the solver.
import { BLADE } from "../../../packages/animation/gate/blade";
import { LIMITS } from "../../../packages/animation/gate/rules";
import type { Side } from "../../../packages/animation/human";
import { FPS } from "../../../packages/animation/text";
import { sorted, type Found, type Rule } from "./words";

const UNITS = { ...LIMITS, ...BLADE };

const ENGLISH: Record<Rule, string> = {
  planted: "a foot slides, or is over the floor, while it stands",
  floor: "a foot is in the floor",
  loop: "the end misses the beginning",
  arms: "an arm folds back or goes into the body",
  clothes: "a hand that hangs free is in the clothes",
  legs: "one leg is in the other",
  wrist: "a hand is turned further than a wrist goes",
  behind: "a hand stays behind the back",
  even: "an arm, a leg or the head jerks",
  touch: "a hand is over what it rests on, or in it",
  seat: "the body is over the seat, the floor or the wall, or in it",
  drape: "hair or cloth hangs through the floor, the seat or the wall",
  card: "it looks like a body at rest",
  front: "the sword does not point to the front in a stance or a guard",
  self: "the blade is in the body of whoever holds it",
  under: "the blade goes under the floor",
  leads: "while a cut is fast, its edge looks another way than it goes",
};
/** One rule that a motion breaks on a body, for an agent. `unread`: nobody could look, and `much` is null. */
export interface Judged {
  /** Its name in packages/animation/gate/rules.ts or blade.ts; "all" where none of them could look. */
  rule: Rule | "all";
  /** The same in a few words. */
  says: string;
  /** The move that breaks it, of a set of moves. */
  move?: string;
  /** Where it is worst, counted as the clip counts. */
  frame?: number;
  side?: Side;
  much: number | null;
  limit: number;
  unit: string;
  unread?: true;
}
/** `why`: what is amiss with its text, on every body. */
export const nobody = (why: string | null): readonly Judged[] => [{ rule: "all", says: why ? `its text cannot be solved: ${why}` : "the motion cannot be worked out or looked at on this body", much: null, limit: 0, unit: "", unread: true }];
/** What is wrong, the worst first, then what nobody could look at. `fps`: the rate of the clip. */
export function judgedOf(verdicts: readonly Found[], fps: number): Judged[] {
  const { wrong, unread } = sorted(verdicts),
    of = (v: (typeof wrong)[number]): Judged => ({
      rule: v.rule,
      says: ENGLISH[v.rule],
      ...(v.at !== undefined && { frame: Math.round((v.at / FPS) * fps) }),
      ...("side" in v && v.side && { side: v.side }),
      much: v.worst && +v.worst.toFixed(2),
      limit: +v.limit.toFixed(2),
      // Only of arms are there places to count.
      unit: UNITS[v.rule].unit || "places",
      ...(v.worst === null && { unread: true as const }),
    });
  return [...wrong, ...unread].map(of);
}
