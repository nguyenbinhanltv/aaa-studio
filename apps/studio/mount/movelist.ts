// The list of the item's moves in Kỹ năng VFX: its head (Phát lại, Hình nộm), a row per move with ½, ¼ and the loop, and
// the fx.* commands; taken out of apps/studio/studio.ts (U4.2).
import { t } from "../lang";
import type { Fx } from "../../../packages/project-api/effects";
import { emptyState } from "../ui/bits";
import { button, offWhy } from "../ui/button";
import type { Command } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed } from "../ui/field";
import { history } from "../ui/history";
import { icon } from "../ui/icons";
import { langOf } from "../words";
import type { Cast } from "./cast";
import type { Moves } from "./moves";
import type { Timeline } from "./parts";

export function moveList(o: {
  /** The browser's part "moves". */
  pane: HTMLElement;
  moves: Moves;
  cast: Pick<Cast, "item" | "isBoss" | "weaponOf" | "avatarOn" | "apart">;
  dummy: { readonly on: boolean; want(on: boolean): void };
  tl(): Timeline | null;
  /** What Phát lại plays: a source on the bar or the last move (null: nothing yet); and playing that source. */
  again(): string | null;
  replay(id: string): unknown;
  /** The project keeps videos of skills on this machine. */
  videos: boolean;
}) {
  const { moves, cast, dummy } = o;
  const { isBoss, weaponOf, avatarOn, apart } = cast;
  const fxHead = h("div", { data: { hook: "moves-head" }, class: "chips st-fxhead" }),
    fxList = h("div", { data: { hook: "move-list" }, class: "st-fxlist my-2 flex flex-col gap-2" }),
    again = button({ variant: "bare", cmd: "fx.again", attrs: { data: { act: "again" }, title: t("Play the last move or source again") } }, icon("replay"), t("Play again", "move")),
    target = button({ variant: "bare", cmd: "fx.dummy", attrs: { data: { act: "dummy" }, title: t("Put a dummy in front (never hits back, never falls)") } }, icon("target"), t("Dummy"));
  fxHead.append(again, target);
  if (o.videos) fxHead.prepend(button({ variant: "bare", cmd: "skill.show" }, t("My skills")));
  o.pane.append(fxHead, fxList);
  // The rows are built when the item's moves change; a move starting, a speed or a loop only writes what changed.
  let fxKey: string | null = null;
  const fxTools: (() => void)[] = [];
  function drawFx() {
    const fxs = moves.of(),
      key = fxs.length || !avatarOn() ? [cast.item.id, ...fxs.map((f) => f.id)].join("|") : "";
    if (key !== fxKey) {
      fxKey = key;
      fxTools.length = 0;
      fxList.replaceChildren(...fxs.map(fxRow));
      if (!fxs.length && !avatarOn()) fxList.append(emptyState({ compact: true, say: t("This item has no moves of its own.") }));
    }
    for (const f of fxTools) f();
    headChips();
  }
  const MINI =
    "st-mini inline-flex size-7 min-h-7 flex-none cursor-pointer items-center justify-center rounded-pill border border-solid border-transparent bg-transparent p-0 font-sans text-xs text-dim hover:bg-hover hover:text-fg focus-visible:outline-2 focus-visible:outline-focus aria-pressed:border-accent aria-pressed:bg-tint aria-pressed:text-accent [&>svg]:size-3.5";
  function fxRow(f: Fx) {
    const row = h(
      "div",
      { data: { hook: "move-row" }, class: "st-fxrow flex items-center gap-0.5 rounded-xl border border-solid border-line bg-inset pr-1.5 data-[on=true]:border-accent data-[on=true]:bg-tint" },
      button(
        { variant: "bare", cmd: "fx.play", args: f.id, attrs: { class: "st-fx flex min-w-0 flex-1 cursor-pointer flex-col items-start gap-0 rounded-xl border-0 bg-transparent px-3 py-2 text-left font-sans text-sm font-semibold text-fg focus-visible:outline-2 focus-visible:outline-focus", data: { fx: f.id } } },
        h("span", { lang: langOf(f.name) }, f.name),
        h("em", { class: "text-xs font-normal text-dim not-italic" }, f.how),
      ),
    );
    /** A small button of the row: its state and its words follow `on()`. */
    const mini = (cmd: string, args: unknown, data: Record<string, string | number>, face: Node | string, on: () => boolean, say: (on: boolean) => string) => {
      const b = button({ variant: "bare", cmd, args, attrs: { class: MINI, data } }, face);
      let was: boolean | null = null;
      fxTools.push(() => {
        const now = on();
        if (now === was) return;
        was = now;
        b.setAttribute("aria-pressed", String(now));
        b.title = say(now);
        b.setAttribute("aria-label", `${f.name}: ${b.title}`);
      });
      row.append(b);
    };
    fxTools.push(() => row.dataset.on !== String(moves.last?.id === f.id) && (row.dataset.on = String(moves.last?.id === f.id)));
    if (!weaponOf()) {
      for (const [r, text, what] of [[0.5, "½", t("half")], [0.25, "¼", t("a quarter")]] as const)
        mini("fx.slow", { id: f.id, rate: r }, { slow: r }, text, () => moves.last?.id === f.id && o.tl()?.speed === r, (on) => (on ? t("Back to normal speed") : t("Play at {what} speed", { what })));
      mini("fx.loop", f.id, { loop: f.id }, icon("repeat"), () => moves.looped?.id === f.id, (on) => (on ? t("Stop looping") : t("Loop", "move")));
    }
    return row;
  }
  /** The move head: Phát lại follows the entry seen last; U2.5: Hình nộm, Hit-stop and Rung act on the fight, so they show
   *  only for its items (the boss has no Hình nộm), never for a VRM character, a weapon or a local model. */
  function headChips() {
    offWhy(again, !o.again() && t("Play a move first: nothing of this item has played yet"));
    const fight = !apart();
    pressed(target, dummy.on);
    target.disabled = isBoss() || !fight;
    // Written only when it changes: drawFx runs each time a move starts.
    if (target.hidden !== target.disabled) target.hidden = target.disabled;
    for (const b of fxHead.querySelectorAll<HTMLElement>('[data-cmd="arena.hitstop"], [data-cmd="arena.shake"]')) if (b.hidden === fight) b.hidden = !fight;
  }

  /** The target dummy as the user wants it, and the head that shows it. */
  const wantDummy = (on: boolean) => {
    dummy.want(on);
    drawFx();
  };
  const list: Command[] = [
    {
      id: "fx.play",
      title: t("Play a move"),
      group: "VFX",
      run(id) {
        const f = moves.find(id);
        if (!f) return false;
        moves.once();
        moves.run(f);
        return true;
      },
    },
    {
      id: "fx.slow",
      title: t("Play moves slowly (½, ¼), press again to go back to 1x"),
      group: "VFX",
      enabled: () => !weaponOf() && moves.of().length > 0,
      why: () => t("this item has no moves to slow down"),
      run(a) {
        if (!a || typeof a !== "object" || !("id" in a) || !("rate" in a)) return false;
        const { id, rate } = a, f = moves.find(id), tl = o.tl();
        if (!f || !tl || (rate !== .5 && rate !== .25)) return false;
        const was = tl.speed,
          now = moves.last === f && tl.speed === rate ? 1 : rate;
        tl.setSpeed(now);
        if (now !== was) history.push({ label: t("Speed {now}x", { now }), by: "workspace", undo: () => tl.setSpeed(was), redo: () => tl.setSpeed(now) });
        moves.run(f);
      },
    },
    {
      id: "fx.loop",
      title: t("Loop the move, or stop looping"),
      group: "VFX",
      enabled: () => !weaponOf(),
      run(id) {
        const f = moves.find(id);
        if (!f) return;
        if (moves.looped === f) return moves.unloop();
        moves.loop(f);
        moves.run(f);
      },
    },
    {
      id: "fx.again",
      title: t("Play the last move or source again"),
      group: "VFX",
      enabled: () => !!o.again(),
      why: () => t("no move or source of this item has played yet"),
      run() {
        const id = o.again(),
          f = moves.find(id);
        if (f) return void moves.run(f);
        return !!id && o.replay(id);
      },
    },
    {
      id: "fx.dummy",
      title: t("Put the dummy there or take it away"),
      group: "VFX",
      enabled: () => !isBoss() && !apart(),
      why: () => t("only in front of the fight's fighter"),
      run() {
        // U4.4: undone to the state before, not pressed again.
        const was = dummy.on;
        wantDummy(!was);
        history.push({ label: dummy.on ? t("Put the dummy there") : t("Take the dummy away"), by: "workspace", undo: () => wantDummy(was), redo: () => wantDummy(!was) });
      },
    },
  ];
  return { head: fxHead, list: fxList, draw: drawFx, chips: headChips, wantDummy, commands: list };
}
