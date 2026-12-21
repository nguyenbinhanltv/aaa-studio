// Studio v2 A2: the book of characters. One entry per character the Studio can show, with the files it is made of (keys
// of work/studio/asset-manifest.json, written by `npm run studio:assets`), its rig root, sockets and the bones its gaze
// turns, and reference notes for Spine 4.1 (docs/research/spine.md: notes only, there is no Spine runtime). Entries with `origin: "local"` are models opened from this machine (./local.ts): they live only
// until the page reloads.
// Studio v3 W2: the book holds the bosses and the weapons too (a weapon is equipment: its entry names whose it is, and its
// owner's entry lists it), so it gathers every item the Nhân vật workspace shows.
import { AVATAR } from "../avatar";
import { TA_HOI_YEN } from "../../../projects/studio-demo/content/characters/ta-hoi-yen";
import { XUELI } from "../xueli";
import { WEAPONS } from "../weapons";

export interface CharacterEntry {
  id: string;
  name: string;
  /** What it is in the book: a character, a boss, a weapon (equipment) or a model opened from this machine. */
  kind: "character" | "boss" | "weapon" | "local";
  /** The tree item that shows it: qing, hiyuki, xueli, suhsin, colossus, tacet (a local model has its own). */
  item?: string;
  /** Asset manifest keys; the first one is the visible body. A local model has its file name. */
  files: string[];
  /** Since round A8, `project`: a character finished in Xưởng nhân vật, read from the project's index (./project.ts). */
  origin: "repo" | "local" | "project";
  /** The root bone of the skeleton that drives the visible body (glTF names, before GLTFLoader drops dots). */
  rigRoot?: string;
  sockets?: string[];
  gaze?: { head: string; neck?: string; eyes?: string[] };
  /** Reference only: how its rig would read as Spine 4.1 data (docs/research/spine.md). */
  spine?: { version: "4.1"; notes: string };
  notes?: string;
  /** Its equipment: the tree items of its weapons (w:...). */
  equipment?: string[];
  /** A weapon's owner: the tree item of the character who carries it. */
  owner?: string;
}

// Studio v2 G9b: XIAO_ONLY and NO_FIGHTER became the item sets of projects/studio-demo/content/items.ts, which say what a page loads.
const repo = (e: Omit<CharacterEntry, "origin" | "kind">, kind: CharacterEntry["kind"] = "character"): CharacterEntry => ({ ...e, origin: "repo", kind });

export const CHARACTERS: readonly CharacterEntry[] = [
  repo({
    id: "qing",
    name: "Qingxiao",
    item: "qing",
    files: ["public/assets/qingxiao-frostblade/qingxiao-frostblade.glb", "public/assets/qingxiao/qingxiao.glb"],
    rigRoot: "Root",
    sockets: ["weapon_socket", "weapon_socket_L"],
    gaze: { head: "Head", neck: "Neck" },
    spine: { version: "4.1", notes: "Thân Frostblade 160 xương; 25 blendshape của L.Face (Blink, Look…, A I U E O) ứng với deform của một mesh attachment. Rig cũ 114 xương chạy ẩn và giữ đồng hồ clip." },
    notes: "Thân Frostblade chạy theo rig cũ ẩn (projects/studio-demo/content/vfx/frostblade.ts): gắn clip vào rig đó. Hướng nhìn của game: gaze() trong projects/studio-demo/content/animation/xiao-gaze.ts.",
    equipment: WEAPONS.filter((w) => w.hand?.[0] === "qing").map((w) => "w:" + w.id),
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
    notes: "Avatar VRM làm bằng Charakuru (apps/studio/avatar.ts); không có trong git, dựng lại theo docs/production/assets.md.",
  }),
  repo({
    id: XUELI.id,
    name: XUELI.name,
    item: XUELI.id,
    files: ["public/assets/xueli/xueli.vrm"],
    sockets: ["weapon_R"],
    spine: { version: "4.1", notes: "VRM 1.0 dựng trong Blender: katana cứng trên xương weapon_R (một attachment, không slot đổi); biểu cảm VRM ứng với deform; tám clip VRMA." },
    notes: "Nhân vật VRM (apps/studio/xueli.ts), không phải đấu thủ; file 30 MB không có trong git, dựng lại theo docs/production/assets.md. Xương đầu tìm theo tên head.",
  }),
  repo({
    id: TA_HOI_YEN.id,
    equipment: WEAPONS.filter((w) => w.owner === TA_HOI_YEN.id).map((w) => "w:" + w.id),
    name: TA_HOI_YEN.name,
    item: TA_HOI_YEN.id,
    files: [], // Private editor model, outside the public asset manifest.
    rigRoot: "root",
    gaze: { head: "head", neck: "neck", eyes: ["eye.L", "eye.R"] },
    notes: `Xie Huiyan v2 · VRM 1.0 từ Charakuru. Tư thế chữ T, 26 blendshape. Nhập ${TA_HOI_YEN.file} trong Dự án và lưu trên máy để xem.`,
  }),
  repo({
    id: "suhsin",
    name: "Suhsin",
    item: "suhsin",
    files: ["public/assets/boss_fox/boss_fox.glb"],
    rigRoot: "Hips",
    gaze: { head: "Head", neck: "Neck" },
    spine: { version: "4.1", notes: "115 xương, không blendshape; clip Fox_* ứng với animation của skeleton." },
  }, "boss"),
  repo({
    id: "colossus",
    name: "Suhsin khổng lồ",
    item: "colossus",
    files: ["public/assets/boss_fox/boss_fox_colossal.glb"],
    rigRoot: "Hips",
    gaze: { head: "Head", neck: "Neck" },
  }, "boss"),
  repo({
    id: "tacet",
    name: "Tacet Construct",
    item: "tacet",
    files: ["public/assets/dummy.glb"],
    notes: "Không có bộ xương: projects/studio-demo/content/practice/actors.ts dựng và điều khiển nó trong code.",
  }, "boss"),
];

/** Where each weapon's mesh comes from in the game's scene (apps/studio/weapons.ts copies it onto the stand). */
const WEAPON_SOURCE: Record<string, string> = { jian: "packages/animation/sword-rig.ts", heaven: "packages/vfx/tsvk/heaven.ts" };
/** The weapons, as equipment. A stand may have an owner without a combat move. */
export const EQUIPMENT: readonly CharacterEntry[] = WEAPONS.map((w) => ({
  id: "w:" + w.id,
  name: w.name,
  kind: "weapon",
  item: "w:" + w.id,
  files: [],
  origin: "repo",
  owner: w.owner ?? w.hand?.[0],
  notes: w.id === "xuyen-vu"
    ? "Katana của Tạ Hồi Yến · Lưỡi 100 cm, chuôi và hộ thủ 32 cm. Vỏ rời, chuôi quấn lụa trắng, khảm cánh én trên hộ thủ."
    : `${w.sub}. Không có file riêng: mesh chép từ cảnh của game (${WEAPON_SOURCE[w.id] ?? "apps/studio/weapons.ts"}) lên bàn xoay.`,
}));
/** Every entry of the book from the project: characters and bosses, then the weapons. */
export const BOOK: readonly CharacterEntry[] = [...CHARACTERS, ...EQUIPMENT];

/** The entry a tree item shows (a character or a boss). */
export const characterOf = (item: string) => CHARACTERS.find((c) => c.item === item);
/** The entry of any item of the book: a character, a boss or a weapon. */
export const bookOf = (item: string) => BOOK.find((c) => c.item === item);
