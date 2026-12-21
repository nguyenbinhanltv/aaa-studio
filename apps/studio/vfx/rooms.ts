import {sceneTools} from "../../../packages/project-api/scene"
// The library's rooms (docs/studio/guide.md), from the `tabs` table of the skill's offline studio-build.mjs,
// and the loader of each room that runs in the Studio. Loaded with import() when a room is first asked for, so the
// Studio carries none of this, nor packages/vfx/library/, until then.
import type { LabHost } from "./labhost";
import {sceneTools as roomTools} from "../../../packages/project-api/scene"
const {casts} = roomTools()
import { ROOMS } from "./room-list";
export { ROOMS };

/** The room's factory; each room module is its own chunk. */
export async function room(id: string): Promise<() => LabHost> {
  const cast = casts.find(c => c.id === id);
  if (cast) {
    const loaded = await sceneTools().castRoom(id);
    return () => loaded;
  }
  switch (id) {
    case "huyet-hoa":
      return (await import("./rooms/huyet-hoa")).huyetHoaRoom;
    case "eclipse":
      return (await import("./rooms/eclipse")).eclipseRoom;
    case "arts":
      return (await import("./rooms/arts")).artsRoom;
    case "brush":
      return (await import("./rooms/brush")).brushRoom;
    case "tempest":
      return (await import("./rooms/tempest")).tempestRoom;
    case "bloom":
      return (await import("./rooms/bloom")).bloomRoom;
    case "moon":
      return (await import("./rooms/moon")).moonRoom;
    case "wyrm":
      return (await import("./rooms/wyrm")).wyrmRoom;
    case "trinity":
      return (await import("./rooms/trinity")).trinityRoom;
    case "koi":
      return (await import("./rooms/koi")).koiRoom;
    case "prism":
      return (await import("./rooms/prism")).prismRoom;
    // The 98 reference effects (V3): not a library room, the reference shelf.
    case "vendor":
      return (await import("./library")).vendorRoom;
    // The 66 material samples (V9): reference, like the shelf.
    case "materials":
      return (await import("./rooms/materials")).materialsRoom;
  }
  const r = ROOMS.find((x) => x.id === id);
  throw Error(r ? `Phòng "${r.title}" chưa vào Studio (vòng ${r.loop})` : `Không có phòng "${id}"`);
}
