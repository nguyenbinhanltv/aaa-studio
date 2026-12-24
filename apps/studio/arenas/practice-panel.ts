// UX13: the Phòng tập's browser (docs/planning/studio-redesign.md; Studio v3 W7 before): who fights, who stands opposite,
// the fight's buttons, the test backdrop and, at its foot, the one way in. What a card says is what the stage shows and
// what the fight takes: with no fighter of the project on stage the stand-in stands there (apps/studio/mount/room.ts
// dressRoom()). The opponent picked is the only switch of the boss's attacks (key T in the fight picks the other one).
// Every control runs a command of apps/studio/mount/room.ts: practice.enter, each fighter's own command, practice.standIn,
// practice.opponent, practice.hud, fight.reset, arena.neutral / arena.ink / arena.legacy. The fight itself loads with
// the workspace (Studio v3 B2), behind the cover.
import { t } from "../lang";
import { onlyLook } from "../project/shared";
import { button, offWhy } from "../ui/button";
import { bind } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed } from "../ui/field";
import { icon } from "../ui/icons";
import { effect, type Read } from "../ui/store";
import { switchControl } from "../ui/toggle";
import type { FighterEntry, PracticeCapability } from "../../../packages/project-api/practice";

export type Opponent = string;
export const isOpponent = (opponents: PracticeCapability["opponents"], k: unknown): k is Opponent => opponents.some(([id]) => id === k);

/** The keys of who fights (`id`, "" for the stand-in): under the cards here, and on the fight's bar while it lasts. */
export const keysOf = (fighters: FighterEntry[], id: string) =>
  fighters.find((f) => f.id === id)?.help ?? t("WASD to walk, Shift to run, Q calls the Echo. The stand-in fighter has no attacks yet.");

const CARD =
  "group flex w-full cursor-pointer items-center gap-3 rounded-xl border border-solid border-line bg-inset p-2.5 text-left font-sans text-fg hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-default disabled:border-dashed disabled:border-edge disabled:bg-transparent disabled:text-dim aria-pressed:border-accent aria-pressed:bg-tint aria-pressed:shadow-glow";
const HEAD = "mt-3 mb-0 text-xs font-semibold text-dim first:mt-0";
const NOTE = "m-0 text-xs text-dim";

export function practicePanel(o: {
  /** The stand-in's name and what it is ("Đấu thủ tạm", "Chưa có chiêu"). */
  standIn: { name: string; sub: string };
  fighters: FighterEntry[];
  /** The project's opponents (its practice capability). */
  opponents: PracticeCapability["opponents"];
  /** Who fights: a fighter's id, "" for the stand-in. */
  fighter: Read<string>;
  /** The character on stage when it is no fighter: put away, and the stand-in stands there ("" for none). */
  away: Read<string>;
  /** Why a fighter cannot fight now, in place of its weapon on the card: the project does not have its model. */
  lacks(id: string): string | undefined;
  opponent: Read<Opponent>;
  hud: Read<boolean>;
  shown: Read<boolean>;
  /** The item's picture of Nhân vật's grid, once it has one. */
  picture(id: string): string | undefined;
  /** The arena row (Studio v2 A1) and the fight's buttons, made elsewhere and moved in. */
  backdrop: HTMLElement;
  fight: HTMLElement[];
}) {
  const head = (text: string) => h("h3", { class: HEAD }, text);
  const note = (text: string) => h("p", { class: NOTE }, text);
  const words = (name: string, sub: string) =>
    h("span", { class: "flex min-w-0 flex-1 flex-col" }, h("strong", { class: "text-sm font-semibold" }, name), h("small", { class: "text-xs whitespace-normal text-dim" }, sub));
  const chosen = () => h("span", { class: "flex flex-none text-accent opacity-0 group-aria-pressed:opacity-100" }, icon("check"));

  // ---- Đấu sĩ vào trận ----
  const cards = new Map<string, HTMLButtonElement>();
  const faces: (() => void)[] = [];
  const card = (id: string, cmd: string, name: string, sub: string) => {
    const face = h("span", { class: "flex size-11 flex-none items-center justify-center overflow-hidden rounded-lg bg-panel text-dim" });
    faces.push(() => {
      const url = id ? o.picture(id) : undefined;
      face.replaceChildren(url ? h("img", { src: url, alt: "", class: "size-full object-cover object-top" }) : icon("user"));
    });
    const b = button({ variant: "bare", cmd, attrs: { class: "st-pp-fighter " + CARD, data: { fighter: id } } }, face, words(name, sub), chosen());
    cards.set(id, b);
    return b;
  };
  const list = h(
    "div",
    { class: "flex flex-col gap-2", role: "group", "aria-label": t("Fighter") },
    card("", "practice.standIn", o.standIn.name, o.standIn.sub),
    ...o.fighters.map((f) => card(f.id, f.command, f.name, f.weapon)),
  );
  const help = note(""),
    away = h("p", { class: NOTE, data: { hook: "practice-away" } });

  // ---- Đối thủ ----
  const chips = h("div", { class: "flex flex-col gap-2", role: "group", "aria-label": t("Opponent") });
  const chip = new Map<Opponent, HTMLButtonElement>();
  for (const [kind, label, title] of o.opponents) {
    const b = button({ variant: "bare", cmd: "practice.opponent", args: kind, attrs: { class: CARD, data: { opponent: kind } } }, words(label, title), chosen());
    chip.set(kind, b);
    chips.append(b);
  }

  // ---- Trận đấu ----
  const sw = switchControl({ label: t("Fight HUD"), checked: o.hud.peek(), attrs: { data: { act: "hud" } } });
  bind(sw.root, "practice.hud");
  const hudRow = h(
    "label",
    { class: "st-pp-switch flex cursor-pointer items-center justify-between gap-3" },
    h("span", { class: "flex flex-col text-sm" }, t("Fight HUD"), h("small", { class: "text-xs text-dim" }, t("Health bars and messages over the picture"))),
    sw.root,
  );

  const enter = button({ size: "lg", cmd: "practice.enter", attrs: { class: "st-pp-enter w-full", data: { act: "practice" }, title: t("Keyboard, mouse and camera for the fight; Esc gives them back") } }, icon("gamepad"), t("Enter the fight"));

  // A fighter without its model says where to bring it: here is the way, as beside the same words elsewhere.
  const bring = button({ variant: "outline", size: "sm", cmd: "project.edit", attrs: { class: "w-auto self-start", hidden: true } }, t("Open Assets"));
  const root = h(
    "section",
    { class: "sh-panel st-pp flex flex-col gap-2 *:flex-none", data: { pane: "practice" }, "aria-label": t("Training room") },
    head(t("Fighter")),
    away,
    list,
    bring,
    help,
    head(t("Opponent")),
    chips,
    head(t("Fight")),
    hudRow,
    h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto" }, ...o.fight),
    head(t("Test backdrop")),
    o.backdrop,
    note(t("Keys 1 2 3 while the picture is selected. Leaving the Training room brings back the shared stage.")),
    h("div", { class: "sticky -bottom-3 z-1 mt-auto -mb-3 border-0 border-t border-solid border-line bg-panel pt-3 pb-3" }, enter),
  );

  effect(() => {
    o.shown();
    const now = o.opponent();
    for (const [kind, b] of chip) pressed(b, kind === now);
  });
  effect(() => {
    if (o.shown()) for (const f of faces) f();
    const now = o.fighter();
    for (const [id, b] of cards) pressed(b, id === now);
    for (const f of o.fighters) {
      const b = cards.get(f.id)!,
        why = o.lacks(f.id);
      offWhy(b, why);
      b.querySelector("small")!.textContent = why ?? f.weapon;
    }
    bring.hidden = !!onlyLook() || !o.fighters.some((f) => o.lacks(f.id));
    help.textContent = keysOf(o.fighters, now);
    away.hidden = !o.away();
    away.textContent = away.hidden ? "" : t("{name} cannot fight yet. The stand-in fighter stands here until you leave the Training room.", { name: o.away() });
  });
  effect(() => sw.set(o.hud()));
  return { root };
}
