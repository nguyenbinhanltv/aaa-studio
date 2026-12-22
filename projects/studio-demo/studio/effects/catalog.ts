import {casts} from "./casts"
import type {MoveLayer, RoomInfo, ShaderTune} from "../../../../packages/project-api/effects"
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
const SHOCK: readonly { name: string; kind: "object" | "geometry"; file: string }[] = [
  { name: "fx_ring", kind: "object", file: "projects/studio-demo/runtime/effects/fx.ts" },
  { name: "havoc_ripples", kind: "object", file: "projects/studio-demo/content/vfx/havoc.ts" },
  { name: "vfx_shockwave_ring", kind: "geometry", file: "projects/studio-demo/runtime/effects/impact.ts" },
  { name: "vfx_shockwave_dome", kind: "geometry", file: "projects/studio-demo/runtime/effects/impact.ts" },
];
/** The blade style's uniforms (a sword painted by a BladeStyleConfig). No sword in the scene has one since the old
 *  fighter left on 2026-12-21; the layer and the tuned fields stay for the next one. */
const BLADE = ["uInk", "uQi", "uErosion"] as const;

/** The move layers of the Kỹ năng tab (apps/studio/vfx/layers.ts), each hidden for the draw when switched off. */
export const LAYERS: readonly MoveLayer[] = [
  { id: "blade", name: "Kiếm", hint: "Thân kiếm vẽ bằng BladeStyleConfig: ink, qi, erosion", uniforms: BLADE },
  { id: "trail", name: "Vệt", hint: "Dải vệt lưỡi kiếm của effects() (projects/studio-demo/runtime/effects/fx.ts)", objects: ["fx_trail"] },
  { id: "shockwave", name: "Sóng xung kích", hint: "Vòng và vòm của projects/studio-demo/runtime/effects/fx.ts, projects/studio-demo/content/vfx/havoc.ts, projects/studio-demo/runtime/effects/impact.ts theo bảng tên", named: SHOCK, pool: "impact_pool" },
  { id: "shake", name: "Rung camera", hint: "Hệ số rung camera khi trúng đòn (0 đến 1)", shake: true },
];

/** A HIYUKI take that is a whole move rather than a piece of one (the Kỹ năng VFX's take list, the showcase's rows). */
export const wholeTake = (name: string) => name.startsWith("Hiyuki_") || name === "ue_katana_iai";

/** The blade style the Kỹ năng tab tunes: ink, qi and erosion, and uProgress held through the Shader tab. */
export const TUNE: ShaderTune = {
  layer: "blade",
  title: "Kiếm",
  none: "Không có kiếm BladeStyleConfig trong cảnh.",
  fields: [
    { key: "ink", uniform: "uInk", label: "ink (r g b)", kind: "rgb" },
    { key: "qi", uniform: "uQi", label: "qi (r g b)", kind: "rgb" },
    { key: "erosion", uniform: "uErosion", label: "erosion", kind: "number", min: 0, max: 0.5, step: 0.005 },
  ],
  hold: { uniform: "uProgress", label: "uProgress rig kiếm", title: "Giữ uProgress của rig kiếm (null: trả cho game)", reset: "Trả uProgress cho game" },
};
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
