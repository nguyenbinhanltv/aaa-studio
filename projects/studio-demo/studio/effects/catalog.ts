import {casts} from "./casts"
import type {RoomInfo} from "../../../../packages/project-api/effects"
const row = (id: string, range: string, title: string, topics: string, loop: string, ready = false): RoomInfo => ({ id, range, title, topics, loop, ready, summary:id==="materials"?"66 mẫu":id==="huyet-hoa"?"10 chiêu":undefined });
export const ROOMS: RoomInfo[] = [
  row("huyet-hoa", "10", "Huyết Hoa", "kiếm, cánh hoa, trăng, xoáy, sét", "VFX", true),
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
/** The shockwave objects by name: an object's name, or for the impact kit's pool (meshes named "impact_pool" that
 *  take a shape's geometry when spawned) the geometry's. The workshop's test checks every name is still found. */
export const SHOCK: readonly { name: string; kind: "object" | "geometry"; file: string }[] = [
  { name: "fx_ring", kind: "object", file: "projects/studio-demo/runtime/effects/fx.ts" },
  { name: "havoc_ripples", kind: "object", file: "projects/studio-demo/content/vfx/havoc.ts" },
  { name: "vfx_shockwave_ring", kind: "geometry", file: "projects/studio-demo/runtime/effects/impact.ts" },
  { name: "vfx_shockwave_dome", kind: "geometry", file: "projects/studio-demo/runtime/effects/impact.ts" },
];
export const POOL = "impact_pool";

export const BASE: { id: string; name: string; hint: string }[] = [
  { id: "blade", name: "Kiếm", hint: "Thân kiếm vẽ bằng BladeStyleConfig: ink, qi, erosion" },
  { id: "trail", name: "Vệt", hint: "Dải vệt lưỡi kiếm của effects() (projects/studio-demo/runtime/effects/fx.ts)" },
  { id: "shockwave", name: "Sóng xung kích", hint: "Vòng và vòm của projects/studio-demo/runtime/effects/fx.ts, projects/studio-demo/content/vfx/havoc.ts, projects/studio-demo/runtime/effects/impact.ts theo bảng tên" },
  { id: "shake", name: "Rung camera", hint: "Hệ số rung camera khi trúng đòn (0 đến 1)" },
];
export const sets = [
  ["prism", "Prism", "Lăng kính"],
  ["emberfall", "Emberfall", "Thiên Hỏa Giáng Thế"],
  ["umbra", "Nhật Thực", "Thất Kiếm Phán Quyết"],
  ["eclipse", "Eclipse", "Toàn bộ · 6 phần"],
];
export const clips = [...sets,
  ["01-eclipse", "01 · Nhật thực", "Solar Eclipse"],
  ["02-solar", "02 · Phán quyết", "Golden Judgment"],
  ["03-ion", "03 · Sét xanh", "Azure Lightning"],
  ["04-violet", "04 · Quá tải", "Violet Overload"],
  ["05-nova", "05 · Siêu tân tinh", "Supernova"],
  ["06-embers", "06 · Tàn lửa", "Burning Aftermath"],
];
