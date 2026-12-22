// The names packages/vfx/library gives its spells and presets, which are Vietnamese. On an English page a family is said
// in English, and a move or a preset keeps its name with the meaning after it (docs/planning/languages.md). What is
// saved, compared and exported stays the library's own name.
import { langNow } from "../../lang/setting";

// words: list
const FAMILIES: Record<string, string> = {
  "Kiếm thuật": "Swordsmanship", "Huyết thực": "Blood", "Phi kiếm": "Flying swords", "Nguyên tố": "Elements", "Trọng lực": "Gravity", "Tuyệt kỹ": "Ultimates",
  "Khai môn": "Gate opens", "Xuất kiếm": "Sword drawn", "Xung kích": "Impact", "Thu hồi": "Recovery",
};
const NAMES: Record<string, string> = {
  "Nguyệt trảm": "Moon Slash", "Song nhận": "Twin Blades", "Xích huyết": "Scarlet Blood", "Vương miện đỏ": "Red Crown", "Kiếm trận": "Sword Array", "Thiên kiếm": "Heaven's Swords",
  "Hỏa long": "Fire Dragon", "Băng tinh": "Ice Crystal", "Lôi kích": "Thunder Strike", "Phong cuốn": "Whirlwind", "Chân trời đen": "Black Horizon", "Khe không gian": "Rift",
  "Nhật luân": "Sun Wheel", "Thiên phạt": "Heaven's Wrath", "Hỏa Điệp": "Fire Butterfly", "Băng Liên": "Ice Lotus", "Lôi Vũ": "Thunder Feather", "Lam Triều": "Blue Tide",
  "Hồng Liên": "Crimson Lotus", "Ngọc Tuyền": "Jade Spring", "Thiên Hồ": "Sky Fox", "Xích Diệm": "Red Flame", "Nguyệt Ảnh": "Moon Shadow",
};

/** A library name as the page shows it. */
export const libName = (name: string) => (langNow() === "vi" ? name : (FAMILIES[name] ?? (NAMES[name] ? `${name} (${NAMES[name]})` : name)));
