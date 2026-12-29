// U4.4 scoped undo in the shell (apps/studio/ui/history.ts): which place a step belongs to, and Ctrl+Z and Ctrl+Shift+Z
// with their messages.
import { t, tn } from "../lang";
import type { avatarWorkshop } from "../avatar/workspace";
import { trial } from "../motions/trying";
import { toast } from "../toast";
import type { Command } from "../ui/commands";
import { keepFocus } from "../ui/dom";
import { dragging } from "../ui/gesture";
import { history } from "../ui/history";
import { effect } from "../ui/store";
import { workspace, workspaceOf } from "../workspaces";
import type { Cast } from "./cast";
import type { Shell } from "./parts";

/** An entry belongs to the project, the workspace and the item on stage,
 * or in Xưởng nhân vật the character chosen there. A notice names another place by its workspace, or within this
 * workspace by its item or character. */
export function undoScope(o: {
  sh: Pick<Shell, "ws">;
  /** The open project's id. */
  project: string;
  cast: Pick<Cast, "item" | "find">;
  workshop: Pick<ReturnType<typeof avatarWorkshop>, "state" | "chosenId">;
}) {
  const { sh, cast, workshop } = o;
  const itemName = (s: { ws: string; item: string }) =>
    (s.ws === "charakuru" ? workshop.state().characters.find((c) => c.id === s.item)?.name : cast.find(s.item)?.name) ?? t("another item");
  history.scope(
    () => {
      const ws = sh.ws.peek();
      return { project: o.project, ws, item: ws === "charakuru" ? (workshop.chosenId() ?? "") : cast.item.id };
    },
    (s, here) => (s.project !== here.project ? t("the project {project}", { project: s.project }) : s.ws !== here.ws ? (workspaceOf(s.ws) ? workspace(workspaceOf(s.ws)!).label : s.ws) : itemName(s)),
  );
  effect(() => (sh.ws(), history.moved()));
}

/** "2 bước ở Xưởng nhân vật": the steps of other places a press of Ctrl+Z leaves where they are. */
export const elsewhere = (n: { skipped: number; places: string[] }) => tn("{n} step in {places}{x}", "{n} steps in {places}{x}", n.skipped, { places: n.places.slice(0, 2).join(", "), x: n.places.length > 2 ? "…" : "" });

/** Ctrl+Z or Ctrl+Shift+Z in the scope now (U4.4), with the message: what was taken back, and the newer steps of
 *  other places it left; with nothing here, where the steps are. A step that asks a server has its message once it is
 *  saved, and none when it was refused: the change says so itself. */
function step(way: "undo" | "redo") {
  // A pose drag publishes asynchronously. Undo should discard its sample before it can reach the mixer.
  if (way === "undo" && trial.peek()?.cancelDrag?.()) return true;
  // Before the message is worded: a drag may make its step only now.
  history.letGo();
  const local = trial.peek()?.history;
  if (local) return local(way, true);
  const n = history.next(way),
    back = way === "undo";
  if (!n.label) {
    if (n.skipped) toast(back ? t("Nothing left to undo here: {n}", { n: elsewhere(n) }) : t("Nothing left to redo here: {n}", { n: elsewhere(n) }));
    return false;
  }
  const ok = keepFocus(() => (back ? history.undo() : history.redo()));
  const say = (saved: boolean) => {
    if (saved) toast((back ? t("Undone: {label}", { label: n.label! }) : t("Redone: {label}", { label: n.label! })) + (n.skipped ? t(" · {n} left as they are", { n: elsewhere(n) }) : ""));
    return saved;
  };
  return typeof ok === "boolean" ? say(ok) : ok.then(say);
}

export const undoCommands: Command[] = [
  // Studio v2 L6: undo and redo outside text fields (a text field keeps its own Ctrl+Z).
  // U4.4: they take the newest step of this workspace and item; steps made elsewhere stay, and the message says so.
  {
    id: "history.undo",
    title: t("Undo"),
    group: t("Edit"),
    keys: ["Ctrl+Z"],
    untouched: true,
    enabled: () => dragging() || (trial.peek()?.history?.("undo", false) ?? (history.next("undo").label !== null || history.next("undo").skipped > 0)),
    why: () => t("nothing to undo yet"),
    run: () => step("undo"),
  },
  {
    id: "history.redo",
    title: t("Redo"),
    group: t("Edit"),
    keys: ["Ctrl+Shift+Z", "Ctrl+Y"],
    untouched: true,
    enabled: () => trial.peek()?.history?.("redo", false) ?? (history.next("redo").label !== null || history.next("redo").skipped > 0),
    why: () => t("nothing to redo yet"),
    run: () => step("redo"),
  },
];
