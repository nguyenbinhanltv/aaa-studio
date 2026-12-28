// Ctrl+K (apps/studio/ui/palette.ts): the choices of the commands that take an argument, and what it finds by name
// (apps/studio/finder.ts); taken out of apps/studio/studio.ts (U4.2).
import { t } from "../lang";
import type { EffectsCapability } from "../../../packages/project-api/effects";
import type { PracticeCapability } from "../../../packages/project-api/practice";
import { finder, type Setting } from "../finder";
import type { ShellHost } from "../project/host";
import { workspaceAccess } from "../project/capabilities";
import type { ProjectSession } from "../project/lifecycle";
import { foundBy, SHELVES } from "../motions/given";
import { readShelf } from "../motions/shelf";
import { modelFiles } from "../project/model-file";
import { SHOTS } from "../stagekit/shots";
import { offer, palette } from "../ui/palette";
import { taskInfo } from "../ui/tasks";
import { THEME_NAMES } from "../ui/theme";
import { libraryChunk } from "../vfx/library-chunk";
import type { WorkspaceId } from "../workspaces";
import type { Cast } from "./cast";
import type { MotionBench } from "./motions";
import type { Moves } from "./moves";
import type { Item, Shell } from "./parts";
import type { targets } from "./targets";

export function paletteRows(o: {
  session: ProjectSession;
  sh: Pick<Shell, "ws">;
  host: Pick<ShellHost, "boss" | "clips">;
  cast: Pick<Cast, "figure" | "items" | "item" | "find" | "isBoss" | "weaponOf" | "avatarOn" | "localOn" | "own" | "local" | "showcase">;
  moves: Pick<Moves, "of">;
  motions: Pick<MotionBench, "all" | "has" | "nameOf">;
  opens: Pick<ReturnType<typeof targets>, "uiChoices">;
  opponents: PracticeCapability["opponents"];
  rooms: NonNullable<EffectsCapability["rooms"]>;
  /** The showcase's moves with their effects. */
  sources(): { id: string; name: string }[];
  /** The settings of the item's materials and its blendshapes (HU21). */
  settings(): Setting[];
  pick(it: Item | undefined): Promise<void>;
  /** A workspace, with its chunk in. */
  open(ws: WorkspaceId): Promise<void>;
}) {
  const { session, sh, host, cast, moves, motions } = o;
  const { audio: sounds } = session.caps;
  // A workspace the project does not have stands once, locked with its reason (its own command); nothing else leads there.
  const { has } = workspaceAccess(session);
  const { items: ITEMS, figure, isBoss, weaponOf, avatarOn, localOn, own, local, showcase: AVATAR } = cast;
  // Ctrl+K (apps/studio/ui/palette.ts): every command; those that take an argument list their choices here.
  const all = palette();
  const choicesOf = (list: readonly (readonly [unknown, string])[]) => () => list.map(([args, label]) => ({ args, label }));
  offer("camera.shot", choicesOf(SHOTS.map((s) => [s.id, s.label] as const)));
  offer("theme.set", choicesOf(Object.entries(THEME_NAMES)));
  // Studio v3 F2: the two commands the keyboard could not reach from Ctrl+K, choosing an item and stopping a long job
  // ("Đo tất cả"), with a row per choice.
  offer("item.choose", () => [...ITEMS, ...(ITEMS.includes(figure) ? [] : [figure])].map((i) => ({ args: i.id, label: i.sub ? `${i.name} (${i.sub})` : i.name })));
  offer("model.download", modelFiles);
  offer("task.cancel", () => taskInfo().map((t) => ({ args: t.id, label: t.label })));
  offer("ui.show", () => o.opens.uiChoices(has));
  offer("panel.toggle", choicesOf([["browser", t("Browser")], ["inspector", t("Inspector")], ["dock", t("Bottom panel")]]));
  offer("fx.play", () => moves.of().map((f) => ({ args: f.id, label: f.name })));
  offer("fx.loop", () => moves.of().map((f) => ({ args: f.id, label: f.name })));
  offer("fx.slow", () => moves.of().flatMap((f) => [0.5, 0.25].map((rate) => ({ args: { id: f.id, rate }, label: `${f.name} ${rate === 0.5 ? "½" : "¼"}` }))));
  offer("scene.backdrop", () => [{ args: "studio", label: t("Shared stage") }, ...(sh.ws.peek() === "arena" ? [{ args: "arena", label: t("Old arena") }] : [])]);
  offer("practice.opponent", () => o.opponents.map(([args, label]) => ({ args, label })));
  offer("practice.hud", choicesOf([[true, t("Fight HUD: shown")], [false, t("Fight HUD: hidden")]]));
  offer("play.speed", choicesOf([[1, "1x"], [0.5, "½"], [0.25, "¼"]]));
  /** Its motions have ids for names, and names of their own. */
  const named = () => ((s) => !!s && "takes" in s && s.takes)(own());
  offer("clip.play", () => (weaponOf() ? [] : localOn() ? local.clips() : own() ? own()!.clips() : isBoss() ? (host.boss?.clips ?? []) : host.clips()).filter((c) => !c.written?.dead).map((c) => ({ args: c.name, label: (named() && c.label) || c.name })));
  finder({
    // The avatar's moves with their effects, as the Kỹ năng VFX's list has them.
    sources: () => (avatarOn() && AVATAR ? o.sources() : []).map((s) => ({ id: s.id, name: s.name, of: AVATAR!.name })),
    moves: () => ITEMS.flatMap((i) => moves.of(i).map((f) => ({ id: f.id, name: f.name, item: i.id, of: i.name }))),
    clips: () => (weaponOf() || isBoss() ? [] : localOn() ? local.clips() : own() ? own()!.clips() : host.clips()),
    // What the character has stands among its clips.
    motions: () => (has("motions") ? motions.all().filter((r) => !motions.has(r.id)).map((r) => ({ id: r.id, name: motions.nameOf(r), of: SHELVES[r.shelf], words: foundBy(r).slice(1) })) : []),
    motionsIn: () => (has("motions") ? Promise.all([import("../motions/poses"), readShelf().catch(() => {})]) : Promise.resolve()),
    rooms: o.rooms.filter((r) => r.ready).map((r) => ({ id: r.id, name: r.title })),
    // A project without the audio capability or the VFX library lists none of them.
    sounds: async () => (sounds ? (await sounds.sounds()).catalogue().map((s) => ({ id: s.id, name: s.label, of: s.group })) : []),
    effects: async () => (has("library") ? (await libraryChunk()).list().map((e) => ({ id: e.id, name: e.label, of: e.group })) : []),
    // The workshop has a model of its own on the stage, and the Training room no inspector.
    settings: () => (["charakuru", "arena"].includes(sh.ws.peek()) ? [] : o.settings()),
    async item(id) {
      if (cast.item.id !== id) await o.pick(cast.find(id));
    },
    open: o.open,
  });
  return all;
}
