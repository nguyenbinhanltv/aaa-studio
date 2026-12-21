// Studio v2 A2: the book of characters. One entry per character the Studio can show, with the files it is made of (keys
// of work/studio/asset-manifest.json, written by `npm run studio:assets`), its rig root, sockets and the bones its gaze
// turns, and reference notes for Spine 4.1 (docs/research/spine.md: notes only, there is no Spine runtime). Entries with `origin: "local"` are models opened from this machine (./local.ts): they live only
// until the page reloads.
// Studio v3 W2: the book holds the bosses and the weapons too (a weapon is equipment: its entry names whose it is, and its
// owner's entry lists it), so it gathers every item the Nhân vật workspace shows.
import { AVATAR } from "../avatar";
import { TA_HOI_YEN } from "../../../projects/studio-demo/content/characters/ta-hoi-yen";
import { WEAPONS } from "../weapons";

export interface CharacterEntry {
  id: string;
  name: string;
  /** What it is in the book: a character, a boss, a weapon (equipment) or a model opened from this machine. */
  kind: "character" | "boss" | "weapon" | "local";
  /** The tree item that shows it: hiyuki, tacet (a local model has its own). */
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

// Studio v2 G9b: the old fighter-only and fighter-free sets became the item sets of projects/studio-demo/content/items.ts, which say what a page loads.
const repo = (e: Omit<CharacterEntry, "origin" | "kind">, kind: CharacterEntry["kind"] = "character"): CharacterEntry => ({ ...e, origin: "repo", kind });

export const CHARACTERS: readonly CharacterEntry[] = [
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
    id: "tacet",
    name: "Tacet Construct",
    item: "tacet",
    files: ["public/assets/dummy.glb"],
    notes: "Không có bộ xương: projects/studio-demo/content/practice/actors.ts dựng và điều khiển nó trong code.",
  }, "boss"),
];

/** The weapons, as equipment. A stand may have an owner without a combat move. */
export const EQUIPMENT: readonly CharacterEntry[] = WEAPONS.map((w) => ({
  id: "w:" + w.id,
  name: w.name,
  kind: "weapon",
  item: "w:" + w.id,
  files: [],
  origin: "repo",
  owner: w.owner,
  notes: w.id === "xuyen-vu"
    ? "Katana của Tạ Hồi Yến · Lưỡi 100 cm, chuôi và hộ thủ 32 cm. Vỏ rời, chuôi quấn lụa trắng, khảm cánh én trên hộ thủ."
    : `${w.sub}. Không có file riêng: dựng trong apps/studio/weapons.ts.`,
}));
/** Every entry of the book from the project: characters and bosses, then the weapons. */
export const BOOK: readonly CharacterEntry[] = [...CHARACTERS, ...EQUIPMENT];

/** The entry a tree item shows (a character or a boss). */
export const characterOf = (item: string) => CHARACTERS.find((c) => c.item === item);
/** The entry of any item of the book: a character, a boss or a weapon. */
export const bookOf = (item: string) => BOOK.find((c) => c.item === item);
