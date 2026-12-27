// What the rules of the Motion library (packages/animation/gate/rules.ts) found, said to a person: what is wrong on this
// body and by how much, and what could not be looked at.
import type { Rule as Any, Verdict } from "../../../packages/animation/gate/rules";
import { t, tn } from "../lang";
import { measure } from "../ui/table";

/** Who made a motion is asked of the library, not of a body. */
type Rule = Exclude<Any, "source">;
const isRule = (v: Verdict): v is Verdict & { rule: Rule } => v.rule !== "source";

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
};

/** What is wrong, first what is furthest over its limit; and in the second list what nobody could look at. */
export function told(verdicts: readonly Verdict[]): { wrong: string[]; unread: string[] } {
  const over = ({ worst, limit }: Verdict) => worst! / Math.max(limit, 1),
    rules = verdicts.filter(isRule);
  return {
    wrong: rules
      .filter(({ ok, worst }) => !ok && worst !== null)
      .sort((a, b) => over(b) - over(a))
      .map(({ rule, worst, side }) => SAID[rule](worst!, side === "left")),
    unread: rules.filter(({ worst }) => worst === null).map(({ rule }) => PART[rule]),
  };
}
