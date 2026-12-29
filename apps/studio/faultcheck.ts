// The motion check of the Motion tab (docs/studio/guide.md; docs/planning/studio-next.md, MC1): "Check for faults" poses
// every clip of the item frame by frame, by seeking, and lists where an arm is wrong, the worst first; a row holds its clip
// on the worst frame with the camera close to that arm. What is measured, and why only that, is in
// packages/animation/arms.ts; which places are one fault seen in several clips, in faults.ts; what became of the places
// since the check before, and which the user marked as meant, in faultkept.ts.
// Nothing plays and nothing of it is seen (posed.ts).
import type * as T from "three";
import { armReader, WIDE, type Arms, type What } from "../../packages/animation/arms";
import { armView } from "./closeup";
import { compared, isMeant, last, mean, onMeant, type Checked, type Since } from "./faultkept";
import { faultList, type Fault } from "./faults";
import { t, tn, when } from "./lang";
import { LAST } from "./motions/last";
import { eachPose, framesOf, type PosedHost } from "./posed";
import { fpsOf, type Clip } from "./timeline";
import { toast } from "./toast";
import { onlyLook } from "./project/shared";
import { badge } from "./ui/bits";
import { button, offWhy } from "./ui/button";
import { bind, commands } from "./ui/commands";
import { h } from "./ui/dom";
import { pressed } from "./ui/field";
import { history } from "./ui/history";
import { icon } from "./ui/icons";
import { offer } from "./ui/palette";
import { lockWhileBusy } from "./ui/progress";
import type { Read } from "./ui/store";
import { dataTable, int, measure as unit } from "./ui/table";
import { job, startTask } from "./ui/tasks";
import { checkbox } from "./ui/toggle";

export interface FaultHost extends PosedHost {
  clips(): Clip[];
  /** The clip on the bar. */
  clip(): Clip | null;
  /** That clip is not one of the item's own. */
  borrowed(): boolean;
  arms(): Arms | null;
  /** Hold a clip at `t` seconds. */
  go(clip: string, t: number): boolean;
  /** The camera close to a point, from `round` and `up` (radians), `far` metres away. */
  near(v: { point: T.Vector3; round: number; up: number; far: number }): void;
  /** The tab is on screen. */
  shown: Read<boolean>;
}
type Row = Checked["places"][0];

const WHAT: Record<What, string> = { wrist: t("Hand folded back at the wrist"), inside: t("Arm inside the body") };
const SIDE = [t("Left"), t("Right")];
const SINCE: Record<Since, string> = { new: t("New place"), worse: t("Worse"), better: t("Better") };
const dated = (at: number) => when(at, { dateStyle: "medium", timeStyle: "short" });
const muchOf = ({ what, much }: Fault) => (what === "wrist" ? `${Math.round(much)}°` : unit(much, 1, "cm"));
const said = (places: number, clips: number) => (places === 1 ? t("1 place in 1 clip") : tn("{places} places in 1 clip", "{places} places in {n} clips", clips, { places: int(places) }));

/** `titleOf`: a clip's name as the lists show it; `noClip`: why the item has no clip to look at; `onFound`: the user's check
 *  is over and its list stands. */
export function faultCheck(host: FaultHost, titleOf: (c: Pick<Clip, "name" | "label">) => string, noClip: () => string | undefined, onFound: () => void) {
  /** The last check of the item on the stage, also one from before this page. */
  const found = () => last.of(host.item()),
    here = (): Row[] => found()?.places ?? [],
    meant = (f: Fault) => isMeant(host.item(), f),
    /** Those to look at. */
    open = () => here().filter((f) => !meant(f));
  // The row the clip and the camera last went to, the item the table is of, and whether it has the marked ones too.
  let at: Row | null = null,
    of: string | undefined,
    all = false;
  const clipOf = (name: string) => host.clips().find((c) => c.name === name) ?? { name, dur: 0 };
  const why = () =>
    noClip() ??
    (!host.arms()
      ? t("This item has no arm bones with the names of VRM, VRoid or Mixamo")
      : host.borrowed()
        ? t("Choose one of the item's own clips first")
        : // It grows as it is played, and would begin again.
          host.clip()?.open
          ? t("Choose another clip first: the check would start this one over")
          : undefined);

  /** The faults of every clip, or of those named; null when it was stopped or another item came on stage. */
  async function check(names?: readonly string[]): Promise<Checked | null> {
    const item = host.item(),
      list = host.clips().filter((c) => !c.written?.dead && (names ? names.includes(c.name) : !c.open && c.name !== LAST)),
      { read } = armReader(host.arms()!),
      faults = faultList(),
      task = startTask(t("Check for faults"), list.length);
    let data = new Float32Array(0);
    try {
      const whole = await eachPose(
        host,
        list,
        () => task,
        (c, f) => {
          if (!f) data = new Float32Array(framesOf(c) * WIDE);
          read(data, f * WIDE);
        },
        (c) => {
          faults.add({ clip: c.name, fps: fpsOf(c), data });
          task.step();
        },
      );
      if (!whole) return null;
    } finally {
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
    since = h("p", { class: "m-0 text-sm text-dim empty:hidden", data: { hook: "faults-since" } }),
    marked = button({ variant: "ghost", size: "sm", cmd: "motion.showMeant", attrs: { title: t("Show the places marked as meant too"), "aria-pressed": "false" } }, h("span")),
    ask = button(
      {
        variant: "outline",
        size: "sm",
        cmd: "agent.ask",
        args: {
          get faults() {
            return open();
          },
        },
        attrs: { title: t("Ask an agent about these places, or to repair them") },
      },
      icon("bot"),
      t("Ask an agent"),
    );
  const table = dataTable<Row>({
    id: "faults",
    // The clip's button is as large as its row: a press anywhere on it goes there.
    class: "[&_tbody_:is(td,th)]:align-middle [&_tbody_tr]:relative",
    label: t("Places where an arm is wrong"),
    empty: t("No place where an arm is wrong."),
    current: (f) => f === at,
    columns: [
      {
        id: "clip",
        label: "Clip",
        value: (f) => titleOf(clipOf(f.clip)),
        cell: (f) =>
          button(
            { variant: "bare", cmd: "motion.fault", args: here().indexOf(f), attrs: { class: "ui-mark-go text-left after:absolute after:inset-0", title: goes(f) } },
            h("span", clipOf(f.clip).label ? {} : { translate: "no", lang: "en" }, titleOf(clipOf(f.clip))),
            // Beside the check before this one.
            f.since ? badge(SINCE[f.since], f.since === "better" ? "secondary" : "default") : "",
          ),
      },
      { id: "what", label: t("What is wrong"), value: (f) => WHAT[f.what] },
      { id: "side", label: t("Side"), value: (f) => SIDE[f.side] },
      { id: "from", label: t("Frames"), title: t("From the first to the last frame"), num: true, value: (f) => f.from, cell: (f) => `${int(f.from)}–${int(f.to)}` },
      { id: "worst", label: t("Worst at"), title: t("The frame where it is worst"), num: true, value: (f) => f.worst, cell: (f) => int(f.worst) },
      // Degrees and centimetres stand in one order, the one the rows come in.
      { id: "much", label: t("How much"), title: t("How far the hand is folded, 180° being flat on the forearm, or how deep the arm is under the skin"), num: true, value: (f) => here().length - here().indexOf(f), cell: muchOf },
      { id: "also", label: t("Also in"), title: t("Chains and cut pieces with the same frames"), num: true, value: (f) => f.also.length, cell: (f) => (f.also.length ? tn("{n} clip", "{n} clips", f.also.length) : "") },
      {
        id: "meant",
        label: t("Meant"),
        title: t("Marked as meant: the check leaves it out from then on"),
        value: (f) => +meant(f),
        cell: (f) =>
          bind(
            checkbox({ label: t("Meant: {clip}, frame {n}", { clip: titleOf(clipOf(f.clip)), n: int(f.worst) }), checked: meant(f), disabled: !!onlyLook(), attrs: { title: meant(f) ? t("Tell it as a fault again") : t("It is meant: leave it out from now on") } }).root,
            "motion.meant",
            here().indexOf(f),
          ),
      },
    ],
  });
  const root = h(
    "section",
    { class: "mb-5 flex flex-col gap-2", hidden: true, "aria-label": t("Faults"), data: { hook: "faults" } },
    h("div", { class: "flex flex-wrap items-center gap-x-3 gap-y-1 [&>button]:w-auto" }, sum, read, marked, h("span", { class: "flex-1" }), ask),
    since,
    table.root,
    h("p", { class: "st-soon" }, t("Only the arms are checked. Cloth, hair, the blade and the feet are not looked at here.")),
  );
  /** The list of a check of an item, or none. */
  function put(item: string, got: Parameters<typeof last.put>[1]) {
    last.put(item, got);
    at = null;
    draw();
  }
  /** The places of the last check of the item on the stage. */
  function draw() {
    const got = found(),
      places = open(),
      left = here().length - places.length,
      was = got?.before,
      fresh = places.filter((f) => f.since === "new").length;
    of = host.item();
    root.hidden = !got;
    sum.textContent = places.length ? said(places.length, new Set(places.map((f) => f.clip)).size) : t("No fault found");
    read.textContent = got ? tn("{n} clip checked, {when}", "{n} clips checked, {when}", got.clips, { when: dated(got.at) }) : "";
    since.textContent = !was
      ? ""
      : was.gone || fresh
        ? [
            tn("The time before, {when}: 1 place", "The time before, {when}: {n} places", was.places, { when: dated(was.at) }),
            ...(was.gone ? [tn("1 is gone", "{n} are gone", was.gone)] : []),
            ...(fresh ? [tn("1 is new", "{n} are new", fresh)] : []),
          ].join("; ") + "."
        : t("The same places as the time before, {when}.", { when: dated(was.at) });
    marked.hidden = !left;
    marked.firstElementChild!.textContent = tn("1 marked as meant", "{n} marked as meant", left);
    pressed(marked, all && !!left);
    ask.hidden = !places.length;
    const shown = all ? here() : places;
    table.root.hidden = !shown.length;
    table.set(shown);
    offWhy(press, why());
  }
  function follow() {
    if (of !== host.item()) (at = null), draw();
    else offWhy(press, why());
  }
  onMeant(draw);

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
    at = f;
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
        put(got.item, compared(got, last.of(got.item)));
        onFound();
        if (!host.shown.peek()) toast(t("Motion checked: {sum}", { sum: sum.textContent! }), { action: { label: t("Open Motion"), run: () => void commands.run("ui.show", "dock:motion") } });
      },
    }),
    { id: "motion.fault", title: t("Go to a place the motion check found"), group, enabled: () => here().length > 0, why: () => t("press Check for faults first"), run: (i) => go(Number(i)) },
    {
      id: "motion.meant",
      title: t("Mark a place of the motion check as meant, or as a fault again"),
      group,
      enabled: () => here().length > 0 && !onlyLook(),
      why: () => onlyLook() ?? t("press Check for faults first"),
      run(i) {
        const f = here()[Number(i)];
        if (!f) return false;
        const place = { clip: titleOf(clipOf(f.clip)), n: int(f.worst) },
          step = mean(host.item(), f, (on) => (on ? t("{clip}, frame {n}: meant", place) : t("{clip}, frame {n}: a fault again", place)));
        if (!all && meant(f)) toast(t("Marked as meant: the check leaves it out from now on."), { action: { label: t("Undo"), run: () => history.take(step) } });
      },
    },
    { id: "motion.showMeant", title: t("Show or hide the places marked as meant"), group, enabled: () => here().length > open().length, why: () => t("no place is marked as meant"), run: (on) => ((all = typeof on === "boolean" ? on : !all), draw()) },
  );
  offer("motion.fault", () => here().map((f, i) => ({ f, i })).filter(({ f }) => all || !meant(f)).map(({ f, i }) => ({ args: i, label: t("{clip}, frame {n}: {what}, {side}", { clip: titleOf(clipOf(f.clip)), n: int(f.worst), what: WHAT[f.what], side: SIDE[f.side] }) })));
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
    /** The last check of the item on the stage. */
    get found() {
      return found();
    },
  };
}
