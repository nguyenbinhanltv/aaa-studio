// Nhân vật: the rig and its overlays, what the item on stage draws (Sổ nhân vật, Vật liệu, LOD) and the book of
// characters; taken out of apps/studio/studio.ts (U4.2).
import { t, tn } from "../lang";
import type * as T from "three";
import type { Subject } from "../camera";
import { modelDrop } from "../characters/drop";
import { lodPanel, materialPanel } from "../characters/materials";
import { isGround, meshesOf, readModel } from "../characters/model";
import { studioParts } from "../characters/hidden";
import { characterPanel } from "../characters/panel";
import type { CharacterBook } from "../characters/registry";
import type { studioPerf } from "../perf";
import type { ShellHost } from "../project/host";
import { studioRig } from "../rig";
import { toast } from "../toast";
import type { Shot } from "../stagekit/shots";
import { emptyState } from "../ui/bits";
import { button, TOOL } from "../ui/button";
import { commands, fire } from "../ui/commands";
import { offer } from "../ui/palette";
import { h } from "../ui/dom";
import { icon } from "../ui/icons";
import { computed, effect, every, signal, type Read } from "../ui/store";
import { STAGE_ITEM, workspace } from "../workspaces";
import type { Cast } from "./cast";
import type { Panes } from "./panes";
import type { Item, Shell } from "./parts";

type Perf = Pick<ReturnType<typeof studioPerf>, "itemCost">;

export function characterWorkspace(o: {
  sh: Pick<Shell, "tabs" | "viewport" | "ws">;
  panes: Panes;
  host: Pick<ShellHost, "scene" | "canvas" | "enemy" | "hero">;
  cast: Pick<Cast, "items" | "item" | "isBoss" | "weaponOf" | "own" | "localOn" | "stand" | "local" | "floors" | "made" | "figureEntry" | "saved" | "playable" | "missing">;
  subject: Subject;
  /** The id of the item on stage. */
  onStage: Read<string>;
  /** Nhân vật shows. */
  inCharacter: Read<boolean>;
  book: CharacterBook;
  /** The tree's rows. */
  rows: { add(it: Item): void; remove(id: string): void };
  choose(it: Item): void;
  /** The camera's angle now. */
  shot(): Shot;
  /** The project has Kỹ năng VFX: moves to press, and to measure. */
  hasMoves: boolean;
}) {
  const { sh, host, cast, subject, book } = o;
  const { items: ITEMS, isBoss, weaponOf, own, localOn, stand, local, floors, made, saved } = cast;
  // ---- An item whose file did not come: nothing stands there, and the picture and the Rig tab say so while it is chosen --
  /** Empty too while the item is put away. */
  const missing = () => (own()?.holder.visible ? cast.missing() : "");
  // The class of the rig's bar: away with it under a page, a room or the fight.
  const empty = h("section", { class: "absolute inset-0 grid place-items-center overflow-auto p-6", "aria-label": t("Empty stage"), hidden: true, data: { ui: "stage-missing" } });
  // It is the one place that says it (./onstage.ts shows no message beside it), so it is read out as it comes.
  sh.viewport.append(h("div", { class: "sh-rig pointer-events-none absolute inset-0", role: "status" }, empty));
  // Thư viện VFX plays its effects on that stage: there it is no matter.
  const looked = computed(() => !workspace(sh.ws()).main);
  let said = "";
  const sayMissing = () => {
    const say = looked.peek() ? missing() : "";
    if (say === said) return;
    said = say;
    empty.hidden = !say;
    const next = cast.playable.has(cast.item.id) ? button({ cmd: "project.edit" }, t("Open Assets")) : button({ cmd: "item.choose", args: cast.item.id }, t("Try again"));
    empty.replaceChildren(...(say ? [h("div", { class: "pointer-events-auto w-full max-w-sm rounded-2xl bg-ground shadow-float" }, emptyState({ icon: icon("user"), say, actions: [next] }))] : []));
  };
  effect(() => {
    looked();
    o.onStage();
    sayMissing();
  });
  every(looked, sayMissing, 300);
  const rig = studioRig(host.scene, o.panes.lab("rig"), () => subject.at, () => cast.item.id, o.panes.shown("rig"), o.onStage, {
    canvas: host.canvas,
    facing: () => subject.facing(),
    entry: () => book.characterOf(cast.item.id) ?? local.entry(cast.item.id),
    cell: sh.viewport,
    meshes: () => meshesOf(modelRoots(), isDisc),
    missing,
    waits: () => {
      const who = own();
      return !modelRoots().some((r) => r.visible) || (!!who && !who.ready && !who.error);
    },
    shot: o.shot,
    open: () => void commands.run("ui.show", "tab:rig"),
  });
  // ---- Studio v3 W2: what the item on stage draws, for the Sổ nhân vật, Vật liệu and LOD tabs (apps/studio/characters/) --
  // The model of each kind of item: a weapon's stand, a VRM character's or a local model's spot (without its floor disc),
  // the boss group (the construct), else the fighter's root.
  const modelRoots = () => {
    const currentStand = own();
    return weaponOf() ? [stand.holder] : currentStand ? [currentStand.holder] : localOn() ? [local.holder] : isBoss() ? [host.enemy] : [host.hero];
  };
  const isDisc = (o: T.Object3D) => !!o.parent && floors.has(o.parent) && isGround(o);
  const modelNow = () => readModel(modelRoots(), isDisc);
  // UX7: Khung xương, Wireframe and Đất sét on the picture in Nhân vật, while the item there has a model; in another workspace,
  // and on an item without one, when something was left on, so there is always a way to turn it off. Not in Xưởng nhân vật: its
  // boxes lie there, and nothing is left on (below).
  sh.viewport.append(rig.bar);
  // HU12: parts of the item put away, from their cards in Vật liệu, and the line on the picture that says so.
  const parts = studioParts({ roots: modelRoots, skip: isDisc, changed: rig.dress });
  // The workshop shows a model of its own, and the item's is put away.
  const partsNow = () => (sh.ws.peek() === "charakuru" ? [] : modelNow().materials),
    group = t("Materials"),
    any = { enabled: () => partsNow().length > 0, why: () => t("No model on stage yet.") };
  commands.add(
    { id: "parts.toggle", title: t("Hide or show a part of the model"), group, also: t("material, coat, hair"), ...any, run: (id) => parts.toggle(String(id)) },
    { id: "parts.only", title: t("Show only one part of the model"), group, also: t("material, coat, hair"), ...any, run: (id) => parts.only(String(id)) },
    { id: "parts.all", title: t("Show every part of the model again"), group, enabled: () => parts.count.peek() > 0, why: () => t("No part of the model is hidden"), run: () => parts.all() },
  );
  for (const id of ["parts.toggle", "parts.only"]) offer(id, () => partsNow().map((p) => ({ args: p.id, label: p.name })));
  const told = h("span", { class: "px-1.5 text-xs tabular-nums", role: "status" }),
    allBack = button({ variant: "bare", cmd: "parts.all", attrs: { class: TOOL, title: t("Show every part of the model again") } }, icon("eye"), t("Show all")),
    line = h("span", { class: "inline-flex items-center", hidden: true, data: { hook: "parts-away" } }, told, allBack);
  rig.bar.append(line);
  effect(() => {
    const n = parts.count();
    // The hand and the keyboard were on the button that goes.
    if (!n && line.contains(document.activeElement)) rig.bar.querySelector<HTMLElement>("button:not([hidden])")?.focus();
    told.textContent = n ? tn("{n} part hidden", "{n} parts hidden", n) : "";
    line.hidden = !n;
  });
  const rigBar = () => {
    const m = modelNow(),
      off = sh.ws.peek() === "charakuru" || (!rig.on.peek() && !parts.count.peek() && !(o.inCharacter.peek() && m.meshes));
    rig.boned(m.bones > 0);
    if (rig.bar.hidden !== off) rig.bar.hidden = off;
  };
  effect(() => {
    sh.ws();
    o.onStage();
    rigBar();
  });
  // Xưởng nhân vật puts the item away, and what is drawn on it with it: all but Đất sét goes off, as when another is chosen,
  // which it is on the way back.
  effect(() => void (sh.ws() === "charakuru" && (parts.all(), rig.reset())));
  // What a link, a note or Ctrl+K turns on brings the bar. What is turned off leaves it there until the item or the workspace
  // changes: the hand and the keyboard are still on that switch.
  effect(() => void ((rig.on() || parts.count()) && rigBar()));
  // Its file may come after the item, with the skeleton.
  every(computed(() => o.inCharacter() || rig.on() || parts.count() > 0), rigBar);
  materialPanel(sh.tabs.inspector.pane("materials"), { stage: o.onStage, shown: o.panes.shown("materials"), model: modelNow, parts });
  lodPanel(sh.tabs.dock.pane("lod"), { stage: o.onStage, shown: o.panes.shown("lod"), model: modelNow });
  // Studio v2 A2: the book of characters, the asset table and the models opened from this machine.
  const bookRev = signal(0);
  effect(() => {
    made.rev();
    saved.rev();
    bookRev.set(bookRev.peek() + 1);
  });
  const chars = characterPanel(sh.tabs.inspector.pane("book"), {
    item: () => cast.item.id,
    shown: o.panes.shown("book"),
    stage: o.onStage,
    stand: local,
    model: modelNow,
    rig: () => rig.info(),
    // U2.3: the saved models are in the book too, beside the characters finished in Xưởng nhân vật.
    project: { ...made, rev: bookRev, entries: () => [...made.entries(), ...saved.entries(), ...cast.figureEntry()] },
    book,
    opened(m) {
      const it: Item = { id: m.entry.id, group: t("Models from this machine"), name: m.entry.name, sub: t("On this computer"), box: [0, 1.8, 1.2] };
      ITEMS.push(it);
      o.rows.add(it);
      o.choose(it);
    },
    dropping(id) {
      if (cast.item.id === id) o.choose(ITEMS[0]);
      ITEMS.splice(ITEMS.findIndex((i) => i.id === id), 1);
      o.rows.remove(id);
    },
  });
  // The same from a file dropped where the picture is an item's: Nhân vật, Hoạt ảnh and Kỹ năng VFX.
  modelDrop({
    cell: sh.viewport,
    on: () => !!workspace(sh.ws.peek()).items.length,
    place: () => workspace(sh.ws.peek()).label,
    open: chars.open,
    motions(files) {
      const why = commands.all().find((c) => c.id === "clip.open")?.why?.();
      if (why) toast(t("{file} was not opened: {why}", { file: files[0].name, why }), { error: true });
      else void fire("clip.open", files);
    },
    references: (files) => void fire("ref.open", files),
  });
  /** What the item costs a frame, in Hiệu năng while Nhân vật shows; `hide` are the buttons of the moves. */
  const cost = (perf: Perf, hide: HTMLElement[]) => perf.itemCost({
    // Nothing stands on an empty stage, and costs nothing.
    on: computed(() => o.inCharacter() && o.onStage() !== STAGE_ITEM),
    item: o.onStage,
    name: () => cast.item.name,
    moves: o.hasMoves,
    // The Training room, the workshop and the two libraries have no move list, and nothing for Measure all; nor has any
    // workspace of a project without Kỹ năng VFX.
    noMoves: computed(() => !o.hasMoves || o.inCharacter() || !workspace(sh.ws()).items.length),
    now() {
      const m = modelNow();
      const roots = modelRoots().flatMap((r) => (floors.has(r) ? r.children.filter((o) => !isDisc(o)) : [r]));
      // A Rig mode draws in the body's place, and a part put away costs nothing: the cost is the item's own, so it waits
      // until it stands there whole and as it is.
      return m.meshes && !rig.added() && !parts.count.peek() ? { key: [cast.item.id, m.triangles, m.textures.length].join("|"), name: cast.item.name, roots, bytes: m.textureBytes } : null;
    },
    hide,
  });
  return { rig, parts, model: modelNow, chars, cost };
}
