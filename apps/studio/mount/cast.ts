// The items of the tree, the one on stage and what each kind stands on, taken out of apps/studio/studio.ts (U4.2): a
// weapon's stand, the showcase, a VRM stand each for the project's characters, the workshop's finished ones and the saved
// VRMs, and the spot of the models from this machine; the fighter and the boss have none (they are the practice host's).
// show(), lift(), ground() and tick() are the one stand interface: a caller never names the kinds one by one.
import { t } from "../lang";
import type * as T from "three";
import type { VRM } from "@pixiv/three-vrm";
import { localStand } from "../characters/local";
import { projectCharacters } from "../characters/project";
import type { CharacterEntry } from "../characters/registry";
import { savedModels } from "../characters/saved";
import { armsOf, asNow, motionsOf, onGiven, standsIn } from "../motions/given";
import { editRow, editsOf, onEdits } from "../project/edits";
import { lastOf, onLast } from "../motions/last";
import { files, motionBytes, nameOf } from "../motions/shelf";
import { triedOn } from "../motions/trying";
import { emptyStand, type ShellHost } from "../project/host";
import type { ProjectSession } from "../project/lifecycle";
import { resources } from "../project/installed";
import { connect, modelBytes, stageFollows, watchDocument, type Model } from "../project/session";
import { activeProject } from "../project/storage";
import { toast } from "../toast";
import { part } from "../ui/chunks";
import { effect } from "../ui/store";
import { vrmStand, type VrmCharacter } from "../vrm-stand";
import { weaponStand } from "../weapons";
import { FIGURE_ITEM, STAGE_ITEM } from "../workspaces";
import type { Item } from "./parts";

export type Cast = ReturnType<typeof stageCast>;
const figureChunk = part(() => import("../motions/figure"));

export function stageCast(o: {
  session: Pick<ProjectSession, "project" | "caps">;
  host: Pick<ShellHost, "scene" | "lights" | "bosses">;
  /** Put an item on stage (apps/studio/studio.ts choose()). */
  choose(it: Item): void;
  /** The tree's rows. */
  rows: { add(it: Item): void; remove(id: string): void };
  /** The workshop is on the project's routes, not on the in-browser mock. */
  live(): boolean;
  /** The selected item is put away until the user leaves the Character workshop. */
  inWorkshop(): boolean;
  /** A row of the item's clips says something new. */
  heard(): void;
}) {
  const { session, host } = o;
  const { characters, practice } = session.caps;
  const scene = host.scene,
    key = host.lights.light("stand")!;
  const AVATAR = characters?.showcase;
  const WEAPONS = characters?.equipment?.models ?? [];
  // The tree's rows: the project's, or one row for its stage when it lists none.
  const ITEMS: Item[] = [...(characters?.items ?? [])];
  if (!ITEMS.length) ITEMS.push({ id: STAGE_ITEM, group: t("Stage"), name: session.project.name, sub: t("Empty stage"), box: [0, 1.7, 2.4] });
  let item = ITEMS[0];
  const isBoss = (it = item) => host.bosses.includes(it.id);
  const weaponOf = (it = item) => (it.id.startsWith("w:") ? WEAPONS.find((w) => "w:" + w.id === it.id) : undefined);
  const stand = weaponStand(scene, key, WEAPONS);
  const avatar = AVATAR ? AVATAR.stand(scene, key) : emptyStand();
  // The project's VRM characters, each on a stand of its own; one that fights in the Phòng tập carries its fighter.
  const fighterOf = new Map((practice?.fighters ?? []).map((f) => [f.id, f]));
  const playable = new Map((characters?.vrms ?? []).map((entry) => [entry.id, { entry, fighter: fighterOf.get(entry.id), stand: vrmStand(scene, key, entry) }]));
  const vrmStands = [...playable.values()].map(f=>f.stand)
  /** The clip a VRM character stands in: its rig's idle or the clip it opens on (the project's names), for one the project
   *  made or saved the way to stand of the Motion library, else "idle". */
  const restClip = (id: string) => {
    const e = playable.get(id)?.entry;
    return e?.rig?.idle ?? e?.first ?? (made.stand(id) ?? saved.stand(id) ?? figureOf(id))?.opens() ?? "idle";
  };
  /** A stand for a character the project made or saved, or for the grey figure: it has the base motions before its own rows, and
   *  after them those the project gave it (../motions/given.ts). */
  const standOf = (c: VrmCharacter, model?: () => Promise<VRM>) => {
    const s = vrmStand(scene, key, c, {
      list: () => [lastOf(c.id) ?? [], motionsOf(c.id), editsOf(c.id).map(editRow)].flat().map((r) => ({ ...r, name: (!r.entry && nameOf(r.id)) || r.name })),
      tried: () => ((row) => row && asNow(c.id, row))(triedOn(c.id)),
      opens: () => standsIn(c.id),
      arms: () => armsOf(c.id),
      bytes: motionBytes,
      heard: () => own() === s && o.heard(),
      model,
    });
    vrmStands.push(s);
    floors.add(s.holder);
    return s;
  };
  /** The grey figure, an item of every project: in the list once it was put on the stage, and made then. */
  const figure: Item = { id: FIGURE_ITEM, group: t("Stage"), name: t("Grey figure"), sub: t("To try motions on"), box: [0, 1.6, 1.2] };
  let figureStand: ReturnType<typeof standOf> | undefined;
  const figureOf = (id: string) =>
    id === FIGURE_ITEM
      ? (figureStand ??= standOf({ id, name: figure.name, source: () => "", rows: [], motion: (file) => file, size: { tall: 1.6, wide: 1.2 } }, async () => (await figureChunk()).greyFigure()))
      : undefined;
  for (const on of [onGiven, onLast, onEdits]) on(() => vrmStands.forEach((s) => s.follow()));
  // The shelf may call a file by another name.
  effect(() => void (files() && o.heard()));
  // Round A8: the characters finished in Xưởng nhân vật, each on a VRM stand of its own once it has a version, and an
  // item of the list beside ALL (read when Nhân vật or Hoạt ảnh opens; the project's routes only, never the mock).
  const projectItem = (id: string, name: string): Item => ({ id, group: t("Character"), name, sub: t("VRM · Character workshop"), box: [0, 1.7, 1.2] });
  /** A project item the address asked for before the list came. */
  let wantedItem: string | null = null;
  const made = projectCharacters({
    project: activeProject(),
    // The workshop is on the project's routes (the default since round A7), not on the in-browser mock with its simulated
    // agent (`?avatars=mock`).
    live: o.live,
    stand: standOf,
    added({ id, name }) {
      const at = ITEMS.findIndex((i) => i.id === id);
      if (at >= 0) {
        ITEMS[at].name = name;
        o.rows.remove(id);
      } else ITEMS.push(projectItem(id, name));
      o.rows.add(ITEMS.find((i) => i.id === id)!);
      if (wantedItem === id) {
        wantedItem = null;
        o.choose(ITEMS.find((i) => i.id === id)!);
      }
    },
    removed(id) {
      if (item.id === id) o.choose(ITEMS[0]);
      ITEMS.splice(ITEMS.findIndex((i) => i.id === id), 1);
      o.rows.remove(id);
    },
    swapped(id) {
      // Choosing an item would leave the workshop for Character, even when the
      // requested destination is Animation. The workshop restores the stand on exit.
      if (item.id === id && !o.inWorkshop()) o.choose(item);
    },
    toast,
  });
  const avatarOn = (it = item) => !!AVATAR && it.id === AVATAR.id;
  // Studio v2 A2: models opened from this machine, on a spot of their own.
  const local = localStand(scene, key);
  /** The floor discs of the stands: not part of the model (apps/studio/characters/model.ts). */
  const floors = new Set<T.Object3D>([avatar.holder, ...vrmStands.map((s) => s.holder), local.holder]);
  // U2.3: the models saved through Tài nguyên, items `model:<id>` (apps/studio/characters/saved.ts): a VRM on a stand of
  // its own, a GLB on the local models' spot with its clips. They come with the project's document (followDocument()).
  const savedItem = (id: string, name: string, sub: string): Item => ({ id, group: t("The project's models"), name, sub, box: [0, 1.8, 1.2] });
  const saved = savedModels({
    bytes: (id) => modelBytes(id).then((b) => b.buffer as ArrayBuffer),
    stand: standOf,
    open: (file, id) => local.open(file, id),
    drop: (id) => void local.drop(id),
    added({ id, name, sub }) {
      const at = ITEMS.findIndex((i) => i.id === id);
      if (at >= 0) {
        Object.assign(ITEMS[at], { name, sub });
        o.rows.remove(id);
      } else ITEMS.push(savedItem(id, name, sub));
      o.rows.add(ITEMS.find((i) => i.id === id)!);
    },
    removed(id) {
      if (item.id === id) stageFollows(() => (o.choose(ITEMS[0]), standing(ITEMS[0])));
      const at = ITEMS.findIndex((i) => i.id === id);
      if (at >= 0) ITEMS.splice(at, 1);
      o.rows.remove(id);
    },
    changed(id) {
      if (item.id === id) stageFollows(async () => {
        await null;
        if (item.id !== id) return;
        o.choose(item);
        await saved.prepare(id);
        await standing(item);
      });
    },
    toast,
  });
  const localOn = (it = item) => it.id.startsWith("local:") || saved.glb(it.id);
  const own = (it = item) => avatarOn(it) ? avatar : (playable.get(it.id)?.stand ?? made.stand(it.id) ?? saved.stand(it.id) ?? figureOf(it.id) ?? null);
  /** Why the item on stage is not there and what to do about it: its file did not come. Empty while it is, or is on its way. */
  function missing() {
    const who = own();
    if (!who?.error || who.ready) return "";
    const file = playable.get(item.id)?.entry.file;
    if (file) return t("Could not load {name}. In Project, import exactly {file}, save, then open it again.", { name: item.name, file });
    if (who === avatar) return t("The file {url} is missing: rebuild it by docs/production/assets.md", { url: AVATAR!.url });
    return t("Could not load the VRM of {name}: {error}", { name: item.name, error: who.error });
  }
  /** The item just chosen stands there: its file is read and its rest clip has started (choose() in ./onstage.ts). */
  const standing = async (it: Item) => {
    await own(it)?.load();
    await new Promise((done) => setTimeout(done));
  };
  /** An item with a spot of its own, away from the fighters: a weapon on its stand, a VRM character or a local model. */
  const apart = (it = item) => !!weaponOf(it) || !!own(it) || localOn(it);
  /** The project's document read (once) and the saved models' items brought up to date with the latest one. */
  const documentNow = () =>
    connect().then(
      () => synced,
      () => {},
    );
  /** The saved models' items, the pinned ones left out (a character of the project, found by its SHA-256). */
  async function syncSaved(doc: { state: { models: Model[] }; modelHashes?: Record<string, string> }) {
    const { pins } = await resources();
    saved.sync(doc.state.models.filter((m) => !(doc.modelHashes?.[m.id] && pins[doc.modelHashes[m.id]])));
  }
  let synced: Promise<void> = Promise.resolve();
  return {
    /** Every item, the ones that came later at the end. */
    items: ITEMS,
    /** The item on stage. */
    get item() {
      return item;
    },
    /** `it` is the item on stage from now on; show() puts its stand there. */
    put(it: Item) {
      item = it;
      if (it !== figure || ITEMS.includes(it)) return;
      // After the empty stage, where the project has one.
      ITEMS.splice(ITEMS[0].id === STAGE_ITEM ? 1 : ITEMS.length, 0, it);
      o.rows.add(it);
    },
    /** One of the list, or the grey figure. */
    find: (id: unknown) => ITEMS.find((i) => i.id === id) ?? (id === FIGURE_ITEM ? figure : undefined),
    figure,
    /** The same in the book, once it is in the list. */
    figureEntry: (): CharacterEntry[] =>
      ITEMS.includes(figure)
        ? [{ id: figure.id, item: figure.id, name: figure.name, kind: "character", origin: "studio", files: [], notes: t("Made by the Studio: motions are tried on it, and agents may see it. Every project has it.") }]
        : [],
    isBoss,
    weaponOf,
    avatarOn,
    localOn,
    own,
    apart,
    missing,
    /** Show the stand of `it` and put every other away (null: all of them). */
    show(it: Item | null) {
      const who = it && own(it);
      stand.show((it && weaponOf(it)) ?? null);
      avatar.show(!!it && avatarOn(it));
      for (const s of vrmStands) s.show(who === s);
      local.show(it && localOn(it) ? it.id : null);
    },
    /** Every spot at this height. */
    lift(y: number) {
      stand.lift(y);
      avatar.lift(y);
      for (const s of vrmStands) s.lift(y);
      local.lift(y);
    },
    /** The discs under the characters and the models, dark or light. */
    ground(dark: boolean) {
      avatar.ground(dark);
      for (const s of vrmStands) s.ground(dark);
      local.ground(dark);
    },
    standing,
    /** Each frame. The characters run on wall time at the fight's rate; U2.6's GLB clips take the fight's step, which has that
     *  rate in it. */
    tick(raw: number, wall: number, rate: number) {
      avatar.tick(wall, rate);
      for (const s of vrmStands) s.tick(wall, rate);
      local.tick(raw, rate);
    },
    showcase: AVATAR,
    stand,
    avatar,
    fighterOf,
    playable,
    vrmStands,
    restClip,
    made,
    saved,
    local,
    floors,
    /** A project item the address asked for before the list came: on stage once it does. */
    want(id: string) {
      wantedItem = id;
    },
    documentNow,
    /** The saved models' items follow the project's document; gives the way to stop. */
    followDocument: () => watchDocument((doc) => void (synced = syncSaved(doc).catch((e) => console.warn("saved models", e)))),
  };
}
