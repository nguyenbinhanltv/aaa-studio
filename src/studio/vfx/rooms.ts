// The library's rooms (STUDIO_PLAN_V2.md section 8), from the `tabs` table of the skill's offline studio-build.mjs,
// and the loader of each room that runs in the Studio. Loaded with import() when a room is first asked for, so the
// Studio carries none of this, nor src/vfxlib/, until then.
import type { LabHost } from "./labhost";
import { casts } from "./casts";

export interface RoomInfo {
  id: string;
  /** The library's numbering of its exercises. */
  range: string;
  title: string;
  topics: string;
  /** The loop that moves it in; a room runs in the Studio once its loop is done. */
  loop: string;
  ready: boolean;
}
const row = (id: string, range: string, title: string, topics: string, loop: string, ready = false): RoomInfo => ({ id, range, title, topics, loop, ready });
export const ROOMS: RoomInfo[] = [
  row("eclipse", "LAB", "Nhật thực", "duel, vòng phép, chiêu cuối", "V2", true),
  row("arts", "ART", "Lục thức", "bộ chiêu, elemental, vfx", "V7", true),
  row("brush", "05–08", "Nét chém", "cọ, flipbook, slash, impact", "V7", true),
  row("tempest", "09–13", "Thiên Lôi", "dòng hạt, sét, khúc xạ", "V7", true),
  row("bloom", "14–20", "Tứ Linh", "nguyên tố, hào quang, vỡ đá", "V7", true),
  row("moon", "21–30", "Nguyệt Môn", "cổng, VAT, ảnh dư, khói, cỏ", "V8", true),
  row("wyrm", "31–40", "Long Ấn", "rồng, plasma, vẽ khung, node", "V8", true),
  row("trinity", "41–50", "Tam Ấn", "lửa, băng, sét, benchmark", "V8", true),
  row("koi", "51–60", "Cẩm Lý", "kiếm, flow map, linh thú, socket, animation", "V8", true),
  row("prism", "61–70", "Bàn phối", "HDR, tan biến, mảnh GPU, môi trường, nhiều nhân vật, preset", "V9", true),
  // The 66 material samples of 00GameDevs (MIT): reference only, as the 98 effects of the shelf.
  row("materials", "MIT", "Mẫu vật liệu", "shader, vật thể, sơn dầu, viền pixel, tham khảo", "V9", true),
  ...casts.map(c => row(c.id, c.duration + "s", c.title, "3D · SFX · 360°", "VFX", true)),
];

/** The room's factory; each room module is its own chunk. */
export async function room(id: string): Promise<() => LabHost> {
  const cast = casts.find(c => c.id === id);
  if (cast) {
    const { castRoom } = await import("./rooms/cast");
    return () => castRoom(cast);
  }
  switch (id) {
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
