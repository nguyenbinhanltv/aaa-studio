// Studio v2 A2: the book of characters. One entry per character the Studio can show, with the files it is made of (keys
// of work/studio/asset-manifest.json, written by `npm run studio:assets`), whether the page needs Rin's model for it, its
// rig root, sockets and the bones its gaze turns, and reference notes for Spine 4.1 (docs/spine-4.1.md: notes only, there
// is no Spine runtime). Entries with `origin: "local"` are models opened from this machine (./local.ts): they live only
// until the page reloads.
import { AVATAR } from "../avatar";
import { XUELI } from "../xueli";

export interface CharacterEntry {
  id: string;
  name: string;
  /** The tree item that shows it: rin, qing, hiyuki, xueli, suhsin, colossus, tacet (a local model has its own). */
  item?: string;
  /** Asset manifest keys; the first one is the visible body. A local model has its file name. */
  files: string[];
  /** The page must load Rin's model to show it (the opposite of XIAO_ONLY and NO_FIGHTER, never worked out again). */
  needsRin: boolean;
  origin: "repo" | "local";
  /** The root bone of the skeleton that drives the visible body (glTF names, before GLTFLoader drops dots). */
  rigRoot?: string;
  sockets?: string[];
  gaze?: { head: string; neck?: string; eyes?: string[] };
  /** Reference only: how its rig would read as Spine 4.1 data (docs/spine-4.1.md). */
  spine?: { version: "4.1"; notes: string };
  notes?: string;
}

/** Items that need only Qingxiao: the Studio opened on one of them leaves Rin's 33 MB out (src/main.ts `withRin`, plan D1). */
export const XIAO_ONLY: string[] = ["qing", "w:jian", "w:heaven"];
/** Items that need no fighter at all: choosing one never reloads the page for Rin. */
export const NO_FIGHTER: string[] = [AVATAR.id, XUELI.id];
const needsRin = (item: string) => !XIAO_ONLY.includes(item) && !NO_FIGHTER.includes(item);

const repo = (e: Omit<CharacterEntry, "needsRin" | "origin">): CharacterEntry => ({ ...e, origin: "repo", needsRin: needsRin(e.item ?? e.id) });

export const CHARACTERS: readonly CharacterEntry[] = [
  repo({
    id: "rin",
    name: "Rin",
    item: "rin",
    files: ["src/rin04/Rin04.glb"],
    rigRoot: "Root",
    sockets: ["J_Grip_L", "J_Grip_R", "Socket_Weapon_Base", "Socket_Weapon_Tip"],
    gaze: { head: "J_Bip_C_Head", neck: "J_Bip_C_Neck", eyes: ["J_Adj_L_FaceEye", "J_Adj_R_FaceEye"] },
    spine: { version: "4.1", notes: "Xương Rin04 (183) là bone; mỗi lưới là một slot với một skin; xích kiếm W04 (84 xương) là một skeleton riêng. Blendshape mặt ứng với deform của mesh attachment." },
    notes: "Rin04 + W04 (Golden Eclipse). Model từ 5 MB trở lên, không có trong git: dựng lại theo docs/assets.md.",
  }),
  repo({
    id: "qing",
    name: "Qingxiao",
    item: "qing",
    files: ["public/assets/qingxiao-frostblade/qingxiao-frostblade.glb", "public/assets/qingxiao/qingxiao.glb"],
    rigRoot: "Root",
    sockets: ["weapon_socket", "weapon_socket_L"],
    gaze: { head: "Head", neck: "Neck" },
    spine: { version: "4.1", notes: "Thân Frostblade 160 xương; 25 blendshape của L.Face (Blink, Look…, A I U E O) ứng với deform của một mesh attachment. Rig cũ 114 xương chạy ẩn và giữ đồng hồ clip." },
    notes: "Thân Frostblade chạy theo rig cũ ẩn (src/frostblade.ts): gắn clip vào rig đó. Hướng nhìn của game: gaze() trong src/xiao-gaze.ts.",
  }),
  repo({
    id: AVATAR.id,
    name: AVATAR.name,
    item: AVATAR.id,
    files: ["public/assets/hiyuki/HIYUKI.glb", "public/assets/hiyuki/katana.glb", "public/assets/hiyuki/saya.glb"],
    rigRoot: "root",
    sockets: ["katana_hip.L", "katana_grip.R"],
    gaze: { head: "head", neck: "neck", eyes: ["eye.L", "eye.R"] },
    spine: { version: "4.1", notes: "Avatar VRM xuất thành GLB: 138 xương, 26 blendshape biểu cảm (EA_…) ứng với deform; katana và saya là attachment của hai slot gắn vào katana_hip.L và katana_grip.R." },
    notes: "Avatar VRM làm bằng Charakuru (src/studio/avatar.ts); không có trong git, dựng lại theo docs/assets.md.",
  }),
  repo({
    id: XUELI.id,
    name: XUELI.name,
    item: XUELI.id,
    files: ["public/assets/xueli/xueli.vrm"],
    sockets: ["weapon_R"],
    spine: { version: "4.1", notes: "VRM 1.0 dựng trong Blender: katana cứng trên xương weapon_R (một attachment, không slot đổi); biểu cảm VRM ứng với deform; tám clip VRMA." },
    notes: "Nhân vật VRM (src/studio/xueli.ts), không phải đấu thủ; file 30 MB không có trong git, dựng lại theo docs/assets.md. Xương đầu tìm theo tên head.",
  }),
  repo({
    id: "suhsin",
    name: "Suhsin",
    item: "suhsin",
    files: ["public/assets/boss_fox/boss_fox.glb"],
    rigRoot: "Hips",
    gaze: { head: "Head", neck: "Neck" },
    spine: { version: "4.1", notes: "115 xương, không blendshape; clip Fox_* ứng với animation của skeleton." },
  }),
  repo({
    id: "colossus",
    name: "Suhsin · Dạng khổng lồ",
    item: "colossus",
    files: ["public/assets/boss_fox/boss_fox_colossal.glb"],
    rigRoot: "Hips",
    gaze: { head: "Head", neck: "Neck" },
  }),
  repo({
    id: "tacet",
    name: "Tacet Construct",
    item: "tacet",
    files: ["public/assets/dummy.glb"],
    notes: "Không có bộ xương: cutscene điều khiển nó bằng một rig điều khiển trong code (src/actors.ts).",
  }),
];

/** The entry a tree item shows. */
export const characterOf = (item: string) => CHARACTERS.find((c) => c.item === item);
