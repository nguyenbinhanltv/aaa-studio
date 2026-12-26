// Where a change of the workshop belongs, for Ctrl+Z (the scoped undo of apps/studio/ui/history.ts). A change is made
// at a step of the character and can be taken back only there: the server refuses it later, and what the agent made
// since stands on it. So once the character has gone on, while the user looks at another step and while the agent works
// on the character, the change is not of the workshop now but of a place with a name of its own: Ctrl+Z leaves it, and
// the message says where it waits ("1 bước ở bước Ảnh đã qua"). The history asks each time, so a character that goes
// back to the step gives the change back to Ctrl+Z; workspace.ts tells it when the step on view or the lock changes.
import { t } from "../lang";
import { history, type Scope } from "../ui/history";
import type { Read } from "../ui/store";
import type { Character } from "./api";
import { placeIndex, stepOf, type Place } from "./steps";

/** The character on view and its step, as the workspace hands them to its steps. */
export interface Standing {
  shown: Read<boolean>;
  chosen: Read<Character | null>;
  place: Read<Place | null>;
  view: Read<Place | null>;
  locked: Read<boolean>;
}

/** The scope of a change being made now at `step` (null: VRM details, open at every step). `gone` names what the change
 *  was made to once that is there no more. */
export function changeScope(w: Standing, step: Place | null, gone: () => string | undefined = () => undefined): Scope {
  const { project, ws, item } = history.here();
  return {
    project,
    item,
    get ws() {
      const now = w.place.peek();
      // Seen from another workspace or character, it is a change of the workshop or of that character.
      if (!w.shown.peek() || w.chosen.peek()?.id !== item || !now) return ws;
      if (!step) return w.locked.peek() ? t("the locked VRM details") : ws;
      const { label } = stepOf(step);
      if (placeIndex(step) < placeIndex(now)) return t("the past step {label}", { label });
      if (w.locked.peek()) return t("the locked step {label}", { label });
      return step === w.view.peek() ? (gone() ?? ws) : label;
    },
  };
}

/** The scope of taking a job of the agent back, or bringing its result back: undone while it is the last job on its
 *  character and no agent works there. */
export function jobScope(w: Standing, job: string): Scope {
  const { project, ws, item } = history.here();
  return {
    project,
    item,
    get ws() {
      const c = w.chosen.peek();
      if (!w.shown.peek() || c?.id !== item) return ws;
      if (w.locked.peek()) return t("the locked character");
      return c.kept?.id === job ? ws : t("a job before the last one");
    },
  };
}
