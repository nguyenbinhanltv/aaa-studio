// Which other motions one asks for beside one that is there: the same sitting or standing, or with the other hand ("Ask an agent",
// ../agent/words.ts). Read off its text, so that one written for the project has them too.
import type { Arm, Pose, Text } from "../../../packages/animation/text";

/** But sitting, but standing, but with the other hand. */
export type Variant = "sits" | "stands" | "hand";

const together = (a: Arm) => a.from === "otherHand" || a.rest === "arm" || a.rest === "hand",
  raised = (a: Arm) => a.rest === "head" || a.from === "head" || (a.from === "shoulder" && a.at[1] > -0.2) || (a.from === "chest" && a.at[1] > 0.05),
  low = (p: Pose) => !!(p.sits || p.down),
  flies = (p: Pose) => !!(p.l.ankle && p.r.ankle) && !low(p);

export function variantsOf(is: Text): Variant[] {
  // A text of the project may be anything until somebody solves it.
  try {
    const poses = "pose" in is ? [is.pose] : "keys" in is ? is.keys.map((k) => k.pose) : [],
      stays = !!poses.length && !("goes" in is) && !poses.some(flies),
      up = (hand: "L" | "R") => poses.some((p) => raised(p[hand])),
      hand = stays && up("L") !== up("R") && !poses.some((p) => together(p.L) || together(p.R));
    return [
      ...(stays && poses.every(low) ? (["stands"] as const) : []),
      // Who sits down or gets up does both already.
      ...(stays && !poses.some(low) ? (["sits"] as const) : []),
      ...(hand ? (["hand"] as const) : []),
    ];
  } catch {
    return [];
  }
}
