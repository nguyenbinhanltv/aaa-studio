// What the rules of the Motion library (packages/animation/gate/rules.ts) found, said to a person: what is wrong on this
// body and by how much, and what could not be looked at. And why a motion is none for another character, and a set of moves none.
import type { Unopened } from "../../../packages/animation/open";
import type { BladeRule, BladeVerdict } from "../../../packages/animation/gate/blade";
import type { Rule as Any, Verdict } from "../../../packages/animation/gate/rules";
import type { Human } from "../../../packages/animation/human";
import type { RefusedSet } from "../../../packages/animation/moveset";
import { t, tn } from "../lang";
import { measure } from "../ui/table";

/** Who made a motion is asked of the library, not of a body. */
export type Rule = Exclude<Any, "source"> | BladeRule;
/** Of the body, or of the sword in its hand. */
export type Found = Verdict | BladeVerdict;
const isRule = (v: Found): v is Found & { rule: Rule } => v.rule !== "source";

const SAID: Record<Rule, (much: number, left: boolean) => string> = {
  planted: (x, left) => ((much) => (left ? t("the left foot slides {much}", { much }) : t("the right foot slides {much}", { much })))(measure(x, 0, "mm")),
  floor: (x, left) => ((much) => (left ? t("the left foot sinks {much} into the floor", { much }) : t("the right foot sinks {much} into the floor", { much })))(measure(x, 0, "mm")),
  loop: (x) => t("the end misses the beginning by {much}", { much: measure(x, 1, "mm") }),
  arms: (n) => tn("an arm folds back or goes into the body in {n} place", "an arm folds back or goes into the body in {n} places", n),
  clothes: (x, left) => ((much) => (left ? t("the left hand goes {much} into the clothes", { much }) : t("the right hand goes {much} into the clothes", { much })))(measure(x, 1, "cm")),
  legs: (x) => t("one leg goes {much} into the other", { much: measure(x, 1, "cm") }),
  wrist: (x, left) => ((much) => (left ? t("the left hand is turned {much} too far", { much }) : t("the right hand is turned {much} too far", { much })))(`${Math.ceil(x)}°`),
  behind: (x, left) => ((much) => (left ? t("the left hand stays behind the back for {much}", { much }) : t("the right hand stays behind the back for {much}", { much })))(measure(x, 1, "s")),
  even: (x) => t("an arm or a leg jerks by {much}", { much: measure(x, 1, "cm") }),
  touch: (x, left) => ((much) => (left ? t("the left hand misses what it touches by {much}", { much }) : t("the right hand misses what it touches by {much}", { much })))(measure(x, 1, "cm")),
  seat: (x) => t("the body misses the seat, the floor or the wall by {much}", { much: measure(x, 1, "cm") }),
  drape: (x) => t("hair or cloth hangs {much} through the floor, the seat or the wall", { much: measure(x, 1, "cm") }),
  card: () => t("it looks like a body at rest"),
  front: (x) => t("the sword points {much} away from the front", { much: `${Math.ceil(x)}°` }),
  self: (x) => t("the blade goes {much} into the body", { much: measure(x, 1, "cm") }),
  under: (x) => t("the blade goes {much} under the floor", { much: measure(x, 1, "cm") }),
  leads: (x) => t("the edge is {much} off the way of the cut", { much: `${Math.ceil(x)}°` }),
};
const PART: Record<Rule, string> = {
  planted: t("whether the feet slide"),
  floor: t("whether the feet sink into the floor"),
  loop: t("whether the end meets the beginning"),
  arms: t("whether an arm is wrong"),
  clothes: t("whether a hand goes into the clothes"),
  legs: t("whether the legs meet"),
  wrist: t("whether a hand is turned too far"),
  behind: t("whether a hand stays behind the back"),
  even: t("whether it moves evenly"),
  touch: t("whether the hands touch what they should"),
  seat: t("whether it sits, kneels or leans where it should"),
  drape: t("whether hair and cloth lie on what is there"),
  card: t("whether anything moves"),
  front: t("whether the sword points ahead"),
  self: t("whether the blade meets the body"),
  under: t("whether the blade goes under the floor"),
  leads: t("whether the edge leads the cut"),
};

/** The rules that are broken, first the one furthest over its limit, and those nobody could look at. */
export function sorted(verdicts: readonly Found[]) {
  const over = ({ worst, limit }: Found) => worst! / Math.max(limit, 1),
    rules = verdicts.filter(isRule);
  return { wrong: rules.filter(({ ok, worst }) => !ok && worst !== null).sort((a, b) => over(b) - over(a)), unread: rules.filter(({ worst }) => worst === null) };
}
export function told(verdicts: readonly Found[]): { wrong: string[]; unread: string[] } {
  const { wrong, unread } = sorted(verdicts);
  return { wrong: wrong.map((v) => SAID[v.rule](v.worst!, "side" in v && v.side === "left")), unread: unread.map(({ rule }) => PART[rule]) };
}

const NO_SET: Record<RefusedSet["refused"], (at: string) => string> = {
  form: (at) => t("This set cannot be read: something is missing or wrong at {at}", { at }),
  motion: (at) => t("{at} names a motion that is not in the library", { at }),
  move: (at) => t("{at} names a move that the set does not have", { at }),
  loop: (at) => t("{at}: a move has to end, and a stance, a walk or a guard has to go on", { at }),
  legs: (at) => t("{at} names legs that do not go ahead", { at }),
  times: (at) => t("{at}: the times are out of order, past the end, or before the last hit", { at }),
};

/** A bone as people call it. */
const BONES: Partial<Record<Human, string>> = {
  hips: t("the hips", "bone"),
  spine: t("the spine", "bone"),
  head: t("the head", "bone"),
  leftUpperArm: t("the left upper arm", "bone"),
  leftLowerArm: t("the left forearm", "bone"),
  leftHand: t("the left hand", "bone"),
  leftUpperLeg: t("the left thigh", "bone"),
  leftLowerLeg: t("the left shin", "bone"),
  leftFoot: t("the left foot", "bone"),
  rightUpperArm: t("the right upper arm", "bone"),
  rightLowerArm: t("the right forearm", "bone"),
  rightHand: t("the right hand", "bone"),
  rightUpperLeg: t("the right thigh", "bone"),
  rightLowerLeg: t("the right shin", "bone"),
  rightFoot: t("the right foot", "bone"),
};
/** So many missing bones are named. */
const NAMED = 3;
const NOT: Record<Exclude<Unopened["refused"], "skeleton">, string> = {
  format: t("it is not a VRM animation"),
  broken: t("the file is damaged"),
  clip: t("no bone of a person moves in it"),
  long: t("it is longer than a motion may be"),
  parts: t("a part of it lies in another file beside it. Save it as one .glb"),
  big: t("the file is too large"),
  rest: t("it does not say how its skeleton rests. Export it again together with the character's mesh, or as .glb"),
};
/** Why a clip or a file is no motion for a character; why a set of moves is none, with its place in the data as it is written there. */
export function refusal(no: Unopened | RefusedSet): string {
  if ("at" in no) return NO_SET[no.refused](no.at);
  const { refused, missing } = no;
  if (refused !== "skeleton") return NOT[refused];
  const named = missing.flatMap((bone) => BONES[bone] ?? []).slice(0, NAMED);
  return named.length ? t("its skeleton is not a person's: it lacks {bones}", { bones: named.join(", ") + (missing.length > named.length ? ", …" : "") }) : t("its skeleton is not a person's");
}
