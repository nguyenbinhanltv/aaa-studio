// Small, eager index. The renderer and room implementations stay behind import().
import {sceneTools as roomTools} from "../../../packages/project-api/scene"
const {casts} = roomTools()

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
