// Hoạt ảnh and Thư viện động tác: the motions of a character that the project made or saved (docs/planning/motion-library.md). One is chosen in a
// window (../motions/chooser.ts) or on the library's page (./motionpage.ts), or comes from another character (../motions/give.ts) or from a
// file (../motions/opening.ts), and is tried on the character; the bar over the picture keeps it or gives the clip before back. The card in the Clip tab and the menu of a row say which motion the character
// stands in, move a row, take one out and correct how far the arms hang (../motions/given.ts writes them down).
import type { AudioCapability } from "../../../packages/project-api/audio";
import { named } from "../../../packages/project-api/words";
import { t, tn } from "../lang";
import { editTools } from "../editing/open";
import { armsField } from "../motions/armsfield";
import { askCredit, type Credit } from "../motions/asking";
import { chooser } from "../motions/chooser";
import { asNow, BASES, canMove, entryOf, give, motionsOf, move, ofFile, ownOnes, POSES, SETS, standIn, standsIn, SWORDPLAY, takeOff, type Row } from "../motions/given";
import { motionPassing } from "../motions/give";
import { heldOf, isHeld, letGo } from "../motions/held";
import { LAST, lastShows } from "../motions/last";
import { opened, openFiles, picker, wasKept } from "../motions/opening";
import { files, readShelf, shelve } from "../motions/shelf";
import { savedSides, type Eye } from "../motions/sides";
import { listed, owned, trial, type Before, type From } from "../motions/trying";
import type { ShellHost } from "../project/host";
import { onlyLook } from "../project/shared";
import type { subjects } from "../subject";
import { toast } from "../toast";
import { button, offWhy } from "../ui/button";
import { fire, type Command } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed } from "../ui/field";
import { history } from "../ui/history";
import { icon } from "../ui/icons";
import { menuAt } from "../ui/menu";
import { computed, effect, signal, type Read } from "../ui/store";
import { measure } from "../ui/table";
import { FIGURE_ITEM, STAGE_ITEM, type WorkspaceId } from "../workspaces";
import type { Cast } from "./cast";
import type { Item, Shell, Timeline } from "./parts";
import type { Control } from "./take";

export type MotionBench = ReturnType<typeof motionBench>;
/** A planted foot may slide so far in a motion that is not of the library, mm. */
const SLIDES = 20;

export function motionBench(o: {
  audio?: AudioCapability;
  effects: boolean;
  sh: Pick<Shell, "ws" | "over" | "stage">;
  host: Pick<ShellHost, "rate" | "enemy" | "hero" | "canvas">;
  cast: Cast;
  playback: ReturnType<typeof subjects>;
  /** Who is on the stage. */
  onStage(): string;
  tl(): Timeline | null;
  setWorkspace(id: WorkspaceId): void;
  /** It comes on the stage. */
  pick(it: Item | undefined): Promise<void>;
  hush(on: boolean): void;
  cam: Eye;
  stage: { book: { kit: { lines(on: boolean): void } } };
  /** A copy of the next frame drawn, without the panels over it. */
  picture(): Promise<HTMLCanvasElement>;
  /** What was tried on the library's page is given back: its cards show again. */
  grid(): void;
  /** Playing a set with keys and mouse (./take.ts). */
  control: Pick<Control, "button" | "setOf">;
}) {
  const { sh, host, cast } = o;
  /** Where a motion is tried. */
  const here = () => ["animation", "motions"].includes(sh.ws.peek());
  const group = t("Animation");
  /** The character on the stage, if it takes motions. */
  const taker = () => {
    const s = cast.own();
    return s && "takes" in s && s.takes ? s : null;
  };
  /** All there is. Every character has the base motions, so what it may not have comes first. */
  const all = () => [...opened(), ...ownOnes(cast.item.id), ...(files() ?? []).map((m) => ofFile(m.id, m.name)), ...POSES, ...SETS, ...SWORDPLAY, ...BASES];
  const has = (id: string) => motionsOf(cast.item.id).some((r) => r.id === id);
  const why = () =>
    onlyLook() ?? (!taker() ? t("only for a character of the Character workshop and for a saved VRM") : !taker()!.ready ? t("the character is not on the stage yet") : undefined);
  const off = { enabled: () => !why(), why };
  /** Nobody is there: the grey figure stands in. */
  const empty = () => cast.item.id === STAGE_ITEM;
  const figure = () => o.pick(cast.find(FIGURE_ITEM)).catch(() => {}).then(() => cast.standing(cast.item)).then(() => cast.item.id === FIGURE_ITEM && !!taker()?.ready);
  const whyAdd = () => (empty() ? onlyLook() : why()),
    offAdd = { enabled: () => !whyAdd(), why: whyAdd },
    /** On the library's page the grey figure is there for everybody else too. */
    whyOpen = () => (sh.ws.peek() === "motions" ? onlyLook() : whyAdd());
  async function somebody() {
    return !empty() || figure();
  }

  // ---- Trying one ---------------------------------------------------------------------------------------------------
  /** The one whose file is on its way, here or to the shelf. */
  const coming = signal<Row | null>(null),
    keeping = signal(false),
    /** The files that are being opened, by name. */
    opening = signal("");
  const now = (): Before => {
    const tl = o.tl()!,
      n = tl.at();
    return { clip: tl.clip, t: n.name === tl.clip ? n.t : undefined, fps: tl.fps, run: !tl.stopped };
  };
  /** Play it on the character. `among`: what Previous and Next go through; without it, what of its shelf the character has not. False
   *  when something else came meanwhile, or its file did not. */
  async function tryOn(row: Row, from?: From, among: readonly Row[] = from ? [row] : all().filter((r) => r.shelf === row.shelf && !has(r.id))) {
    const item = cast.item.id,
      who = taker()!;
    coming.set(row);
    await who.bring(row.id, !!(row.entry ?? row.moveset));
    if (coming.peek() !== row) return false;
    coming.set(null);
    if (cast.item.id !== item || !here()) return false;
    const last = trial.peek(),
      mine = last?.item === item;
    trial.set({ item, row, among, before: mine ? last.before : now(), from: from ?? (mine ? last.from : undefined) });
    if (o.tl()!.pick(row.id)) return true;
    const lost = who.hidden(row.id)?.written;
    toast(lost?.broken ? t("This motion could not be read.") : t("Could not play {name}: {why}", { name: row.name, why: lost?.lost ?? lost?.wrong[0] ?? t("it cannot be worked out on these bones") }), { error: true });
    if (last) trial.set(last);
    else end(true);
    return false;
  }
  /** Whom the grey figure stands in for, until the motion on its way to it is tried. */
  let instead: From | undefined;
  /** Who does it: who stands there, or the grey figure for nobody and for who takes no motion. False when it was given up meanwhile, or
   *  another character came. */
  async function doer(wanted: () => boolean) {
    let it: Item;
    do await cast.standing((it = cast.item));
    while (cast.item !== it && cast.item.id === FIGURE_ITEM);
    if (!wanted() || cast.item !== it || !here()) return false;
    if (it.id !== FIGURE_ITEM) instead = undefined;
    if (taker()?.ready) return true;
    if (!empty()) instead = { item: it.id, ...now() };
    return (await figure()) && here() && wanted();
  }
  /** Nothing came of it: who stood there before is back, and on the library's page the cards. */
  async function giveUp() {
    const from = instead;
    instead = undefined;
    if (trial.peek()) return;
    if (sh.ws.peek() === "motions") o.grid();
    if (from && cast.item.id === FIGURE_ITEM) await home(from);
  }
  /** From the library's page or by its name, wherever one is: who stands on the stage does it, whether it has it or not. The page steps
   *  back for it. */
  async function tryHere(id: string, among?: readonly string[]) {
    if (!files.peek() && !all().some((r) => r.id === id)) await readShelf().catch(() => {});
    const rows = new Map(all().map((r) => [r.id, r])),
      row = rows.get(id);
    if (!row) return false;
    if (!here()) o.setWorkspace("motions");
    const page = sh.ws.peek() === "motions";
    if (page) sh.stage(true);
    // On its way from here on: Back and Esc call it off.
    coming.set(row);
    const ready = await doer(() => coming.peek() === row),
      from = instead;
    // In Hoạt ảnh one of the list plays from there.
    if (!page && ready && !from && has(id)) return end(false), o.tl()!.pick(id);
    const done = ready && (await tryOn(row, from, among?.flatMap((x) => rows.get(x) ?? [])));
    if (coming.peek() === row) coming.set(null);
    // Another card was pressed meanwhile: that one goes on from here.
    if (coming.peek()) return false;
    if (!done) return await giveUp(), false;
    instead = undefined;
    if (from) toast(t("{name} takes no motions, so the grey figure shows this one", { name: cast.find(from.item)?.name ?? "" }));
    return true;
  }
  /** Another character comes on the stage and tries it. Where it cannot, the one before is back. */
  async function tryThere(to: string, row: Row, from: From) {
    if (sh.ws.peek() !== "animation") o.setWorkspace("animation");
    await o.pick(cast.find(to)).catch(() => {});
    await cast.standing(cast.item);
    // A model that did not open said so, and the user may have gone elsewhere meanwhile.
    if (cast.item.id !== to) return false;
    if (taker()?.ready) {
      if (has(row.id)) return o.tl()!.pick(row.id);
      if (await tryOn(row, from)) return true;
      if (coming.peek() || trial.peek()) return false;
    } else toast(t("{name} cannot take a motion: its skeleton is not a person's", { name: cast.item.name }), { error: true });
    if (cast.item.id === to) await home(from);
    return false;
  }
  const editor = editTools({
    audio: o.audio, effects: o.effects,
    item: () => cast.item.id, stand: taker, tl: o.tl, active: () => sh.ws.peek() === "animation",
    now, over: (e) => sh.over(e), eye: o.cam, canvas: host.canvas, finished: (back) => end(!!back),
  });
  /** A clip as it was on the bar. */
  function putBack({ clip, t, run }: Omit<Before, "fps">) {
    const tl = o.tl()!;
    if (!clip || !tl.pick(clip)) return void tl.pick(cast.restClip(cast.item.id));
    if (t !== undefined) tl.seek(t);
    if (run) tl.stop(false);
  }
  async function home(from: From) {
    await o.pick(cast.find(from.item)).catch(() => {});
    await cast.standing(cast.item);
    if (cast.item.id === from.item) putBack(from);
  }
  /** No longer tried. `back`: the clip before comes on again where it was. */
  function end(back: boolean) {
    const was = trial.peek(),
      tl = o.tl();
    coming.set(null);
    if (!was || !tl) return;
    trial.set(null);
    if (back && cast.item.id === was.item) putBack(was.before);
    if (was.row.edit) {
      editor.close();
      const stand = cast.own(cast.find(was.item));
      if (stand && "follow" in stand) stand.follow();
      tl.refresh(true);
      return;
    }
    if (!isHeld(was.row.id)) return;
    const it = heldOf(was.row.id);
    // A clip of an opened file is there to be tried again.
    if (!it?.own || it.kept) {
      letGo(was.row.id);
      wasKept(was.row.id);
    }
    const who = cast.own(cast.find(was.item));
    if (who && "follow" in who) who.follow();
  }
  /** Back: also to the character it was taken from. */
  function back() {
    const from = trial.peek()?.from;
    end(tried());
    if (sh.ws.peek() === "motions") o.grid();
    return from && home(from);
  }
  // ---- From a file --------------------------------------------------------------------------------------------------
  let choosing: ReturnType<typeof chooser> | undefined;
  const choose = (file?: string) => (choosing = chooser({ who: cast.item.name, rows: file ? opened : all, file, has, pick: (to) => void (sh.ws.peek() === "motions" ? fire("motions.try", { id: to, among: opened.peek().map((r) => r.id) }) : fire("clip.add", to)) }));
  /** One clip is tried at once, of several one is chosen first. */
  async function fromFiles(list: readonly File[]) {
    if (!here()) o.setWorkspace("animation");
    const page = sh.ws.peek() === "motions";
    if (page) sh.stage(true);
    if (!(await (page ? doer(() => true) : somebody()))) return page && (await giveUp()), false;
    const { id: item } = cast.item,
      name = list.length > 1 ? tn("{n} file", "{n} files", list.length) : list[0].name;
    choosing?.close();
    opening.set(name);
    const refused = await openFiles(list).finally(() => opening.set(""));
    for (const { file, why } of refused) toast(t("{file} was not opened: {why}", { file, why }), { error: true });
    if (refused.length === list.length || cast.item.id !== item || !here()) return page && (await giveUp()), false;
    const [one, ...more] = opened.peek();
    if (!more.length) return page ? tryHere(one.id) : tryOn(one);
    choose(name);
    return true;
  }
  const box = picker((list) => void fire("clip.open", list));

  /** Keep, where a file does not say itself who made it: that is asked first. */
  function ask() {
    const { row } = trial.peek()!,
      it = heldOf(row.id);
    if (!it?.own || it.kept || (it.own.author && it.own.source && it.own.licence)) return keep();
    askCredit({ motion: row.name, now: it.rights, own: it.own, keep: (said) => void fire("clip.keep", said) });
  }
  async function keep(said?: Credit) {
    const is = trial.peek()!,
      { item, name } = { item: is.item, name: is.row.name };
    let { row } = is;
    if (isHeld(row.id)) {
      keeping.set(true);
      try {
        row = await shelve(row, said);
        const who = cast.own(cast.find(item));
        if (who && "bring" in who) await who.bring(row.id, false);
      } catch (e) {
        toast(t("{name} could not be kept: {why}", { name, why: (e as Error).message }), { error: true });
        return false;
      } finally {
        keeping.set(false);
      }
    }
    give(item, asNow(item, row), { label: t("Add {name} to the list", { name }) });
    // Something else may be on the bar by now: it stays there, and the motion is in the list.
    if (trial.peek() !== is) return true;
    const { t: at } = o.tl()!.at(),
      ran = !o.tl()!.stopped;
    end(false);
    o.tl()!.refresh(true);
    if (row !== is.row) putBack({ clip: row.id, t: at, run: ran });
    return true;
  }
  function step(by: -1 | 1) {
    const { row, among } = trial.peek()!,
      next = among[among.findIndex((r) => r.id === row.id) + by];
    return next && tryOn(next, undefined, among);
  }
  const canStep = (by: -1 | 1) => ((x) => !!x && !!x.among[x.among.findIndex((r) => r.id === x.row.id) + by])(trial.peek());
  const tried = () => !!trial.peek();
  const notTried = () => (tried() ? undefined : t("no motion is being tried"));

  /** How far the feet slide in what is tried, here and in the original, mm: "<here>|<there>". */
  const slides = signal("");
  const said = h("span", { class: "min-w-0 truncate text-sm", role: "status" }),
    feet = h("span", { class: "flex items-center gap-1 text-xs text-dim data-[far=true]:text-[var(--st-warn)] [&[hidden]]:hidden", data: { hook: "trying-feet" }, hidden: true }),
    tool = (cmd: string, label: string) => button({ variant: "outline", size: "sm", cmd }, label),
    prev = tool("clip.tryPrev", t("Previous")),
    next = tool("clip.tryNext", t("Next")),
    keepWord = h("span", {}, t("Keep")),
    keepIt = button({ size: "sm", cmd: "clip.keep", attrs: { title: t("Add it to the character's list") } }, icon("check"), keepWord),
    kept = h("span", { class: "flex items-center gap-1 px-2 text-xs text-dim [&[hidden]]:hidden", hidden: true, data: { hook: "trying-kept" } }, icon("check"), t("In the list")),
    playIt = o.control.button(),
    backTo = button({ variant: "outline", size: "sm", cmd: "clip.back", attrs: { title: t("Give the clip before back (Esc)") } }, t("Back", "trying")),
    bar = h(
      "div",
      // The rig's bar has the same corner while something of it is on, and the camera's the other one.
      { class: "sh-rig pointer-events-auto absolute bottom-2 left-2 z-2 flex max-w-[calc(100%-300px)] flex-wrap items-center gap-1 rounded-[19px] border border-solid border-line bg-panel p-1 shadow-float [[data-ui=rig]:not([hidden])~&]:bottom-14", role: "group", "aria-label": t("Trying a motion"), hidden: true, data: { ui: "trying" } },
      h("div", { class: "flex min-w-0 flex-col px-2" }, said, feet),
      h("div", { class: "flex flex-wrap gap-1" }, prev, next, playIt, backTo, keepIt, kept),
      box,
    );
  sh.over(bar);
  effect(() => {
    void listed();
    const is = trial(),
      waits = coming(),
      keeps = keeping(),
      opens = opening();
    bar.hidden = !is && !waits && !opens;
    bar.dataset.motion = is?.row.id ?? "";
    said.textContent = keeps ? t("Keeping {name}…", { name: is!.row.name }) : opens ? t("Opening {file}…", { file: opens }) : waits ? t("Loading {name}…", { name: waits.name }) : is ? t("Trying: {name}", { name: is.row.name }) : "";
    keepWord.textContent = is?.row.moveset ? t("Keep the set") : t("Keep");
    keepIt.disabled = !is || !!waits || keeps || !!opens;
    keepIt.hidden = !(kept.hidden = !owned());
    backTo.disabled = keeps || (!is && !waits);
    prev.disabled = !!waits || !canStep(-1);
    next.disabled = !!waits || !canStep(1);
    prev.hidden = next.hidden = !is || is.among.length < 2;
    playIt.hidden = !is || !!waits || !o.control.setOf(is.row.id);
  });
  effect(() => {
    const [here, there] = slides().split("|").map(Number),
      mm = (x: number) => measure(x, 0, "mm");
    feet.hidden = there === undefined;
    if (feet.hidden) return;
    feet.dataset.far = String(here > SLIDES);
    feet.replaceChildren(...(here > SLIDES ? [icon("alert")] : []), t("A foot slides {here}, in the original {there}", { here: mm(here), there: mm(there) }));
  });

  const notSeen = () => {
    const who = cast.own();
    return empty() || (who && !who.ready) ? t("the character is not on the stage yet") : undefined;
  };
  const pass = motionPassing({ host, cast, playback: o.playback, tl: o.tl, hush: o.hush, now, tryOn: tryThere });

  // ---- The card and the list ----------------------------------------------------------------------------------------
  /** Item, clip and what is wrong with it there, written by each(). */
  const at = signal("|");
  const onBar = (id?: unknown): Row | undefined => {
    const clip = typeof id === "string" ? id : o.tl()?.clip;
    return taker() ? motionsOf(cast.item.id).find((r) => r.id === clip) : undefined;
  };
  const notOne = () => why() ?? (onBar() ? undefined : t("choose one of the character's motions first"));
  const ofRow = { group, enabled: () => !why(), why: notOne };
  const stands = (id: string) => standsIn(cast.item.id)[0] === id;
  const nameOf = (r: Row) => files.peek()?.find((m) => m.id === r.id)?.name ?? r.name;
  /** Why one is not moved or taken out by itself. */
  const comesWith = (r: Row) => ((set) => set && t("It comes with the set {name}", { name: set.name }))(SETS.find((s) => s.id === r.set));
  /** Nobody stands in a chain of blows, but in the stance of its set. */
  const noStand = ({ moveset }: Row) => (moveset ? t("a whole set cannot be the way to stand: use {name}", { name: named(entryOf(moveset.stance)!.name) }) : undefined);

  const add = button({ variant: "outline", size: "sm", cmd: "clip.add", attrs: { class: "my-1 w-full flex-none", hidden: true } }, icon("plus"), t("Add a motion", "clip"));
  const useAs = button({ variant: "outline", size: "sm", cmd: "clip.useAs", attrs: { title: t("The character opens in this motion, on every page of the project") } }, t("Use as the way to stand")),
    up = tool("clip.up", t("Move up")),
    down = tool("clip.down", t("Move down")),
    out = button({ variant: "outline", size: "sm", cmd: "clip.takeOut" }, icon("trash"), t("Take out")),
    row = h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto" }, useAs, up, down, out),
    play = o.control.button(),
    playRow = h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto [&[hidden]]:hidden" }, play),
    lastSays = h("p", { class: "m-0 text-sm text-dim [&[hidden]]:hidden", data: { hook: "last-run" } }, t("It is kept until this page is closed. Save it as a file to keep it."));
  const arms = armsField({ item: () => cast.item.id, off: { group, ...off } });
  const ordinary = h("div", { class: "flex flex-col gap-2 [&[hidden]]:hidden" }, playRow, lastSays, row, pass.row, arms.root);
  const card = h("section", { class: "flex flex-col gap-2 pt-2", hidden: true, data: { ui: "clip-motion" } }, editor.root, ordinary);
  const seen = computed(() => `${at()}|${listed()}|${trial()?.row.id ?? ""}|${files()?.length}`);
  effect(() => {
    void seen();
    void sh.ws();
    ordinary.hidden = editor.editing();
    editor.draw();
    const who = taker(),
      is = who?.arms(),
      r = onBar(),
      look = onlyLook();
    add.hidden = !who;
    offWhy(add, look);
    pass.row.hidden = !pass.draw();
    const clip = o.tl()?.clip ?? undefined;
    // While one is tried the bar over the picture has the button.
    playRow.hidden = !who || !!trial.peek() || !o.control.setOf(clip);
    lastSays.hidden = clip !== LAST;
    card.hidden = !is && !r && pass.row.hidden && playRow.hidden;
    row.hidden = !r;
    arms.draw(is, !!look);
    if (!r) return;
    pressed(useAs, stands(r.id));
    const fixed = look ?? comesWith(r);
    offWhy(useAs, look ?? noStand(r));
    offWhy(out, fixed);
    offWhy(up, fixed ?? (!canMove(cast.item.id, r.id, -1) && t("It is the first of its group")));
    offWhy(down, fixed ?? (!canMove(cast.item.id, r.id, 1) && t("It is the last of its group")));
    out.hidden = r.shelf === "base";
  });

  const list: Command[] = [
    ...editor.commands,
    {
      id: "clip.add",
      title: t("Add a motion", "clip"),
      group,
      also: t("motion library, poses, base motions, VRMA"),
      ...offAdd,
      async run(id) {
        if (sh.ws.peek() !== "animation") o.setWorkspace("animation");
        if (!(await somebody())) return false;
        if (typeof id !== "string") return void choose();
        if (!files.peek() && !isHeld(id) && !all().some((r) => r.id === id)) await readShelf();
        const row = all().find((r) => r.id === id);
        if (!row) return false;
        if (!has(id)) return tryOn(row);
        end(false);
        return o.tl()!.pick(id);
      },
    },
    {
      id: "motions.try",
      title: t("Try a motion on who stands on the stage"),
      group: t("Motion library"),
      enabled: () => !onlyLook(),
      why: onlyLook,
      run(a) {
        const { id, among } = (typeof a === "string" ? { id: a } : (a ?? {})) as { id?: string; among?: readonly string[] };
        return typeof id === "string" && tryHere(id, among);
      },
    },
    {
      id: "clip.open",
      title: t("Try a motion from a file on this computer"),
      group,
      also: t("import, VRMA, FBX, GLB"),
      enabled: () => !whyOpen(),
      why: whyOpen,
      run: (list) => (Array.isArray(list) ? fromFiles(list as File[]) : box.click()),
    },
    {
      id: "clip.keep",
      title: t("Keep the motion being tried"),
      group,
      enabled: () => tried() && !owned() && !coming.peek() && !keeping.peek() && !opening.peek(),
      why: () => notTried() ?? (owned() ? t("it is in the character's list already") : undefined),
      run: (said) => trial.peek()?.row.edit ? editor.keep() : (said && typeof said === "object" ? keep(said as Credit) : ask()),
    },
    { id: "clip.back", title: t("Give the motion being tried back"), group, enabled: () => (tried() || !!coming.peek()) && !keeping.peek(), why: notTried, run: back },
    ...pass.commands,
    {
      id: "clip.sides",
      title: t("Save a picture from three sides"),
      group,
      also: t("reference sheet, model sheet, front, side"),
      enabled: () => !notSeen(),
      why: notSeen,
      run: () => savedSides({ eye: o.cam, tl: o.tl()!, floor: o.stage.book.kit, picture: o.picture }, [cast.item.name, ((c) => c && pass.nameOf(c))(pass.clipOf())]),
    },
    { id: "clip.tryPrev", title: t("Try the previous motion"), group, enabled: () => canStep(-1), why: notTried, run: () => step(-1) },
    { id: "clip.tryNext", title: t("Try the next motion"), group, enabled: () => canStep(1), why: notTried, run: () => step(1) },
    {
      id: "clip.useAs",
      title: t("Use the motion as the way to stand"),
      ...ofRow,
      run(id) {
        const r = onBar(id);
        if (!r || noStand(r)) return false;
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
        if (!r || r.shelf === "base" || comesWith(r)) return false;
        const made = takeOff(cast.item.id, r.id, { label: t("Take out {name}", { name: nameOf(r) }) });
        toast(t("{name} is out of the list", { name: nameOf(r) }), { action: { label: t("Undo"), run: () => void history.take(made) } });
        return true;
      },
    },
    arms.command,
  ];

  /** A right click, or the menu key, on a row of the clip list. */
  function menu(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-clip]"),
      r = b && onBar(b.dataset.clip),
      c = b && pass.clipOf(b.dataset.clip);
    if (!b || !c) return;
    e.preventDefault();
    const box = b.getBoundingClientRect(),
      by = (cmd: string) => () => void fire(cmd, c.name),
      look = onlyLook(),
      fixed = look ?? (r ? comesWith(r) : undefined),
      { item } = cast;
    menuAt(
      e.clientX || box.left + 8,
      e.clientY || box.bottom,
      [
        ...(r
          ? ([
              { id: "useAs", label: t("Use as the way to stand"), checked: stands(r.id), why: look ?? noStand(r), onSelect: by("clip.useAs") },
              { id: "up", label: t("Move up"), why: fixed, disabled: !canMove(item.id, r.id, -1), onSelect: by("clip.up") },
              { id: "down", label: t("Move down"), why: fixed, disabled: !canMove(item.id, r.id, 1), onSelect: by("clip.down") },
              "separator",
            ] as const)
          : []),
        { id: "give", label: t("Give to another character…"), why: pass.notGiven(c), onSelect: () => void fire("clip.give", { clip: c.name }) },
        { id: "saveFile", label: t("Save as a file"), why: pass.stays(c), onSelect: by("clip.saveFile") },
        ...(r && r.shelf !== "base" ? (["separator", { id: "takeOut", label: t("Take out"), why: fixed, destructive: true, onSelect: by("clip.takeOut") }] as const) : []),
      ],
      r ? nameOf(r) : pass.nameOf(c),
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
    editLanes: editor.lanes,
    all,
    has,
    nameOf,
    comesWith,
    noStand,
    /** Who stands there, what plays, the character's list or the project's files: something of it is new. */
    seen,
    /** Who stands there takes motions. */
    takes: () => !!taker(),
    /** How long it is on who stands there, the first rule of the library it breaks on that body, whether nobody can read it, and which
     *  sword is in its hand. Of a text of the project that is known before anybody tries it. */
    says(id: string) {
      const who = taker(),
        its = ownOnes(cast.item.id).find((r) => r.id === id),
        c = pass.toSave(id) ?? (its && who?.saysOf(its));
      return { dur: c?.dur, wrong: c?.written?.wrong[0], broken: c?.written?.broken, sword: who && o.tl()?.at().name === id ? who.sword() : null };
    },
    /** The button that gives the keys to who stands there. */
    control: o.control.button,
    /** One comes in to be tried. */
    coming: coming as Read<Row | null>,
    /** Under the search of the clip list. */
    add,
    /** In the Clip tab, under the clip's name. */
    card,
    menu,
    /** One that the project gave the character, which can be taken out. */
    given: (id: string) => (onBar(id)?.shelf ?? "base") !== "base",
    /** The place a link or a saved view names while something is tried: the one before. */
    before: () => (trial.peek()?.item === cast.item.id ? trial.peek()!.before : null),
    /** Another workspace opens. From the library's page to Hoạt ảnh it goes on, and there one of the character's own list is a clip like
     *  any other: what is laid on it from a library lies on it. */
    leave(to: WorkspaceId) {
      if (to === "animation" && sh.ws.peek() === "motions") return;
      // One on its way is called off (tryHere).
      if (!trial.peek()) return coming.set(null);
      // The workshop and the fight hold the clock.
      const rate = host.rate();
      end(!(owned() && sh.ws.peek() === "animation"));
      if (!rate) host.rate(0);
    },
    /** Each frame: another item, or another clip on the bar, ends the trial. */
    each() {
      editor.each();
      const clip = o.tl()?.clip ?? "",
        is = trial.peek();
      if (is && !keeping.peek() && (is.item !== cast.item.id || is.row.id !== clip)) end(false);
      const on = trial.peek() ? taker()?.hidden(clip)?.written : undefined,
        feet = on?.slides,
        // Also of one that is kept: its row is looked at after it began to play.
        wrong = (on ?? o.tl()?.current?.written)?.wrong[0],
        key = `${cast.item.id}|${clip}|${!!taker()?.ready}|${wrong ?? ""}`;
      slides.set(feet ? `${feet.here}|${feet.there}` : "");
      lastShows.set(clip === LAST);
      if (key !== at.peek()) at.set(key);
    },
  };
}
