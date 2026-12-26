// HU10 (docs/planning/humanoit.md): the character around the agent's last job. The state from before it stays on the
// server until the next one begins (apps/api/avatar/requests/store.mjs), so the workshop can
//   show it    Before and Now in the step's frame, or Now and After the job once it was taken back (avatar.before,
//              Shift+Z), in the steps where the two differ: the pictures, the meshes, the VRM. Look only; everything else
//              stays as it is now, and a change of step, of character or of its last job goes back to Now
//   go to it   Take the job back, and Bring its result back (avatar.takeBack): asked first, with what the user changed
//              since; a step of the history, so Ctrl+Z is the other one
// The steps draw the state on view: `look` is the one that is not there now while it is looked at, `other` the same one as
// long as it is kept, so that a step may hold both ready (steps/mesh.ts, steps/vrm-view.ts).
import { t, when } from "../lang";
import { button, offWhy } from "../ui/button";
import { commands } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed } from "../ui/field";
import { history } from "../ui/history";
import { keyText } from "../ui/keymap";
import { offer } from "../ui/palette";
import { computed, effect, signal, type Read } from "../ui/store";
import type { AvatarApi, Before, Kept, Side } from "./api";
import { jobScope, type Standing } from "./scope";
import { kindOf, type Place } from "./steps";
import { isLate } from "./steps/state";

const GROUP = t("Character workshop");
/** What a person changes (apps/api/avatar/requests/before.mjs SINCE). */
const SINCE: Record<string, string> = {
  name: t("the name"),
  features: t("the features to keep"),
  marks: t("the marks on the images"),
  source: t("the source picture"),
  meshSource: t("where the meshes come from"),
  images: t("the images"),
  meshes: t("the meshes"),
  proportion: t("the proportions"),
  info: t("the VRM details"),
  gaze: t("the gaze range"),
  step: t("the step"),
};

/** The step shows something in both states, and not the same. */
function comparable(b: Before, p: Place | null) {
  if (p === "images") return b.changed.images.some((k) => b.early.images[k]);
  if (p === "candidates") return b.changed.meshes.some((part) => b.early.candidates?.[part as "head" | "body"]);
  return isLate(p) && b.changed.vrm && !!b.files.vrm;
}

export function lastJob(o: {
  api: AvatarApi;
  standing: Standing;
  ask(title: string, description: string, yes: string): Promise<boolean>;
  /** Runs it; what went wrong is said, and nothing comes back. */
  attempt<T>(what: string, run: () => Promise<T>): Promise<T | undefined>;
  /** What the steps have to save is saved. */
  flush(): Promise<void>;
  /** The character is another one now: read again. */
  changed(id: string): Promise<void>;
  toast(text: string, o?: { action?: { label: string; run(): void } }): void;
  note(line: string): void;
}) {
  const { shown, chosen, view, locked } = o.standing;
  const read = signal<(Before & { of: string }) | null>(null);
  const kept = computed(() => chosen()?.kept ?? null);
  /** The other state of the character on view. */
  const other = computed(() => {
    const c = chosen(),
      b = read();
    return b && c?.kept && b.of === c.id && b.job.id === c.kept.id && b.side === c.kept.side ? b : null;
  });
  const can = computed(() => !!other() && comparable(other()!, view()));
  /** Where the user looks at the other state: another step, another character or another last job begins at Now. */
  const at = signal(""),
    here = computed(() => (shown() ? [chosen()?.id, kept()?.id, kept()?.side, view()].join() : ""));
  const look = computed(() => (at() && at() === here() && can() ? other() : null));
  const now = () => at.set("");
  effect(() => at() !== here() && now());

  // It is read once for a character as it is, in the steps that can show it.
  let asked = "";
  effect(() => {
    const c = chosen(),
      v = view();
    const key = shown() && c?.kept && (v === "images" || v === "candidates" || isLate(v)) ? [c.id, c.kept.id, c.kept.side, c.updatedAt].join() : "";
    if (!key || key === asked) return;
    asked = key;
    o.api.lookBack(c!.id).then(
      (b) => asked === key && read.set({ ...b, of: c!.id }),
      // Gone meanwhile, or not reached: asked again with the next reading of the list.
      () => asked === key && ((asked = ""), read.set(null)),
    );
  });

  // ---- take it back, bring it back -----------------------------------------------------------------------------------
  const titleOf = (job: Pick<Kept, "kind">) => kindOf(job.kind).title;
  async function move(id: string, job: Before["job"], to: Side) {
    const title = titleOf(job);
    if (!(await o.attempt(to === "before" ? t("Could not take the job back") : t("Could not bring the result back"), () => o.api.takeBack(id, job.id, to)))) return false;
    o.note(to === "before" ? t("Took back: {title}", { title }) : t("Brought back the result: {title}", { title }));
    await o.changed(id);
    return true;
  }
  async function takeBack(sure = false) {
    const c = chosen.peek();
    if (!c?.kept) return false;
    const { id, name } = c,
      scope = jobScope(o.standing, c.kept.id);
    now();
    await o.flush();
    const b = await o.attempt(t("Could not look at the state from before the job"), () => o.api.lookBack(id));
    if (!b) return false;
    const to: Side = b.side === "after" ? "before" : "after",
      title = titleOf(b.job);
    if (!sure) {
      const words = [
        to === "before" ? t("{name} goes back to how it was before the agent began.", { name }) : t("{name} becomes again what the agent made of it.", { name }),
        ...(b.since.length ? [t("What you changed since then goes with it: {names}.", { names: b.since.map((k) => SINCE[k] ?? k).join(", ") })] : []),
        ...(b.finished || c.finished ? [t("The project uses the finished version that belongs to it.")] : []),
        keyText(t("Until the agent's next job on it, Ctrl+Z changes the two again.")),
      ];
      if (!(await o.ask(to === "before" ? t("Take back “{title}”?", { title }) : t("Bring back the result of “{title}”?", { title }), words.join(" "), to === "before" ? t("Take the job back") : t("Bring the result back")))) return false;
    }
    if (!(await move(id, b.job, to))) return false;
    const entry = history.push({ label: to === "before" ? t("Take back: {title}", { title }) : t("Bring back: {title}", { title }), scope, undo: () => move(id, b.job, b.side), redo: () => move(id, b.job, to) });
    o.toast(to === "before" ? t("Took back: {title}", { title }) : t("Brought back the result: {title}", { title }), { action: { label: t("Undo"), run: () => void history.take(entry) } });
    return true;
  }

  // ---- commands --------------------------------------------------------------------------------------------------------
  const whyKept = () =>
    !shown() ? t("only in the Character workshop") : !chosen() ? t("no character is chosen") : !kept() ? t("no job of the agent can be taken back on this character") : undefined;
  const whyLook = () => whyKept() ?? (can() ? undefined : t("the last job changed nothing that this step shows, or there was nothing here before it"));
  const whyBack = () => (chosen() && locked() ? t("the agent is working on this character") : (whyKept() ?? (chosen()!.job?.stage === "copied" ? t("a request for it waits for the agent: withdraw it first") : undefined)));
  commands.add(
    {
      id: "avatar.before",
      title: t("Look at the character before the agent's last job, or as it is now"),
      group: GROUP,
      keys: ["Shift+Z"],
      also: "compare previous earlier",
      enabled: () => !whyLook(),
      why: whyLook,
      run(to) {
        at.set(to === "other" || (to === undefined && !look.peek()) ? here.peek() : "");
        return !!look.peek();
      },
    },
    {
      id: "avatar.takeBack",
      title: t("Take the agent's last job back, or bring its result back"),
      group: GROUP,
      also: "undo revert restore",
      enabled: () => !whyBack(),
      why: whyBack,
      run: (sure) => takeBack(sure === true),
    },
  );
  /** The name of the state that is not there now. */
  const otherName = () => (kept()?.side === "before" ? t("After the job") : t("Before", "job"));
  offer("avatar.before", () => [
    { label: otherName(), args: "other" },
    { label: t("Now"), args: "now" },
  ]);

  // ---- the frame of the step: the two states, in the order they came ---------------------------------------------------
  const otherButton = button({ variant: "outline", size: "sm", cmd: "avatar.before", args: "other", attrs: { data: { hook: "avatar-other" } } });
  const nowButton = button({ variant: "outline", size: "sm", cmd: "avatar.before", args: "now", attrs: { data: { hook: "avatar-now" }, title: t("The character as it is (Shift+Z)") } }, t("Now"));
  const states = h("div", { class: "flex gap-2", role: "group", "aria-label": t("Around the agent's last job"), hidden: true, data: { hook: "avatar-states" } });
  let order = "";
  effect(() => {
    const side = kept()?.side ?? "after";
    if (side !== order) {
      const title = side === "after" ? t("The character before the agent's last job (Shift+Z)") : t("The character as the agent's last job left it (Shift+Z)");
      otherButton.textContent = otherName();
      otherButton.title = keyText(title);
      states.replaceChildren(...(side === "after" ? [otherButton, nowButton] : [nowButton, otherButton]));
      order = side;
    }
    if (states.hidden === can()) states.hidden = !can();
    pressed(otherButton, !!look());
    pressed(nowButton, !look());
  });

  // ---- the Bước pane: which job, and the way back ------------------------------------------------------------------------
  const says = h("p", { class: "m-0" });
  const back = button({ variant: "outline", size: "sm", cmd: "avatar.takeBack" });
  const line = h("div", { class: "grid gap-2 rounded-md bg-inset px-3 py-2 text-sm", hidden: true, data: { hook: "avatar-last-job" } }, says, back);
  effect(() => {
    const k = kept();
    // While the agent works there is none: the state from before is the one that Stop puts back.
    if (line.hidden === !!k) line.hidden = !k;
    if (!k) return;
    const v = { title: titleOf(k), at: when(k.at, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) },
      taken = k.side === "before";
    const words = taken ? t("Taken back: {title}, {at}.", v) : t("The agent's last job: {title}, {at}.", v),
      name = taken ? t("Bring the result back") : t("Take the job back");
    if (says.textContent !== words) says.textContent = words;
    if (back.textContent !== name) back.textContent = name;
    offWhy(back, whyBack(), taken ? t("The character becomes again what the agent made of it") : t("The character goes back to how it was before the agent began"));
  });

  return {
    /** The other state, while it is looked at. */
    look,
    /** The other state, as long as it is kept and read. */
    other,
    /** Back to the character as it is. */
    now,
    /** The pictures that the job drew again, by their key: there is one before and one after. */
    pictures: computed(() => other()?.changed.images.filter((k) => other()!.early.images[k]) ?? []),
    states,
    line,
    state: () => ({ kept: kept.peek(), looking: !!look.peek(), can: can.peek(), pictures: other.peek()?.changed.images ?? [], since: other.peek()?.since ?? [] }),
  };
}
/** What a step reads of it. */
export type Around = { readonly look: Read<Before | null>; readonly other: Read<Before | null>; readonly pictures: Read<string[]>; now(): void };
