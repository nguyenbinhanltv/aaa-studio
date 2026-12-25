// The motion check of the Motion tab (docs/studio/guide.md; docs/planning/studio-next.md, MC1): "Check for faults" poses
// every clip of the item frame by frame, by seeking, and lists where an arm is wrong, the worst first; a row holds its clip
// on the worst frame with the camera close to that arm. What is measured, and why only that, is in faults.ts.
// Nothing plays and nothing of it is seen: the frames are read in stretches of SLICE ms, and after each the character
// stands again where the user has it, so the picture never shows another clip and no effect of one is ever drawn.
import type * as T from "three";
import { armReader, armView, faultList, WIDE, type Fault, type What } from "./faults";
import { t, tn } from "./lang";
import type { Arms, SubjectKind } from "./subject";
import { fpsOf, type Clip } from "./timeline";
import { toast } from "./toast";
import { button, offWhy } from "./ui/button";
import { commands } from "./ui/commands";
import { h } from "./ui/dom";
import { icon } from "./ui/icons";
import { offer } from "./ui/palette";
import { lockWhileBusy } from "./ui/progress";
import type { Read } from "./ui/store";
import { dataTable, int, measure as unit } from "./ui/table";
import { job, startTask } from "./ui/tasks";

export interface FaultHost {
  /** The item on stage, by its id. */
  item(): string;
  clips(): Clip[];
  /** The clip on the bar. */
  clip(): Clip | null;
  /** That clip is not one of the item's own. */
  borrowed(): boolean;
  arms(): Arms | null;
  /** Who plays the item's clips, behind the bar. */
  subject(): SubjectKind | null;
  /** The bar stands still until what this gives back is called; then it goes on if it ran and nobody moved it. */
  hold(): () => void;
  /** Hold a clip at `t` seconds. */
  go(clip: string, t: number): boolean;
  /** The camera close to a point, from `round` and `up` (radians), `far` metres away. */
  near(v: { point: T.Vector3; round: number; up: number; far: number }): void;
  /** The tab is on screen. */
  shown: Read<boolean>;
}
export interface Checked {
  item: string;
  /** How many clips were read. */
  clips: number;
  places: Fault[];
}

/** ms of reading between two pictures. */
const SLICE = 40;
const WHAT: Record<What, string> = { wrist: t("Hand folded back at the wrist"), inside: t("Arm inside the body") };
const SIDE = [t("Left"), t("Right")];
const muchOf = ({ what, much }: Fault) => (what === "wrist" ? `${Math.round(much)}°` : unit(much, 1, "cm"));
const said = (places: number, clips: number) => (places === 1 ? t("1 place in 1 clip") : tn("{places} places in 1 clip", "{places} places in {n} clips", clips, { places: int(places) }));

/** `titleOf`: a clip's name as the lists show it; `noClip`: why the item has no clip to look at; `onFound`: the user's check
 *  is over and its list stands. */
export function faultCheck(host: FaultHost, titleOf: (c: Pick<Clip, "name" | "label">) => string, noClip: () => string | undefined, onFound: () => void) {
  let found: Checked | null = null,
    // The row the clip and the camera last went to.
    at = -1;
  const here = () => (found?.item === host.item() ? found.places : []);
  const clipOf = (name: string) => host.clips().find((c) => c.name === name) ?? { name, dur: 0 };
  const why = () =>
    noClip() ??
    (!host.arms()
      ? t("This item has no arm bones the check can read")
      : host.borrowed()
        ? t("Choose one of the item's own clips first")
        : // It grows as it is played, and would begin again.
          host.clip()?.open
          ? t("Choose another clip first: the check would start this one over")
          : undefined);

  /** Where the character stands now; what this gives back puts it there again. */
  function standing(subject: SubjectKind) {
    const { name, t } = subject.now();
    return () => {
      if (!name) return subject.settle();
      subject.play(name);
      if (t !== undefined) subject.seek(t);
    };
  }
  /** The faults of every clip, or of those named; null when it was stopped or another item came on stage. */
  async function check(names?: readonly string[]): Promise<Checked | null> {
    const item = host.item(),
      list = host.clips().filter((c) => (names ? names.includes(c.name) : !c.open)),
      subject = host.subject()!,
      read = armReader(host.arms()!),
      faults = faultList(),
      goOn = host.hold(),
      task = startTask(t("Check for faults"), list.length);
    let back: (() => void) | undefined,
      until = 0;
    try {
      for (const c of list) {
        const fps = fpsOf(c),
          frames = Math.round((c.dur - 1e-3) * fps) + 1,
          data = new Float32Array(frames * WIDE);
        let posed = false;
        for (let f = 0; f < frames; f++) {
          if (performance.now() >= until) {
            back?.();
            back = undefined;
            await new Promise((r) => requestAnimationFrame(r));
            if (task.signal.aborted || host.item() !== item) return null;
            back = standing(subject);
            posed = false;
            until = performance.now() + SLICE;
          }
          if (!posed) subject.play(c.name);
          posed = true;
          subject.seek(Math.min(f / fps, c.dur - 1e-3));
          read(data, f * WIDE);
        }
        faults.add({ clip: c.name, fps, data });
        task.step();
      }
    } finally {
      back?.();
      goOn();
      task.end();
    }
    return { item, clips: faults.clips, places: faults.places() };
  }

  // ---- The table ------------------------------------------------------------------------------------------------------
  const goes = ({ worst, also }: Fault) =>
    also.length
      ? t("Hold the clip at frame {n}, close to the arm. The same frames are in: {others}", { n: int(worst), others: also.map((name) => titleOf(clipOf(name))).join(", ") })
      : t("Hold the clip at frame {n}, close to the arm", { n: int(worst) });
  const sum = h("p", { class: "m-0 text-sm font-semibold text-fg", role: "status", data: { hook: "faults-sum" } }),
    read = h("span", { class: "text-xs text-dim" }),
    ask = button(
      {
        variant: "outline",
        size: "sm",
        cmd: "agent.ask",
        args: {
          get faults() {
            return here();
          },
        },
        attrs: { title: t("Ask an agent about these places, or to repair them") },
      },
      icon("bot"),
      t("Ask an agent"),
    );
  const table = dataTable<Fault>({
    id: "faults",
    // The clip's button is as large as its row: a press anywhere on it goes there.
    class: "[&_tbody_:is(td,th)]:align-middle [&_tbody_tr]:relative",
    label: t("Places where an arm is wrong"),
    empty: t("No place where an arm is wrong."),
    current: (f) => here().indexOf(f) === at,
    columns: [
      {
        id: "clip",
        label: "Clip",
        value: (f) => titleOf(clipOf(f.clip)),
        cell: (f) =>
          button(
            { variant: "bare", cmd: "motion.fault", args: here().indexOf(f), attrs: { class: "ui-mark-go text-left after:absolute after:inset-0", title: goes(f) } },
            h("span", clipOf(f.clip).label ? {} : { translate: "no", lang: "en" }, titleOf(clipOf(f.clip))),
          ),
      },
      { id: "what", label: t("What is wrong"), value: (f) => WHAT[f.what] },
      { id: "side", label: t("Side"), value: (f) => SIDE[f.side] },
      { id: "from", label: t("Frames"), title: t("From the first to the last frame"), num: true, value: (f) => f.from, cell: (f) => `${int(f.from)}–${int(f.to)}` },
      { id: "worst", label: t("Worst at"), title: t("The frame where it is worst"), num: true, value: (f) => f.worst, cell: (f) => int(f.worst) },
      // Degrees and centimetres stand in one order, the one the rows come in.
      { id: "much", label: t("How much"), title: t("How far the hand is folded, 180° being flat on the forearm, or how deep the arm is under the skin"), num: true, value: (f) => here().length - here().indexOf(f), cell: muchOf },
      { id: "also", label: t("Also in"), title: t("Chains and cut pieces with the same frames"), num: true, value: (f) => f.also.length, cell: (f) => (f.also.length ? tn("{n} clip", "{n} clips", f.also.length) : "") },
    ],
  });
  const root = h(
    "section",
    { class: "mb-5 flex flex-col gap-2", hidden: true, "aria-label": t("Faults"), data: { hook: "faults" } },
    h("div", { class: "flex flex-wrap items-center gap-x-3 gap-y-1 [&>button]:ml-auto [&>button]:w-auto" }, sum, read, ask),
    table.root,
    h("p", { class: "st-soon" }, t("Only the arms are checked. Cloth, hair, the blade and the feet are not looked at here.")),
  );
  /** The list of a check, or none. */
  function put(got: Checked | null) {
    found = got;
    at = -1;
    draw();
  }
  /** The faults of the last check, while its item is on stage. */
  function draw() {
    const places = here();
    sum.textContent = places.length ? said(places.length, new Set(places.map((f) => f.clip)).size) : t("No fault found");
    read.textContent = found ? tn("{n} clip checked", "{n} clips checked", found.clips) : "";
    table.root.hidden = ask.hidden = !places.length;
    table.set(places);
    follow();
  }
  function follow() {
    offWhy(press, why());
    root.hidden = found?.item !== host.item();
  }

  /** The camera close to an arm as it stands. */
  function look(side: 0 | 1) {
    const arms = host.arms();
    if (arms) host.near(armView(arms, side));
    return !!arms;
  }
  /** Hold the clip of row `i` on its worst frame, the camera close to that arm. */
  function go(i: number) {
    const f = here()[i];
    if (!f || !host.go(f.clip, f.worst / fpsOf(clipOf(f.clip))) || !look(f.side)) return false;
    at = i;
    table.redraw();
    return true;
  }
  const group = t("Motion"),
    title = t("Look through every clip for hands folded back at the wrist and arms inside the body");
  commands.add(
    job({
      id: "motion.faults",
      title,
      also: t("Check for faults"),
      group,
      enabled: () => !why(),
      why,
      async run() {
        const got = await check();
        if (!got) return;
        put(got);
        onFound();
        if (!host.shown.peek()) toast(t("Motion checked: {sum}", { sum: sum.textContent! }), { action: { label: t("Open Motion"), run: () => void commands.run("ui.show", "dock:motion") } });
      },
    }),
    { id: "motion.fault", title: t("Go to a place the motion check found"), group, enabled: () => here().length > 0, why: () => t("press Check for faults first"), run: (i) => go(Number(i)) },
  );
  offer("motion.fault", () => here().map((f, i) => ({ args: i, label: t("{clip}, frame {n}: {what}, {side}", { clip: titleOf(clipOf(f.clip)), n: int(f.worst), what: WHAT[f.what], side: SIDE[f.side] }) })));
  const press = button({ variant: "outline", size: "sm", cmd: "motion.faults", attrs: { title } }, icon("search"), t("Check for faults"));
  lockWhileBusy(press);

  return {
    button: press,
    root,
    /** The button and the table follow the item on stage. */
    follow,
    check,
    look,
    go,
    put,
    /** The last check. */
    get found() {
      return found;
    },
  };
}
