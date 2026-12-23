import { say } from "../../../../packages/project-api/words"
import {casts} from "./casts"
import shots from "./rooms.json"
import type {MoveLayer, RoomInfo, ShaderTune} from "../../../../packages/project-api/effects"
/** The room's cell of rooms.webp; tools/studio/vfx-thumbs.mjs --rooms makes it and rooms.json. Its address is read only
 *  when a card is drawn: a test bundles this file with no folder beside it. */
const picture = (id: string): RoomInfo["picture"] => {
  const cell = shots.rooms.findIndex(r => r.id === id);
  return cell < 0 ? undefined : { get sheet() { return new URL("./rooms.webp", import.meta.url).href }, columns: shots.columns, rows: Math.ceil(shots.rooms.length / shots.columns), cell };
};
const row = (id: string, range: string, title: string, topics: string, loop: string, ready = false): RoomInfo => ({ id, range, title, topics, loop, ready, picture: picture(id), summary:id==="materials"?say("66 samples", "66 mẫu"):id==="huyet-hoa"?say("10 moves", "10 chiêu"):id==="arts"?say("14 moves", "14 chiêu"):undefined });
export const ROOMS: RoomInfo[] = [
  row("huyet-hoa", "10", "Huyết Hoa", say("sword, petals, moon, vortex, lightning", "kiếm, cánh hoa, trăng, xoáy, sét"), "VFX", true), // words: name
  row("eclipse", "LAB", say("Eclipse", "Nhật thực"), say("duel, magic circle, ultimate", "duel, vòng phép, chiêu cuối"), "V2", true),
  row("arts", "ART", say("Six Arts", "Lục thức"), say("move set, elemental, vfx", "bộ chiêu, elemental, vfx"), "V7", true),
  row("brush", "05–08", say("Slash Strokes", "Nét chém"), say("brush, flipbook, slash, impact", "cọ, flipbook, slash, impact"), "V7", true),
  row("tempest", "09–13", "Thiên Lôi", say("particle flow, lightning, refraction", "dòng hạt, sét, khúc xạ"), "V7", true), // words: name
  row("bloom", "14–20", "Tứ Linh", say("elements, aura, breaking rock", "nguyên tố, hào quang, vỡ đá"), "V7", true), // words: name
  row("moon", "21–30", "Nguyệt Môn", say("gate, VAT, afterimage, smoke, grass", "cổng, VAT, ảnh dư, khói, cỏ"), "V8", true), // words: name
  row("wyrm", "31–40", "Long Ấn", say("dragon, plasma, frame drawing, node", "rồng, plasma, vẽ khung, node"), "V8", true), // words: name
  row("trinity", "41–50", "Tam Ấn", say("fire, ice, lightning, benchmark", "lửa, băng, sét, benchmark"), "V8", true), // words: name
  row("koi", "51–60", "Cẩm Lý", say("sword, flow map, spirit beast, socket, animation", "kiếm, flow map, linh thú, socket, animation"), "V8", true), // words: name
  row("prism", "61–70", say("Mixing Desk", "Bàn phối"), say("HDR, dissolve, GPU shards, surroundings, many characters, preset", "HDR, tan biến, mảnh GPU, môi trường, nhiều nhân vật, preset"), "V9", true),
  // The 66 material samples of 00GameDevs (MIT): reference only, as the effects of the shelf.
  row("materials", "MIT", say("Material Samples", "Mẫu vật liệu"), say("shader, object, oil paint, pixel outline, reference", "shader, vật thể, sơn dầu, viền pixel, tham khảo"), "V9", true),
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
  { id: "blade", name: say("Sword", "Kiếm"), hint: say("Blade drawn by BladeStyleConfig: ink, qi, erosion", "Thân kiếm vẽ bằng BladeStyleConfig: ink, qi, erosion"), uniforms: BLADE },
  { id: "trail", name: say("Trail", "Vệt"), hint: say("The blade trail ribbon of effects() (projects/studio-demo/runtime/effects/fx.ts)", "Dải vệt lưỡi kiếm của effects() (projects/studio-demo/runtime/effects/fx.ts)"), objects: ["fx_trail"] },
  { id: "shockwave", name: say("Shockwave", "Sóng xung kích"), hint: say("The rings and domes of projects/studio-demo/runtime/effects/fx.ts, projects/studio-demo/content/vfx/havoc.ts and projects/studio-demo/runtime/effects/impact.ts, by the table of names", "Vòng và vòm của projects/studio-demo/runtime/effects/fx.ts, projects/studio-demo/content/vfx/havoc.ts, projects/studio-demo/runtime/effects/impact.ts theo bảng tên"), named: SHOCK, pool: "impact_pool" },
  { id: "shake", name: say("Camera shake", "Rung camera"), hint: say("How much a hit shakes the camera (0 to 1)", "Hệ số rung camera khi trúng đòn (0 đến 1)"), shake: true },
];

/** A HIYUKI take that is a whole move rather than a piece of one (the Kỹ năng VFX's take list, the showcase's rows). */
export const wholeTake = (name: string) => name.startsWith("Hiyuki_") || name === "ue_katana_iai";

/** The blade style the Kỹ năng tab tunes: ink, qi and erosion, and uProgress held through the Shader tab. */
export const TUNE: ShaderTune = {
  layer: "blade",
  title: say("Sword", "Kiếm"),
  none: say("No BladeStyleConfig sword in the scene.", "Không có kiếm BladeStyleConfig trong cảnh."),
  fields: [
    { key: "ink", uniform: "uInk", label: "ink (r g b)", kind: "rgb" },
    { key: "qi", uniform: "uQi", label: "qi (r g b)", kind: "rgb" },
    { key: "erosion", uniform: "uErosion", label: "erosion", kind: "number", min: 0, max: 0.5, step: 0.005 },
  ],
  hold: { uniform: "uProgress", label: say("Sword rig uProgress", "uProgress rig kiếm"), title: say("Hold the sword rig's uProgress (null: give it back to the game)", "Giữ uProgress của rig kiếm (null: trả cho game)"), reset: say("Give uProgress back to the game", "Trả uProgress cho game") },
};
export const sets = [
  ["prism", "Prism", say("Prism", "Lăng kính")],
  ["emberfall", "Emberfall", say("Thiên Hỏa Giáng Thế (Heavenfire Descent)", "Thiên Hỏa Giáng Thế")],
  ["umbra", say("Eclipse", "Nhật Thực"), say("Thất Kiếm Phán Quyết (Judgement of Seven Swords)", "Thất Kiếm Phán Quyết")],
  ["eclipse", "Eclipse", say("Whole piece · 6 parts", "Toàn bộ · 6 phần")],
];
export const clips = [...sets,
  ["01-eclipse", say("01 · Eclipse", "01 · Nhật thực"), "Solar Eclipse"],
  ["02-solar", say("02 · Judgement", "02 · Phán quyết"), "Golden Judgment"],
  ["03-ion", say("03 · Blue lightning", "03 · Sét xanh"), "Azure Lightning"],
  ["04-violet", say("04 · Overload", "04 · Quá tải"), "Violet Overload"],
  ["05-nova", say("05 · Supernova", "05 · Siêu tân tinh"), "Supernova"],
  ["06-embers", say("06 · Embers", "06 · Tàn lửa"), "Burning Aftermath"],
];
