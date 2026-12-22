// The rooms of the reference library (docs/studio/guide.md), from the `tabs` table of the skill's offline
// studio-build.mjs, and the loader of each. Loaded with import() when a room is first asked for, so the Studio carries
// none of this, nor packages/vfx/library/, until then. The library is an optional part: a project opens one of its rooms
// only when it lists the room in its effects capability or declares "vfx-library" in project.json; the rooms a project
// supplies itself (castRoom) come first.
import { t } from "../lang";
import type { LabHost } from "./labhost";
import type { CastRoom, RoomInfo } from "../../../packages/project-api/effects";

/** The reference library by its own ids; each room module is its own chunk. */
const REFERENCE: Record<string, () => Promise<() => LabHost>> = {
  eclipse: async () => (await import("./rooms/eclipse")).eclipseRoom,
  arts: async () => (await import("./rooms/arts")).artsRoom,
  brush: async () => (await import("./rooms/brush")).brushRoom,
  tempest: async () => (await import("./rooms/tempest")).tempestRoom,
  bloom: async () => (await import("./rooms/bloom")).bloomRoom,
  moon: async () => (await import("./rooms/moon")).moonRoom,
  wyrm: async () => (await import("./rooms/wyrm")).wyrmRoom,
  trinity: async () => (await import("./rooms/trinity")).trinityRoom,
  koi: async () => (await import("./rooms/koi")).koiRoom,
  prism: async () => (await import("./rooms/prism")).prismRoom,
  // The 98 reference effects (V3): not a library room, the reference shelf.
  vendor: async () => (await import("./library")).vendorRoom,
  // The 66 material samples (V9): reference, like the shelf.
  materials: async () => (await import("./rooms/materials")).materialsRoom,
};

/** The room's factory. `rooms` and `castRoom`: the project's effects capability (its list, and the rooms it supplies
 *  itself); `library`: the project declares the reference library ("vfx-library"). */
export async function room(id: string, rooms: readonly RoomInfo[], castRoom?: (id: string) => Promise<CastRoom | undefined>, library = false): Promise<() => LabHost> {
  const loaded = await castRoom?.(id);
  if (loaded) return () => loaded;
  const r = rooms.find((x) => x.id === id);
  const load = Object.hasOwn(REFERENCE, id) ? REFERENCE[id] : undefined;
  if (load && (r || library)) return load();
  if (load) throw Error(t("The project does not use the reference VFX library: the room \"{id}\" cannot open", { id }));
  throw Error(r ? t("The room \"{title}\" is not in the Studio yet (round {loop})", { title: r.title, loop: r.loop }) : t("There is no room \"{id}\"", { id }));
}
