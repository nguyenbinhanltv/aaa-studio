// Taking control: the button that gives the keys and the mouse to who stands on the stage, with a set of moves, and what stays of it,
// the last run in the character's list (../motions/last.ts). The playing itself comes with the button (../motions/take/index.ts). It
// needs no project, no fight and no Training room, and writes nothing.
import { hands } from "../arenas/hands";
import { t } from "../lang";
import { movesOf, SETS, type Row } from "../motions/given";
import { hasLast, keepLast, LAST, lastOf } from "../motions/last";
import { onlyLook } from "../project/shared";
import type { ShellHost } from "../project/host";
import { toast } from "../toast";
import { button, offWhy } from "../ui/button";
import { part } from "../ui/chunks";
import { commands, fire, release, type Command } from "../ui/commands";
import { h } from "../ui/dom";
import { icon } from "../ui/icons";
import { effect, signal } from "../ui/store";
import { busyWhy } from "../ui/tasks";
import type { WorkspaceId } from "../workspaces";
import type { Cast } from "./cast";
import type { MotionBench } from "./motions";
import type { Camera, Item, Shell, Timeline } from "./parts";

const takeChunk = part(() => import("../motions/take"));

/** A key or a part of the mouse, and what it does. */
export type TakeKey = readonly [key: string, does: string];
/** The bar and the guide show them; ../motions/take/keys.ts reads them. */
export const TAKE_KEYS: readonly TakeKey[] = [
  ["W A S D", t("Go")],
  ["Shift", t("Run")],
  [t("Left button"), t("Attack")],
  [t("Right button"), t("Guard")],
  ["Q", t("Heavy")],
  ["E", t("Skill")],
  ["Space", t("Dodge")],
  [t("Mouse or ← →"), t("Look")],
];

export type Control = ReturnType<typeof takeControl>;
export function takeControl(o: {
  sh: Pick<Shell, "ws" | "mainNow" | "transport">;
  host: Pick<ShellHost, "canvas" | "rate">;
  cast: Cast;
  cam: Camera;
  tl(): Timeline | null;
  motions(): MotionBench;
  /** Something else than the item stands on the stage: the Character workshop, or the room of an effect. */
  elsewhere(): boolean;
  setWorkspace(id: WorkspaceId): void;
  /** It comes on the stage. */
  pick(it: Item | undefined): Promise<void>;
}) {
  const { sh, cast } = o,
    fine = matchMedia("(any-pointer: fine)"),
    mouse = signal(fine.matches),
    /** Its moves are being made ready. */
    getting = signal(false);
  fine.addEventListener("change", () => mouse.set(fine.matches));
  let off = false,
    each: ((dt: number) => void) | null = null;

  /** The set that a clip on the bar belongs to: its chain, one of its moves, or what was played with it. */
  function setOf(clip = o.tl()?.clip): Row | undefined {
    const id = clip === LAST ? lastOf(cast.item.id)?.ran?.set.id : clip;
    return SETS.find((r) => r.id === id || movesOf(r.moveset!).includes(id ?? ""));
  }
  const why = () => (!mouse() ? t("Taking control needs a mouse and a keyboard") : sh.ws() === "arena" ? t("The Training room has its own controls") : busyWhy());
  const onStage = () => sh.mainNow.peek() === null && !o.elsewhere();

  /** The set is on the bar of who stands on the stage; from the cards of the library, or from elsewhere, it is tried first. */
  async function bring({ id }: Row): Promise<unknown> {
    if (onStage() && setOf()?.id === id) return true;
    if (!onlyLook()) return commands.run("motions.try", id);
    // Who may only look plays what the character has.
    if (!o.motions().has(id)) return false;
    if (sh.ws.peek() !== "animation") o.setWorkspace("animation");
    return o.tl()!.pick(id);
  }
  async function take(id: unknown) {
    const set = setOf(typeof id === "string" ? id : undefined);
    if (!set) return toast(t("Choose a moveset first")), false;
    if (getting.peek() || hands.who) return false;
    // The keyboard goes back to the button, if it came from one.
    const keyboard = !!document.querySelector(':focus-visible[data-cmd="control.take"]');
    off = false;
    getting.set(true);
    try {
      if (!(await bring(set)) || off) return false;
      const { item } = cast,
        stand = cast.own(),
        clip = o.tl()!.clip;
      if (!stand || !("takes" in stand) || !stand.takes) return false;
      const { taking } = await takeChunk();
      each = await taking({
        stand,
        set: { id: set.id, name: o.motions().nameOf(set) },
        keys: TAKE_KEYS,
        cam: o.cam,
        host: o.host,
        transport: sh.transport,
        off: () => off || !!hands.who || !!busyWhy() || cast.item !== item || o.tl()!.clip !== clip || !onStage(),
        over(run) {
          each = null;
          const again = [...document.querySelectorAll<HTMLElement>('[data-cmd="control.take"]')].find((b) => b.checkVisibility());
          if (keyboard && (document.activeElement ?? document.body) === document.body) again?.focus({ preventScroll: true });
          // The run before is gone from the bar with its clip. And where another window took the set out meanwhile, the bar has nothing,
          // or that run, because the play goes under its name.
          const on = o.tl()!.clip;
          if (!on || (on === LAST && (run.inputs.length || clip !== LAST))) o.tl()!.pick(o.motions().has(set.id) ? set.id : cast.restClip(item.id));
          if (keepLast(item.id, run)) void tell(item);
        },
      });
      // The stage has the keys, not the button that was pressed: Space would press it again.
      if (each) release(document.activeElement as HTMLElement);
      return !!each;
    } finally {
      getting.set(false);
    }
  }
  /** Its clip is there once the page had time for it. */
  async function tell(item: Item) {
    const row = lastOf(item.id),
      who = cast.own(item);
    if (!who || !("settled" in who)) return;
    await who.settled(LAST);
    if (lastOf(item.id) === row && who.clips().some((c) => c.name === LAST)) toast(t("Your last run is in the list"), { action: { label: t("Play it"), run: () => void fire("control.last", item.id) } });
  }

  /** The button, for a place where a set is in front of the user. */
  function takeButton() {
    const word = h("span"),
      b = button({ variant: "outline", size: "sm", cmd: "control.take", attrs: { title: t("Play the character yourself, with the keyboard and the mouse") } }, icon("gamepad"), word);
    effect(() => {
      const waits = getting();
      b.setAttribute("aria-busy", String(waits));
      word.textContent = waits ? t("Getting ready…") : t("Take control");
      offWhy(b, !waits && why());
    });
    return b;
  }

  const group = t("Animation"),
    list: Command[] = [
      { id: "control.take", title: t("Take control"), group, also: t("play the character, moveset, WASD"), enabled: () => !why(), why: () => why() ?? (setOf() ? undefined : t("Choose a moveset first")), run: take },
      { id: "control.leave", title: t("Leave control"), group, keys: ["Escape"], scope: "set", enabled: () => hands.who === "set", run: () => hands.leave() },
      {
        id: "control.last",
        title: t("Play your last run"),
        group,
        enabled: hasLast,
        why: () => t("Nobody has taken control of this character yet"),
        async run(id) {
          const item = typeof id === "string" ? id : cast.item.id;
          if (!lastOf(item)) return false;
          if (cast.item.id !== item) await o.pick(cast.find(item));
          await cast.standing(cast.item);
          const who = cast.own();
          if (cast.item.id !== item || !who || !("settled" in who)) return false;
          if (sh.ws.peek() !== "animation") o.setWorkspace("animation");
          await who.settled(LAST);
          return o.tl()!.pick(LAST);
        },
      },
    ];
  return {
    commands: list,
    button: takeButton,
    setOf,
    /** Before each picture. */
    each: (dt: number) => each?.(dt),
    /** Esc while its moves are made ready: it is called off. */
    stops(e: Pick<KeyboardEvent, "key">) {
      return getting.peek() && e.key === "Escape" && (off = true);
    },
  };
}
