// UX4: what the search in the top bar (Ctrl+K, ui/palette.ts) finds by name beside the commands: moves, clips, motions, test
// rooms, sounds and reference effects. A row says its kind; choosing it opens the workspace it is worked on in and
// shows it there. All of them run one command, find.open. The names of the sounds, of the poses and of the reference effects come
// in chunks of their own, asked for with the first letter typed, so opening the search loads nothing. HU21: the settings of
// the Shader and the Rig tab too, the best eight at most; they are read with the first letter, and open by ui.show.
import { t } from "./lang";
import type { Clip } from "../../packages/project-api/scene";
import { commands } from "./ui/commands";
import { find, type Found } from "./ui/palette";
import type { WorkspaceId } from "./workspaces";

type Kind = "source" | "move" | "clip" | "motion" | "room" | "sound" | "effect";
interface Target {
  kind: Kind;
  id: string;
  /** The item a move is played by. */
  item?: string;
}
interface Named {
  id: string;
  name: string;
  /** Said after the kind: who plays it, or its group. */
  of?: string;
  /** Other words it is found by. */
  words?: string[];
}

/** One setting of a tab: its place without "row:", its name on the page and in the code, its group, and what it is of. */
export interface Setting {
  id: string;
  name: string;
  code: string;
  group?: string;
  of: string;
}

export function finder(o: {
  /** Moves of the characters: `source` ids run by vfx.pick, `move` ids by fx.play on their item. */
  sources(): Named[];
  moves(): (Named & { item: string })[];
  /** Clips of the item on stage. */
  clips(): Clip[];
  /** The motions that the item on stage has not: those at hand, and all of them once `motionsIn` settled. */
  motions(): Named[];
  motionsIn(): Promise<unknown>;
  rooms: Named[];
  sounds(): Promise<Named[]>;
  effects(): Promise<Named[]>;
  settings(): Setting[];
  /** Put an item on stage. */
  item(id: string): Promise<void>;
  /** Open a workspace, with its lazily loaded panel in. */
  open(ws: WorkspaceId): Promise<void>;
}) {
  const rows = (kind: Kind, word: string, list: (Named & { item?: string })[]): Found[] =>
    list.map((x) => ({ label: x.name, hint: x.of ? `${word} · ${x.of}` : word, words: x.words, args: x.item ? { kind, id: x.id, item: x.item } : { kind, id: x.id } }));
  find("find.open", { now: () => {
    const sources = o.sources(),
      taken = new Set(sources.map((s) => s.id.slice(s.id.lastIndexOf(":") + 1)));
    return [
      ...rows("source", t("Move"), sources),
      ...rows("move", t("Move"), o.moves()),
      ...rows("clip", "Clip", o.clips().filter((c) => !taken.has(c.name)).map((c) => ({ id: c.name, name: c.label ?? c.name, of: c.group }))),
      ...rows("room", t("Test room"), o.rooms),
    ];
  } });
  const motions = () => rows("motion", t("Motion", "library"), o.motions());
  find("find.open", { now: motions, later: () => o.motionsIn().then(motions) });
  find("find.open", { later: async () => rows("sound", t("Sound", "one"), await o.sounds()) });
  find("find.open", { later: async () => rows("effect", t("Reference effect"), await o.effects()) });

  find("ui.show", { many: () => o.settings().map((s) => ({ label: s.name, hint: [s.group, s.of].filter(Boolean).join(" · "), args: "row:" + s.id, words: [s.code, s.group ?? ""] })) });

  const isTarget = (a: unknown): a is Target => !!a && typeof a === "object" && "kind" in a && "id" in a;
  commands.add({
    id: "find.open",
    title: t("Open a move, a clip, a sound or an effect by name"),
    group: t("Navigation"),
    async run(a) {
      if (!isTarget(a)) return false;
      if (a.item) await o.item(a.item);
      // It opens the library itself, where the character does not try it here.
      if (a.kind === "motion") return commands.run("motions.try", a.id);
      const [ws, cmd] = ({
        source: ["vfx", "vfx.pick"],
        move: ["vfx", "fx.play"],
        clip: ["animation", "clip.play"],
        room: ["library", "vfx.room.open"],
        sound: ["sfx", "sfx.pick"],
        effect: ["library", "lib.room"],
      } as const)[a.kind];
      await o.open(ws);
      return commands.run(cmd, a.id);
    },
  });
}
