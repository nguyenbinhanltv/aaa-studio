// Studio v3 W1: the seven workspaces of the rail and the contract each one keeps (STUDIO_PLAN_V3.md section 2.4).
// A workspace names the parts of the browser it shows, its inspector and dock tabs, the shared stage's mode and the
// kinds of item its tree lists; src/studio/ui/shell.ts shows and hides by it and src/studio/studio.ts filters the tree.
// Items are told apart by kind, from their id, so an item that goes (Rin, her weapon, the cutscenes: round R0) needs
// no change here. Old names of a workspace still open it (workspaceOf), for links, notes and scripts.
import type { IconName } from "./ui/icons";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { fold } from "./ui/command";
import { CHARAKURU_ROW } from "./charakuru";

export type WorkspaceId = "character" | "charakuru" | "animation" | "vfx" | "sfx" | "library" | "arena";
/** What a row of the item tree is. `tool` is a workshop's row (Charakuru, dev server only), `skill` the dev-only
 *  "Skill của tôi" videos, `local` a model opened from this machine. */
export type ItemKind = "character" | "boss" | "weapon" | "cutscene" | "local" | "skill" | "tool";
/** A part of the browser: the item tree (filtered by `items`), the clip list, the move list, the VFX rooms, and the
 *  panels of the two workspaces still to come. */
export type BrowserPart = "tree" | "clips" | "moves" | "rooms" | "charakuru" | "sfx";
/** The shared stage's mode (round N1): light grey or near black. Until N1 is in, the stage stays as the item sets it. */
export type StageMode = "light" | "dark";

export interface Workspace {
  id: WorkspaceId;
  label: string;
  icon: IconName;
  browser: readonly BrowserPart[];
  /** Its tabs, by name, in the order the shell's tab rows have them. */
  inspector: readonly string[];
  dock: readonly string[];
  stage: StageMode;
  /** The kinds of item its tree lists; an item of another kind can still be chosen (a link, the palette). */
  items: readonly ItemKind[];
}

/** The workspaces, in the rail's order (Alt+1 .. Alt+7). Ghi chú and Hiệu năng are in every one. */
export const WORKSPACES: readonly Workspace[] = [
  // Studio v3 W2: the book, the rig and the materials of the item on stage; its LOD levels beside Hiệu năng. No clip list.
  { id: "character", label: "Nhân vật", icon: "user", browser: ["tree"], inspector: ["Sổ nhân vật", "Rig", "Vật liệu", "Ghi chú"], dock: ["Hiệu năng", "LOD"], stage: "light", items: ["character", "boss", "weapon", "local"] },
  // The workshop (W3) moves here from its tree row; on the dev server the row stays, in this workspace only.
  { id: "charakuru", label: "Xưởng Charakuru", icon: "shirt", browser: CHARAKURU_ROW ? ["tree", "charakuru"] : ["charakuru"], inspector: ["Ghi chú"], dock: ["Hiệu năng"], stage: "light", items: ["tool"] },
  { id: "animation", label: "Hoạt ảnh", icon: "film", browser: ["tree", "clips"], inspector: ["Ghi chú", "Tham khảo", "Soi clip"], dock: ["Dòng thời gian", "Hiệu năng", "Chuyển động", "Số đo"], stage: "light", items: ["character", "boss", "cutscene", "local"] },
  { id: "vfx", label: "Kỹ năng VFX", icon: "sparkles", browser: ["tree", "moves"], inspector: ["Shader", "Kỹ năng", "Ghi chú", "Tham khảo"], dock: ["Dòng thời gian", "Hiệu năng", "So sánh", "Số đo", "Hồ sơ"], stage: "light", items: ["character", "boss", "skill"] },
  { id: "sfx", label: "Thư viện SFX", icon: "audioLines", browser: ["sfx"], inspector: ["Ghi chú"], dock: ["Hiệu năng"], stage: "light", items: [] },
  { id: "library", label: "Thư viện VFX", icon: "library", browser: ["rooms"], inspector: ["Hiệu ứng", "Ghi chú"], dock: ["Thư viện", "Hiệu năng"], stage: "dark", items: [] },
  { id: "arena", label: "Phòng tập", icon: "swords", browser: ["tree"], inspector: ["Ghi chú", "Kiểm thử"], dock: ["Hiệu năng"], stage: "light", items: ["character", "boss"] },
];

/** Other names a workspace answers to: the ?practice flag's, the VRM workshop's. (The old drawer "VFX" is the id.) */
const ALIASES: Record<string, WorkspaceId> = { practice: "arena", vrm: "charakuru", "xuong vrm": "charakuru" };

/** The workspace an id, a label ("Thư viện VFX", any case, with or without marks) or an old name stands for. */
export function workspaceOf(name: unknown): WorkspaceId | undefined {
  if (typeof name !== "string") return undefined;
  const want = fold(name.trim());
  return WORKSPACES.find((w) => w.id === want || fold(w.label) === want)?.id ?? ALIASES[want];
}

export const workspace = (id: WorkspaceId) => WORKSPACES.find((w) => w.id === id)!;

/** An item's kind from its id: `w:` weapons, `s:` cutscenes, `local:` models from this machine, `skill:` and `t:` the
 *  dev rows; a boss is said by the caller (src/studio/studio.ts keeps the list). */
export function kindOf(id: string, boss: boolean): ItemKind {
  const at = id.indexOf(":");
  const prefix = at < 0 ? "" : id.slice(0, at);
  if (prefix === "w") return "weapon";
  if (prefix === "s") return "cutscene";
  if (prefix === "local") return "local";
  if (prefix === "skill") return "skill";
  if (prefix === "t") return "tool";
  return boss ? "boss" : "character";
}

/** The browser panel of a workspace still to come: what it will hold, and what can be used meanwhile. */
export function comingPanel(id: "charakuru" | "sfx") {
  const p = (text: string) => h("p", null, text);
  const parts: (Node | string)[] =
    id === "charakuru"
      ? [
          h("strong", null, "Xưởng Charakuru"),
          p("Sắp có ở đây: trang chủ của xưởng với kệ thẻ và các nhân vật VRM; các bước của xưởng ở bảng Thuộc tính, nhật ký công việc ở bảng dưới, khung 3D trên sân chung."),
          ...(CHARAKURU_ROW
            ? [p("Trong lúc chờ, xưởng VRM hiện có vẫn mở được."), button({ variant: "bare", cmd: "charakuru.open" }, "Mở xưởng VRM")]
            : [p("Xưởng chỉ chạy trên máy dev. Mở Studio bằng lệnh:"), h("code", null, "npm run dev")]),
        ]
      : [
          h("strong", null, "Thư viện SFX"),
          p("Sắp có ở đây: các khe âm tổng hợp, kho foley và cue của HIYUKI; tìm và nhóm, nghe thử, đo dạng sóng, phổ và độ to; xem chiêu nào dùng âm nào và đặt âm lên làn SFX của dòng thời gian."),
          p("Âm thanh vẫn tổng hợp trong mã. Trong lúc chờ, âm lượng từng nhóm chỉnh ở bảng âm lượng."),
          button({ variant: "bare", cmd: "ui.show", args: "panel:audio" }, "Mở bảng âm lượng"),
        ];
  return h("section", { class: "sh-panel sh-empty st-coming", data: { pane: id === "charakuru" ? "Xưởng Charakuru" : "Thư viện SFX" } }, ...parts);
}
