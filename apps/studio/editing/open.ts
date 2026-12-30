// Animation inspector. Load the editing tools only when a person asks for a working copy.
import type { AudioCapability } from "../../../packages/project-api/audio";
import { openToAgents } from "../agent/state";
import { hands } from "../arenas/hands";
import { SaidError, t } from "../lang";
import type { Timeline } from "../mount/parts";
import { motionsOf } from "../motions/given";
import { trial, type Before } from "../motions/trying";
import type { Eye } from "../motions/sides";
import { canEditHere, editsOf } from "../project/edits";
import { teamEditing } from "../project/authoring";
import { onlyLook } from "../project/shared";
import { toast } from "../toast";
import { button, offWhy } from "../ui/button";
import { part } from "../ui/chunks";
import { type Command } from "../ui/commands";
import { h, tabbables } from "../ui/dom";
import { history } from "../ui/history";
import { signal } from "../ui/store";
import type { vrmStand } from "../vrm-stand";
import { rollout } from "./rollout";
import { keepStep } from "./keep";
import type { Proposal, proposals } from "./proposal";
import type { desk } from "./desk";

const load = part(() => import("./desk"));
export interface EditHost {
  audio?: AudioCapability;
  effects: boolean;
  /** A timing check needs only an instant and its clip. No note text, pictures or account data. */
  noteTimes(item: string): { clip: string; time: number }[];
  item(): string;
  stand(): ReturnType<typeof vrmStand> | null;
  tl(): Timeline | null;
  active(): boolean;
  now(): Before;
  over(element: HTMLElement): void;
  eye: Eye;
  canvas: HTMLCanvasElement;
  finished(back?: boolean): void;
}
export function editTools(host: EditHost) {
  const group = t("Animation");
  const options = rollout(() => host.active() && !hands.who);
  const body = h("div", { class: "min-w-0", data: { ui: "edit-fields" } });
  const lanes = h("div", { hidden: true, class: "flex flex-col gap-1 [&[hidden]]:hidden", data: { hook: "edit-lanes" } });
  const start = button({ cmd: "clip.edit", size: "sm", variant: "outline", attrs: { class: "flex-1" } }, t("Edit a copy"));
  const remove = button({ cmd: "clip.dropEdit", size: "sm", variant: "outline" }, t("Take out"));
  const header = h("div", { class: "flex flex-wrap gap-1 [&[hidden]]:hidden" }, start, remove);
  const hint = h("p", { class: "m-0 text-xs text-dim [&[hidden]]:hidden" });
  const root = h("div", { class: "flex min-w-0 flex-col gap-2 [&[hidden]]:hidden", hidden: true, data: { hook: "edit-motion" } }, header, hint, body);
  const editing = signal(false);
  let page: ReturnType<typeof desk> | undefined, opening = false;
  const selected = () => editsOf(host.item()).find((e) => e.id === host.tl()?.clip);
  function why() {
    if (onlyLook() || !canEditHere() || !host.active() || hands.who || !host.stand()?.ready) return t("Choose a local character in Animation first.");
    if (opening || trial.peek()) return t("Keep this motion or go back before editing.");
    const clip = host.tl()?.current;
    if (!clip || clip.open || clip.parts || clip.name === "last-run") return t("Chains and recorded runs are read-only. Choose a single motion.");
    const original = motionsOf(host.item()).find((r) => r.id === clip.name);
    if (original?.set || original?.moveset) return t("This move belongs to a set. Edit an independent copy from the library.");
    if (selected()) return;
    if (!original || !clip.written || clip.written.dead) return t("Choose a motion with mapped humanoid bones.");
  }
  function draw() {
    options.draw();
    root.hidden = !host.active() || !!onlyLook() || !canEditHere() || !host.stand()?.ready;
    if (root.hidden) return;
    const on = editing();
    header.hidden = on;
    remove.hidden = !selected() || !!trial.peek();
    const reason = why();
    offWhy(start, reason);
    const message = reason ?? (teamEditing() ? t("Team copy. Save the project to sync with invited editors. Public links and deliveries omit edits.") : "");
    hint.hidden = on || !message;
    if (message && !on && hint.textContent !== message) hint.textContent = message;
  }
  function close() {
    if (!page) return;
    const old = page;
    page = undefined;
    old.dispose();
    editing.set(false);
    draw();
  }
  async function begin(proposal?: Proposal) {
    if (why()) return false;
    const item = host.item(), clip = host.tl()?.clip, stand = host.stand();
    if (!stand || !clip) return false;
    const keyboard = !proposal && document.activeElement === start && start.matches(":focus-visible");
    opening = true;
    try {
      const module = await load();
      if (stand !== host.stand() || item !== host.item() || clip !== host.tl()?.clip || !host.active() || trial.peek() || hands.who || onlyLook()) return false;
      const session = module.desk(host, stand, body, lanes);
      page = session;
      if (!(await session.begin(selected(), proposal))) {
        close();
        return false;
      }
      if (page !== session) return false;
      editing.set(true);
      if (keyboard) tabbables(body)[0]?.focus();
      return true;
    } catch (e) {
      close();
      toast(e instanceof SaidError ? e.message : t("Check the values, frame range and source motion. No changes were made."), { error: true });
      return false;
    } finally {
      opening = false;
      draw();
    }
  }
  let request: ReturnType<typeof proposals> | undefined;
  async function show(offer: Proposal) {
    if (!await begin(offer)) return;
    const session = page;
    try {
      const result = await session?.proposed();
      if (result && session === page) return result;
    } catch {
      // Failed or cancelled checks cannot leave a pending trial on the timeline.
    }
    if (session && session === page && trial.peek()?.row.edit === offer.draft) host.finished(true);
  }
  const agents = () => openToAgents.peek() && host.active() && canEditHere() && !onlyLook() && !hands.who;
  const off = () => t("Open Animation to agents first.");
  const available = () => !!page && editing.peek() && !hands.who && host.active() && !onlyLook();
  const commands: Command[] = [
    options.command,
    { id: "clip.edit", title: t("Edit a copy of this motion"), group, enabled: () => !why(), why, run: () => begin() },
    { id: "motion.review", title: t("Read motion timing for the agent"), group, enabled: agents, why: off,
      async run() {
        const { reviewSource } = await import("./report");
        const clip = host.tl()?.current, who = host.stand();
        if (agents() && who && clip && !trial.peek()) return reviewSource(who, host.item(), clip) ?? { code: "unsupported" };
        return { code: "busy" };
      } },
    { id: "motion.propose", title: t("Preview an agent’s motion proposal"), group, enabled: agents, why: off,
      async run(args) {
        request ??= (await import("./proposal")).proposals(host, show);
        return agents() ? request(args) : { code: "permission" };
      } },
    { id: "clip.dropEdit", title: t("Take this edited clip out of the list"), group,
      enabled: () => !!selected() && !trial.peek() && !onlyLook() && !hands.who && host.active(),
      why: () => t("Choose an edited clip first."),
      run() {
        const old = selected();
        if (!old) return false;
        const { redo: undo, undo: redo } = keepStep(old);
        redo();
        history.push({ label: t("Take out {name}", { name: old.name }), undo, redo });
        host.tl()?.refresh();
        return true;
      } },
    { id: "edit.change", title: t("Adjust the working pose"), group, enabled: available,
      why: () => t("Edit a copy first."), run: (args) => page?.act(args ?? { op: "key" }) },
    { id: "edit.inspect", title: t("Check the motion draft"), group, enabled: available,
      why: () => t("Edit a copy first."), run: () => page?.inspect() },
  ];
  return { root, options: options.root, lanes, commands, draw, close, editing, keep: () => page?.keep() ?? false,
    each() {
      options.each();
      if (!page || opening) return;
      if (!trial.peek()?.row.edit || hands.who || !page.live()) {
        close();
        if (trial.peek()?.row.edit) host.finished();
      } else page.each();
    } };
}
