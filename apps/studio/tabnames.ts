// The tabs of the inspector and the dock, and the other named panes: a fixed id, apart from the name on screen (round L0
// of docs/planning/languages.md). Links, notes, snapshots, commands ("tab:notes") and data-pane use the id. The
// Vietnamese names were the ids until 2026-12-22: `tabId` still reads them, so an old link or note opens the same tab.
import { t } from "./lang";

/** id → its name on screen, and the id it had before. */
const NAMES: Record<string, readonly [now: string, was: string]> = {
  // inspector
  book: [t("Character book"), "Sổ nhân vật"], // words: name
  rig: ["Rig", "Rig"],
  materials: [t("Materials"), "Vật liệu"], // words: name
  step: [t("Step"), "Bước"], // words: name
  vrm: [t("VRM details"), "Thông tin VRM"], // words: name
  clip: [t("Clip inspector"), "Soi clip"], // words: name
  reference: [t("Reference"), "Tham khảo"], // words: name
  shader: ["Shader", "Shader"],
  skill: [t("Skill"), "Kỹ năng"], // words: name
  sound: [t("Selected sound"), "Âm đang chọn"], // words: name
  effect: [t("Effect"), "Hiệu ứng"], // words: name
  entry: [t("Selected motion"), "entry"],
  checks: [t("Testing"), "Kiểm thử"], // words: name
  notes: [t("Notes"), "Ghi chú"], // words: name
  // dock
  timeline: [t("Timeline"), "Dòng thời gian"], // words: name
  performance: [t("Performance"), "Hiệu năng"], // words: name
  lod: ["LOD", "LOD"],
  motion: [t("Motion"), "Chuyển động"], // words: name
  versions: [t("Versions"), "versions"],
  measure: [t("Measures"), "Số đo"], // words: name
  compare: [t("Compare"), "So sánh"], // words: name
  dossier: [t("Dossier"), "Hồ sơ"], // words: name
  progress: [t("Progress"), "Tiến trình"], // words: name
};
const OLD = new Map(Object.entries(NAMES).map(([id, [, was]]) => [was, id]));

/** A tab's name in the page's language. */
export const tabName = (id: string) => NAMES[id]?.[0] ?? id;
/** The tab an id, or the Vietnamese name it had as its id, stands for; any other text comes back as it is. */
export const tabId = (name: string) => OLD.get(name) ?? name;
