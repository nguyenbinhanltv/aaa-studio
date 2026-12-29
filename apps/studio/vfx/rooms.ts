// The rooms of the reference library (docs/studio/guide.md), from the `tabs` table of the skill's offline
// studio-build.mjs, and the loader of each. Loaded with import() when a room is first asked for, so the Studio carries
// none of this, nor packages/vfx/library/, until then. A room opens where the library does, or where the project lists it in
// its effects capability; the rooms a project supplies itself (castRoom) come first.
import { t } from "../lang";
import { part } from "../ui/chunks";
import type { LabHost } from "./labhost";
import { libraryChunk } from "./library-chunk";
import type { CastRoom, RoomInfo } from "../../../packages/project-api/effects";

/** The reference library by its own ids; each room module is its own chunk. */
const REFERENCE: Record<string, () => Promise<() => LabHost>> = {
  eclipse: part(() => import("./rooms/eclipse"), (m) => m.eclipseRoom),
  arts: part(() => import("./rooms/arts"), (m) => m.artsRoom),
  brush: part(() => import("./rooms/brush"), (m) => m.brushRoom),
  tempest: part(() => import("./rooms/tempest"), (m) => m.tempestRoom),
  bloom: part(() => import("./rooms/bloom"), (m) => m.bloomRoom),
  moon: part(() => import("./rooms/moon"), (m) => m.moonRoom),
  wyrm: part(() => import("./rooms/wyrm"), (m) => m.wyrmRoom),
  trinity: part(() => import("./rooms/trinity"), (m) => m.trinityRoom),
  koi: part(() => import("./rooms/koi"), (m) => m.koiRoom),
  prism: part(() => import("./rooms/prism"), (m) => m.prismRoom),
  "studio-spells": part(() => import("./rooms/studio-spells"), (m) => m.studioSpellsRoom),
  // The reference effects (V3): not a library room, the reference shelf.
  vendor: async () => (await libraryChunk()).vendorRoom,
  // The 66 material samples (V9): reference, like the shelf.
  materials: part(() => import("./rooms/materials"), (m) => m.materialsRoom),
};

/** The room's factory. `rooms` and `castRoom`: the project's effects capability (its list, and the rooms it supplies
 *  itself); `library`: the library is open here (project/capabilities.ts). */
export async function room(id: string, rooms: readonly RoomInfo[], castRoom?: (id: string) => Promise<CastRoom | undefined>, library = false): Promise<() => LabHost> {
  const loaded = await castRoom?.(id);
  if (loaded) return () => loaded;
  const r = rooms.find((x) => x.id === id);
  const load = Object.hasOwn(REFERENCE, id) ? REFERENCE[id] : undefined;
  if (load && (r || library)) return load();
  if (load) throw Error(t("The project does not use the reference VFX library: the room \"{id}\" cannot open", { id }));
  throw Error(r ? t("The room \"{title}\" is not in the Studio yet (round {loop})", { title: r.title, loop: r.loop }) : t("There is no room \"{id}\"", { id }));
}
