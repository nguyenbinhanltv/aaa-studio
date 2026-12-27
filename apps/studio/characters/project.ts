// Round A8 of docs/planning/charakuru.md (section 3.4): the characters finished in Xưởng nhân vật, as items of the
// Nhân vật and Hoạt ảnh workspaces. Each character with a finished VRM version in the project's SQLite index
// (GET /studio-api/v1/projects/<project>/avatars/versions, docs/architecture/local.md#characters) is an item
// `avatar:<c_id>` of the item list, beside the hard-coded ones, and opens on the VRM spot through the Studio's one VRM
// module (./vrm.ts, the stand of apps/studio/vrm-stand.ts) at the version in use. It opens in the way to stand
// of the Motion library and has its other base motions (../motions/onbody.ts); after them comes the workshop's walk
// (packages/avatar/assets/elyth-base-walk.vrma, as Chạy thử plays it). Going back to an earlier version is picking it
// (char.version, the "Phiên bản" row of Sổ nhân vật, or Ctrl+K): the project uses it from then on, and the stand
// swaps its file. The list is read again when Nhân vật or Hoạt ảnh opens, so a character finished a moment ago is there.
// The routes are called through the workshop's one client (avatarRoutes() of ../avatar/api.ts, U4.9): a refusal is
// told in its Vietnamese words, never as its code or HTTP status.
import { t } from "../lang";
import { avatarRoutes, errorWords } from "../avatar/api";
import { commands } from "../ui/commands";
import { offer } from "../ui/palette";
import { signal } from "../ui/store";
import { MADE_ITEM } from "../project/session";
import type { CharacterEntry } from "./registry";
import type { LevelFile } from "./lods";
import type { VrmCharacter, VrmRow, vrmStand } from "../vrm-stand";

export interface ProjectVersion {
  version: number;
  hash: string;
  bytes: number;
  /** ms since 1970. */
  created: number;
  url: string;
  /** Its lower levels, once pipelines/avatar/lod.mjs made them. */
  levels?: LevelFile[];
}
export interface ProjectCharacter {
  id: string;
  name: string;
  /** "active", "broken" or "trashed" (deleted in the workshop: no longer an item). */
  status: string;
  /** The version in use. */
  current: number | null;
  /** Newest first. */
  versions: ProjectVersion[];
}
type Stand = ReturnType<typeof vrmStand>;

/** Items of the project's characters are `avatar:<c_id>`. */
export const PROJECT_ITEM = MADE_ITEM;
/** The workshop's walk, the one clip from a file that every VRM the project made or saved has (./saved.ts too). */
export const WALK = new URL("../../../packages/avatar/assets/elyth-base-walk.vrma", import.meta.url).href;
export const WALK_ROWS: readonly VrmRow[] = [{ name: "walk", label: t("Workshop walk"), loop: true, files: ["walk"], cycles: 3 }];
const ROWS = WALK_ROWS;

export function projectCharacters(o: {
  project: string;
  /** The project's routes answer here (the workshop uses them); without them there is nothing to read. */
  live(): boolean;
  /** A stand of its own on the shared VRM spot, ticked and shown with the others. */
  stand(c: VrmCharacter): Stand;
  /** A character came into the list, or its name changed. */
  added(item: { id: string; name: string }): void;
  /** It went (deleted in the workshop). */
  removed(item: string): void;
  /** Its stand now shows another version. */
  swapped(item: string): void;
  toast(text: string, o?: { error?: boolean }): void;
}) {
  const { call } = avatarRoutes(o.project);
  const list = new Map<string, ProjectCharacter>();
  const stands = new Map<string, Stand>();
  /** The URL each stand was given. */
  const shown = new Map<string, string>();
  /** Changes when the list or a version in use changes (the Sổ nhân vật redraws). */
  const rev = signal(0);
  let asking: Promise<boolean> | null = null;

  const used = (c: ProjectCharacter) => c.versions.find((v) => v.version === c.current);
  const url = (c: ProjectCharacter) => used(c)?.url ?? null;

  /** Bring one character in, or up to date: its item, its stand and the version it shows. */
  function keep(c: ProjectCharacter) {
    const item = PROJECT_ITEM + c.id;
    const before = list.get(item);
    list.set(item, c);
    const file = url(c);
    if (!file) return;
    // The stand first: the item may be put on stage as soon as it is added.
    const s = stands.get(item);
    const swap = !!s && shown.get(item) !== file;
    if (!s) stands.set(item, o.stand({ id: item, name: c.name, source: () => file, rows: ROWS, motion: () => WALK, size: { tall: 1.6, wide: 1.2 } }));
    else if (swap) s.swap(() => file);
    stands.get(item)!.levels(used(c)?.levels ?? []);
    shown.set(item, file);
    if (!before || before.name !== c.name) o.added({ id: item, name: c.name });
    if (swap) o.swapped(item);
  }

  /** Read the project's characters again. False when the routes did not answer (the list stays as it was). */
  function refresh(): Promise<boolean> {
    if (!o.live()) return Promise.resolve(false);
    return (asking ??= call<ProjectCharacter[]>("GET", "/versions")
      .then((rows) => {
        const now = rows.filter((c) => c.status !== "trashed" && c.versions.length);
        for (const c of now) keep(c);
        for (const item of [...list.keys()])
          if (!now.some((c) => PROJECT_ITEM + c.id === item)) {
            list.delete(item);
            o.removed(item);
            stands.get(item)?.unload();
            shown.delete(item);
          }
        rev.set(rev.peek() + 1);
        return true;
      })
      .catch((e) => {
        console.warn("project characters:", errorWords(e), e);
        return false;
      })
      .finally(() => (asking = null)));
  }

  /** Use this version of the character from now on. */
  async function pick(item: string, version: number) {
    const c = list.get(item);
    if (!c || !c.versions.some((v) => v.version === version)) return false;
    if (c.current === version) return true;
    try {
      keep(await call<ProjectCharacter>("POST", `/${encodeURIComponent(c.id)}/versions/${version}/pick`, { json: {} }));
      rev.set(rev.peek() + 1);
      o.toast(t("{name}: now version {version}", { name: c.name, version }));
      return true;
    } catch (e) {
      o.toast(t("Could not change the version of {name}: {e}", { name: c.name, e: errorWords(e) }), { error: true });
      return false;
    }
  }

  const argsOf = (a: unknown) => (a && typeof a === "object" ? (a as { item?: unknown; version?: unknown }) : {});
  commands.add({
    id: "char.version",
    title: t("Use another version of the character (go back to an earlier one)"),
    group: t("Characters"),
    enabled: () => list.size > 0,
    why: () => t("the project has no character finished in the Character workshop yet"),
    run: (a) => {
      const { item, version } = argsOf(a);
      return typeof item === "string" && typeof version === "number" && pick(item, version);
    },
  });
  offer("char.version", () =>
    [...list.entries()].flatMap(([item, c]) => c.versions.filter((v) => v.version !== c.current).map((v) => ({ args: { item, version: v.version }, label: t("{name}: version {version}", { name: c.name, version: v.version }) }))),
  );

  return {
    rev,
    refresh,
    pick,
    /** The stand of a project item (made once it has a version). */
    stand: (item: string) => stands.get(item),
    has: (item: string) => list.has(item),
    character: (item: string) => list.get(item),
    list: () => [...list.values()],
    /** The book's entries of the project's characters (Sổ nhân vật). */
    entries: (): CharacterEntry[] =>
      [...list.entries()].map(([item, c]) => ({
        id: item,
        name: c.name,
        kind: "character",
        item,
        files: [],
        origin: "project",
        notes: t("A VRM character finished in the Character workshop ({id}). Each Finish or finished change makes a new version; choose an older one to go back.", { id: c.id }),
      })),
    /** What a project item's stand shows now, for the tests (__studio.characters.project.shown()). */
    probe(item: string) {
      const c = list.get(item),
        s = stands.get(item);
      if (!c) return null;
      const file = shown.get(item) ?? null;
      const meta = s?.vrm?.meta as { name?: string; title?: string } | undefined;
      return {
        item,
        current: c.current,
        versions: c.versions.map((v) => v.version),
        url: file,
        version: c.versions.find((v) => v.url === file)?.version ?? null,
        loaded: !!s?.ready,
        error: s?.error ?? "",
        name: meta?.name ?? meta?.title ?? null,
      };
    },
  };
}
