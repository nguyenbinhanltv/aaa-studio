// How far the arms of a character hang from its body: the number in the card of the Clip inspector (../mount/motions.ts), and its command.
import { t } from "../lang";
import { fire, type Command } from "../ui/commands";
import { numberField } from "../ui/field";
import { history } from "../ui/history";
import { ARMS_MOST, armsOf, setArms } from "./given";

/** `item`: whose arms. `off`: why nothing can be changed there. */
export function armsField({ item, off }: { item(): string; off: Pick<Command, "group" | "enabled" | "why"> }) {
  let measured = 0;
  const arms = numberField({
    label: t("Arms off the body"),
    title: t("How far the arms hang from the body, for every motion of this character. Measured on its clothes; correct it where a sleeve still touches."),
    min: 0,
    max: ARMS_MOST,
    step: 0.5,
    value: 0,
    unit: "cm",
    hook: "arms",
    reset: { label: t("Back to the measured value"), cmd: "clip.arms", changed: () => armsOf(item()) !== undefined, to: () => measured },
    onInput: (v) => void fire("clip.arms", v),
    onCommit: () => history.seal(),
  });
  const command: Command = {
    id: "clip.arms",
    title: t("How far the arms hang from the body, in cm (without a number: as measured)"),
    ...off,
    run(cm) {
      const to = cm === undefined ? undefined : Number(cm);
      if (to !== undefined && !(to >= 0 && to <= ARMS_MOST)) return false;
      if (to !== armsOf(item())) setArms(item(), to, { label: t("Arms off the body"), mergeKey: `arms ${item()}` });
      return true;
    },
  };
  return {
    root: arms.root,
    command,
    /** `is`: how far they hang on who stands there, of its own and now. */
    draw(is: { measured: number; now: number } | undefined, look: boolean) {
      arms.root.hidden = !is;
      if (!is) return;
      measured = is.measured;
      arms.set(is.now);
      arms.slider.toggleAttribute("disabled", look);
      arms.number.disabled = look;
    },
  };
}
