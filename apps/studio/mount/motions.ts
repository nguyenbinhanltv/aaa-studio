// Hoạt ảnh: the motions of a character that the project made or saved (docs/planning/motion-library.md). One is chosen in a
// window (../motions/chooser.ts) and tried on the character; the bar over the picture keeps it or gives the clip before back. The
// card in the Clip tab and the menu of a row say which motion the character stands in, move a row, take one out and correct how
// far the arms hang (../motions/given.ts writes them down).
import { t } from "../lang";
import { chooser } from "../motions/chooser";
import { ARMS_MOST, armsOf, BASES, canMove, give, motionsOf, move, ofFile, onGiven, setArms, standIn, standsIn, takeOff, type Row } from "../motions/given";
import { files, readShelf } from "../motions/shelf";
import { trial, type Before } from "../motions/trying";
import type { ShellHost } from "../project/host";
import { onlyLook } from "../project/shared";
import { toast } from "../toast";
import { button, offWhy } from "../ui/button";
import { fire, type Command } from "../ui/commands";
import { h } from "../ui/dom";
import { numberField, pressed } from "../ui/field";
import { history } from "../ui/history";
import { icon } from "../ui/icons";
import { menuAt } from "../ui/menu";
import { offer } from "../ui/palette";
import { computed, effect, signal } from "../ui/store";
import type { WorkspaceId } from "../workspaces";
import type { Cast } from "./cast";
import type { Shell, Timeline } from "./parts";

export type MotionBench = ReturnType<typeof motionBench>;

export function motionBench(o: {
  sh: Pick<Shell, "ws" | "over">;
  host: Pick<ShellHost, "rate">;
  cast: Pick<Cast, "item" | "own" | "restClip">;
  /** Who is on the stage. */
  onStage(): string;
  tl(): Timeline | null;
  setWorkspace(id: WorkspaceId): void;
}) {
  const { sh, host, cast } = o;
  const group = t("Animation");
  /** The character on the stage, if it takes motions. */
  const taker = () => {
    const s = cast.own();
    return s && "takes" in s && s.takes ? s : null;
  };
  /** All there is. Every character has the base motions, so what it may not have comes first. */
  const all = () => [...(files() ?? []).map((m) => ofFile(m.id, m.name)), ...BASES];
  const has = (id: string) => motionsOf(cast.item.id).some((r) => r.id === id);
  const why = () =>
    onlyLook() ?? (!taker() ? t("only for a character of the Character workshop and for a saved VRM") : !taker()!.ready ? t("the character is not on the stage yet") : undefined);
  const off = { enabled: () => !why(), why };

  // ---- Trying one ---------------------------------------------------------------------------------------------------
  /** The one whose file is on its way. */
  const coming = signal<Row | null>(null);
  const now = (): Before => {
    const tl = o.tl()!,
      n = tl.at();
    return { clip: tl.clip, t: n.name === tl.clip ? n.t : undefined, fps: tl.fps, run: !tl.stopped };
  };
  /** Play it on the character, which has it not. False when something else came meanwhile, or its file did not. */
  async function tryOn(row: Row) {
    const item = cast.item.id,
      who = taker()!,
      missing = all().filter((r) => r.shelf === row.shelf && !has(r.id));
    coming.set(row);
    await who.bring(row.id, !!row.entry);
    if (coming.peek() !== row) return false;
    coming.set(null);
    if (cast.item.id !== item || sh.ws.peek() !== "animation") return false;
    const last = trial.peek();
    trial.set({ item, row, among: missing, before: last?.item === item ? last.before : now() });
    if (o.tl()!.pick(row.id)) return true;
    const lost = who.hidden(row.id)?.written;
    toast(t("Could not play {name}: {why}", { name: row.name, why: lost?.lost ?? lost?.wrong[0] ?? t("it cannot be worked out on these bones") }), { error: true });
    if (last) trial.set(last);
    else end(true);
    return false;
  }
  /** No longer tried. `back`: the clip before comes on again where it was. */
  function end(back: boolean) {
    const was = trial.peek(),
      tl = o.tl();
    coming.set(null);
    if (!was || !tl) return;
    const { clip, t, run } = was.before;
    trial.set(null);
    if (!back || cast.item.id !== was.item) return;
    if (!clip || !tl.pick(clip)) return void tl.pick(cast.restClip(was.item));
    if (t !== undefined) tl.seek(t);
    if (run) tl.stop(false);
  }
  function step(by: -1 | 1) {
    const { row, among } = trial.peek()!,
      next = among[among.findIndex((r) => r.id === row.id) + by];
    return next && tryOn(next);
  }
  const canStep = (by: -1 | 1) => ((x) => !!x && !!x.among[x.among.findIndex((r) => r.id === x.row.id) + by])(trial.peek());
  const tried = () => !!trial.peek();
  const notTried = () => (tried() ? undefined : t("no motion is being tried"));

  const said = h("span", { class: "min-w-0 truncate px-2 text-sm", role: "status" }),
    tool = (cmd: string, label: string) => button({ variant: "outline", size: "sm", cmd }, label),
    prev = tool("clip.tryPrev", t("Previous")),
    next = tool("clip.tryNext", t("Next")),
    keepIt = button({ size: "sm", cmd: "clip.keep", attrs: { title: t("Add it to the character's list") } }, icon("check"), t("Keep")),
    backTo = button({ variant: "outline", size: "sm", cmd: "clip.back", attrs: { title: t("Give the clip before back (Esc)") } }, t("Back", "trying")),
    bar = h(
      "div",
      // The rig's bar has the same corner while something of it is on, and the camera's the other one.
      { class: "sh-rig pointer-events-auto absolute bottom-2 left-2 z-2 flex max-w-[calc(100%-300px)] flex-wrap items-center gap-1 rounded-[19px] border border-solid border-line bg-panel p-1 shadow-float [[data-ui=rig]:not([hidden])~&]:bottom-14", role: "group", "aria-label": t("Trying a motion"), hidden: true, data: { ui: "trying" } },
      said,
      prev,
      next,
      backTo,
      keepIt,
    );
  sh.over(bar);
  effect(() => {
    const is = trial(),
      waits = coming();
    bar.hidden = !is && !waits;
    bar.dataset.motion = is?.row.id ?? "";
    said.textContent = waits ? t("Loading {name}…", { name: waits.name }) : is ? t("Trying: {name}", { name: is.row.name }) : "";
    keepIt.disabled = !is || !!waits;
    prev.disabled = !!waits || !canStep(-1);
    next.disabled = !!waits || !canStep(1);
    prev.hidden = next.hidden = !is || is.among.length < 2;
  });

  // ---- The card and the list ----------------------------------------------------------------------------------------
  /** Something of the character's list is new. */
  const rev = signal(0);
  onGiven(() => rev.set(rev.peek() + 1));
  /** Item and clip, written by each(). */
  const at = signal("|");
  const onBar = (id?: unknown): Row | undefined => {
    const clip = typeof id === "string" ? id : o.tl()?.clip;
    return taker() ? motionsOf(cast.item.id).find((r) => r.id === clip) : undefined;
  };
  const notOne = () => why() ?? (onBar() ? undefined : t("choose one of the character's motions first"));
  const ofRow = { group, enabled: () => !why(), why: notOne };
  const stands = (id: string) => standsIn(cast.item.id)[0] === id;
  const nameOf = (r: Row) => files.peek()?.find((m) => m.id === r.id)?.name ?? r.name;

  const add = button({ variant: "outline", size: "sm", cmd: "clip.add", attrs: { class: "my-1 w-full flex-none", hidden: true } }, icon("plus"), t("Add a motion", "clip"));
  const useAs = button({ variant: "outline", size: "sm", cmd: "clip.useAs", attrs: { title: t("The character opens in this motion, on every page of the project") } }, t("Use as the way to stand")),
    up = tool("clip.up", t("Move up")),
    down = tool("clip.down", t("Move down")),
    out = button({ variant: "outline", size: "sm", cmd: "clip.takeOut" }, icon("trash"), t("Take out")),
    row = h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto" }, useAs, up, down, out);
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
    reset: { label: t("Back to the measured value"), cmd: "clip.arms", changed: () => armsOf(cast.item.id) !== undefined, to: () => measured },
    onInput: (v) => void fire("clip.arms", v),
    onCommit: () => history.seal(),
  });
  const card = h("section", { class: "flex flex-col gap-2 pt-2", hidden: true, data: { ui: "clip-motion" } }, row, arms.root);
  const seen = computed(() => `${at()}|${rev()}|${trial()?.row.id ?? ""}|${files()?.length}`);
  effect(() => {
    void seen();
    const who = taker(),
      is = who?.arms(),
      r = onBar(),
      look = onlyLook();
    add.hidden = !who;
    offWhy(add, look);
    card.hidden = !is && !r;
    row.hidden = !r;
    arms.root.hidden = !is;
    if (is) {
      measured = is.measured;
      arms.set(is.now);
      arms.slider.toggleAttribute("disabled", !!look);
      arms.number.disabled = !!look;
    }
    if (!r) return;
    pressed(useAs, stands(r.id));
    for (const b of [useAs, out]) offWhy(b, look);
    offWhy(up, look ?? (!canMove(cast.item.id, r.id, -1) && t("It is the first of its group")));
    offWhy(down, look ?? (!canMove(cast.item.id, r.id, 1) && t("It is the last of its group")));
    out.hidden = r.shelf === "base";
  });

  const list: Command[] = [
    {
      id: "clip.add",
      title: t("Add a motion", "clip"),
      group,
      also: t("motion library, base motions, VRMA"),
      ...off,
      async run(id) {
        if (sh.ws.peek() !== "animation") o.setWorkspace("animation");
        if (typeof id !== "string") return void chooser({ who: cast.item.name, rows: all, has, pick: (to) => void fire("clip.add", to) });
        if (!files.peek() && !BASES.some((r) => r.id === id)) await readShelf();
        const row = all().find((r) => r.id === id);
        if (!row) return false;
        if (!has(id)) return tryOn(row);
        end(false);
        return o.tl()!.pick(id);
      },
    },
    {
      id: "clip.keep",
      title: t("Keep the motion being tried"),
      group,
      enabled: () => tried() && !coming.peek(),
      why: notTried,
      run() {
        const { item, row } = trial.peek()!;
        give(item, row, { label: t("Add {name} to the list", { name: row.name }) });
        end(false);
        o.tl()!.refresh(true);
      },
    },
    { id: "clip.back", title: t("Give the motion being tried back"), group, enabled: () => tried() || !!coming.peek(), why: notTried, run: () => end(tried()) },
    { id: "clip.tryPrev", title: t("Try the previous motion"), group, enabled: () => canStep(-1), why: notTried, run: () => step(-1) },
    { id: "clip.tryNext", title: t("Try the next motion"), group, enabled: () => canStep(1), why: notTried, run: () => step(1) },
    {
      id: "clip.useAs",
      title: t("Use the motion as the way to stand"),
      ...ofRow,
      run(id) {
        const r = onBar(id);
        if (!r) return false;
        // Pressed once more, the library's own way to stand is back.
        const to = stands(r.id) ? BASES.find((b) => b.entry!.as === "stand")! : r;
        if (!stands(to.id)) standIn(cast.item.id, to, { label: t("{name} is the way to stand", { name: nameOf(to) }) });
        return true;
      },
    },
    ...([["clip.up", t("Move the motion up in the list"), -1], ["clip.down", t("Move the motion down in the list"), 1]] as const).map(
      ([id, title, by]): Command => ({
        id,
        title,
        ...ofRow,
        run(which) {
          const r = onBar(which);
          return !!r && move(cast.item.id, r.id, by, { label: t("Move {name}", { name: nameOf(r) }) });
        },
      }),
    ),
    {
      id: "clip.takeOut",
      title: t("Take the motion out of the list"),
      ...ofRow,
      run(id) {
        const r = onBar(id);
        if (!r || r.shelf === "base") return false;
        const made = takeOff(cast.item.id, r.id, { label: t("Take out {name}", { name: nameOf(r) }) });
        toast(t("{name} is out of the list", { name: nameOf(r) }), { action: { label: t("Undo"), run: () => void history.take(made) } });
        return true;
      },
    },
    {
      id: "clip.arms",
      title: t("How far the arms hang from the body, in cm (without a number: as measured)"),
      group,
      ...off,
      run(cm) {
        const to = cm === undefined ? undefined : Number(cm);
        if (to !== undefined && !(to >= 0 && to <= ARMS_MOST)) return false;
        const item = cast.item.id;
        if (to !== armsOf(item)) setArms(item, to, { label: t("Arms off the body"), mergeKey: `arms ${item}` });
        return true;
      },
    },
  ];
  offer("clip.add", () => (taker() ? all().filter((r) => !has(r.id)).map((r) => ({ args: r.id, label: nameOf(r) })) : []));

  /** A right click, or the menu key, on a row of the clip list. */
  function menu(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-clip]"),
      r = b && onBar(b.dataset.clip);
    if (!r) return;
    e.preventDefault();
    const box = b.getBoundingClientRect(),
      by = (cmd: string) => () => void fire(cmd, r.id),
      look = onlyLook(),
      { item } = cast;
    menuAt(
      e.clientX || box.left + 8,
      e.clientY || box.bottom,
      [
        { id: "useAs", label: t("Use as the way to stand"), checked: stands(r.id), why: look, onSelect: by("clip.useAs") },
        { id: "up", label: t("Move up"), why: look, disabled: !canMove(item.id, r.id, -1), onSelect: by("clip.up") },
        { id: "down", label: t("Move down"), why: look, disabled: !canMove(item.id, r.id, 1), onSelect: by("clip.down") },
        ...(r.shelf === "base" ? [] : (["separator", { id: "takeOut", label: t("Take out"), why: look, destructive: true, onSelect: by("clip.takeOut") }] as const)),
      ],
      nameOf(r),
      b,
    );
  }

  // The shelf's names, once somebody looks at a character that may have a motion of it.
  effect(() => {
    if (sh.ws() !== "animation" || !o.onStage() || files.peek() || !taker()) return;
    // The window tells why it cannot be read.
    readShelf().catch((e) => console.info("motion files:", (e as Error).message));
  });

  return {
    commands: list,
    /** Under the search of the clip list. */
    add,
    /** In the Clip tab, under the clip's name. */
    card,
    menu,
    /** One that the project gave the character, which can be taken out. */
    given: (id: string) => onBar(id)?.shelf === "project",
    /** The place a link or a saved view names while something is tried: the one before. */
    before: () => (trial.peek()?.item === cast.item.id ? trial.peek()!.before : null),
    /** Another workspace opens. */
    leave() {
      if (!trial.peek()) return;
      // The workshop and the fight hold the clock.
      const rate = host.rate();
      end(true);
      if (!rate) host.rate(0);
    },
    /** Each frame: another item, or another clip on the bar, ends the trial. */
    each() {
      const clip = o.tl()?.clip ?? "",
        key = `${cast.item.id}|${clip}|${!!taker()?.ready}`,
        is = trial.peek();
      if (is && (is.item !== cast.item.id || is.row.id !== clip)) end(false);
      if (key !== at.peek()) at.set(key);
    },
  };
}
