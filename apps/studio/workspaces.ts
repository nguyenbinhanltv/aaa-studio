// Studio v3 W1: the eight workspaces of the rail and the contract each one keeps (docs/roadmap.md section 2.4).
// A workspace names the parts of the browser it shows, its inspector and dock tabs, the shared stage's mode and the
// kinds of item its tree lists; apps/studio/ui/shell.ts shows and hides by it and apps/studio/mount/browser.ts filters the tree.
// Items are told apart by kind, from their id, so an item that goes (Rin, her weapon, the cutscenes: round R0) needs
// no change here. Old names of a workspace still open it (workspaceOf), for links, notes and scripts.
import { t } from "./lang";
import type { IconName } from "./ui/icons";
import { fold } from "./ui/find";

export type WorkspaceId = "character" | "charakuru" | "animation" | "vfx" | "sfx" | "library" | "arena" | "motions";
/** What a row of the item tree is. `skill` the dev-only "Skill của tôi" videos, `local` a model opened from this
 *  machine. (The workshop's old tree row, `t:charakuru`, went when W3 made it a workspace.) */
export type ItemKind = "character" | "boss" | "weapon" | "cutscene" | "local" | "skill";
/** A part of the browser: the item tree (filtered by `items`), the one-row item picker (the same items, W4), the clip
 *  list, the move list, the VFX rooms, Xưởng nhân vật's characters (A3), the sound list (W5), the Phòng tập's controls (W7) and the
 *  groups of the motions (ML8). */
export type BrowserPart = "tree" | "picker" | "clips" | "moves" | "rooms" | "charakuru" | "sfx" | "practice" | "motions";
/** The shared stage's mode (round N1): light grey or near black. Until N1 is in, the stage stays as the item sets it. */
export type StageMode = "light" | "dark";

/** UX5: the transport row: always there, only while an effect or a room is on it, or never (nothing plays there).
 *  UX13: in Phòng tập a fighter of the project's on stage counts (its clips play); the stand-in has nothing to play. In
 *  Thư viện VFX and Thư viện động tác a character counts while the stage shows in place of the grid: an effect is placed at a frame
 *  of its clip, a motion is looked at. */
export type TransportMode = "always" | "effect" | "never";

/** UX11: a page of the workspace's own over the picture's cell, shown while no effect plays there. */
export type MainPage = "library" | "sfx" | "motions";

export interface Workspace {
  id: WorkspaceId;
  label: string;
  icon: IconName;
  browser: readonly BrowserPart[];
  /** Its tabs, by id (apps/studio/tabnames.ts), in the order the shell's tab rows have them. */
  inspector: readonly string[];
  dock: readonly string[];
  /** Its page in the main region, in place of the 3D view until something plays; none: the picture. */
  main?: MainPage;
  stage: StageMode;
  transport: TransportMode;
  /** The kinds of item its tree lists; an item of another kind can still be chosen (a link, the palette). */
  items: readonly ItemKind[];
}

/** The workspaces, in the order of their keys (Alt+1 .. Alt+8). Ghi chú and Hiệu năng are in every one. */
export const WORKSPACES: readonly Workspace[] = [
  // Studio v3 W2: the book, the rig and the materials of the item on stage, and HU13 the values of those materials to try; its LOD levels beside Hiệu năng. No clip list.
  { id: "character", label: t("Character"), icon: "user", browser: ["tree"], inspector: ["book", "rig", "materials", "shader", "notes"], dock: ["performance", "lod"], stage: "light", transport: "always", items: ["character", "boss", "weapon", "local"] },
  // Round A3: Xưởng nhân vật (apps/studio/avatar/): the project's characters in the browser, the steps over the viewport,
  // the step on view and the VRM's information in the inspector, the agent's progress in the dock; no tree. The id stays
  // `charakuru` for old links (docs/planning/charakuru.md, decision 1).
  { id: "charakuru", label: t("Character workshop"), icon: "shirt", browser: ["charakuru"], inspector: ["step", "vrm", "notes"], dock: ["progress", "performance"], stage: "light", transport: "never", items: [] },
  // UX9: Soi clip is the first tab, the notes last, as in every workspace.
  // W4: a one-row picker over the clip list, no full tree; its cutscenes went with Rin (R0), the kind stays for new ones.
  { id: "animation", label: t("Animation"), icon: "film", browser: ["picker", "clips"], inspector: ["clip", "reference", "notes"], dock: ["timeline", "performance", "motion", "versions", "measure"], stage: "light", transport: "always", items: ["character", "boss", "cutscene", "local"] },
  // UX10: the one-row picker over the moves, as in Hoạt ảnh, in place of the full tree.
  // Studio v3 W6: authoring a character's moves (layers, shader, dossier, timeline). No room, Twin Casts or test source:
  // those are the Thư viện VFX's, and the two share no tab but Ghi chú and Hiệu năng (tests/lib/studio-ui-workspaces.mjs).
  { id: "vfx", label: t("Skill VFX"), icon: "sparkles", browser: ["picker", "moves"], inspector: ["shader", "skill", "reference", "notes"], dock: ["timeline", "performance", "compare", "measure", "dossier"], stage: "light", transport: "always", items: ["character", "boss", "skill"] },
  { id: "sfx", label: t("SFX library"), icon: "audioLines", browser: ["sfx"], inspector: ["sound", "notes"], main: "sfx", dock: ["performance"], stage: "light", transport: "never", items: [] },
  // Studio v3 W6: the test rooms (a room opens here, wherever it is asked from, and closes when another workspace opens),
  // the test sources and the reference cards. UX11: the cards and the rooms are one grid in the main region.
  { id: "library", label: t("VFX library"), icon: "library", browser: ["rooms"], main: "library", inspector: ["effect", "notes"], dock: ["performance"], stage: "dark", transport: "effect", items: [] },
  // Studio v3 W7: the fighter (since 2026-12-21 the stand-in) against an opponent; the browser is the practice controls (apps/studio/arenas/practice-panel.ts:
  // fighter, opponent, test backdrop, the fight's buttons, "HUD trận đấu"), no tree; the Kiểm thử tab first.
  { id: "arena", label: t("Training room"), icon: "swords", browser: ["practice"], inspector: ["checks", "notes"], dock: ["performance"], stage: "light", transport: "effect", items: [] },
  // ML8: the motions of the library and of the project's shelf, as cards (apps/studio/motions/page.ts). A press tries one on who stands
  // on the stage, and the picker says who that is.
  { id: "motions", label: t("Motion library"), icon: "footprints", browser: ["picker", "motions"], main: "motions", inspector: ["entry", "notes"], dock: ["performance"], stage: "light", transport: "effect", items: ["character", "boss", "local"] },
];

/** The rail's groups (UX4). Its order is the user's of 2026-12-22; Alt+1 .. Alt+8 keep the order of WORKSPACES. */
export const RAIL: readonly { label: string; items: readonly WorkspaceId[] }[] = [
  { label: t("Create"), items: ["character", "charakuru"] },
  { label: t("Animate and fight"), items: ["animation", "vfx", "arena"] },
  { label: t("Library"), items: ["motions", "sfx", "library"] },
];

/** Other names a workspace answers to: the ?practice flag's, the VRM workshop's and its label before A3. (The old drawer
 *  "VFX" is the id.) */
const ALIASES: Record<string, WorkspaceId> = {
  practice: "arena", vrm: "charakuru", "xuong vrm": "charakuru", "xuong charakuru": "charakuru",
  // The label of the page's other language (L0 of docs/planning/languages.md), folded.
  characters: "character", "character workshop": "charakuru", "skill vfx": "vfx", "sfx library": "sfx", "vfx library": "library", "training room": "arena", "motion library": "motions",
  "nhan vat": "character", "xuong nhan vat": "charakuru", "hoat anh": "animation", "ky nang vfx": "vfx", "thu vien sfx": "sfx", "thu vien vfx": "library", "phong tap": "arena", "thu vien dong tac": "motions",
};

/** The workspace an id, a label ("Thư viện VFX", any case, with or without marks) or an old name stands for. */
export function workspaceOf(name: unknown): WorkspaceId | undefined {
  if (typeof name !== "string") return undefined;
  const want = fold(name.trim());
  return WORKSPACES.find((w) => w.id === want || fold(w.label) === want)?.id ?? ALIASES[want];
}

export const workspace = (id: WorkspaceId) => WORKSPACES.find((w) => w.id === id)!;

/** The one row of a project that lists no items: its stage, empty until a model or a character is chosen. */
export const STAGE_ITEM = "stage";
/** The grey figure, which every project has: motions are tried on it, and agents may see it. It is in the list once it was asked
 *  for (./mount/cast.ts). */
export const FIGURE_ITEM = "figure";

/** An item's kind from its id: `w:` weapons, `s:` cutscenes, `local:` models from this machine, `skill:` the dev
 *  rows; a boss is said by the caller (apps/studio/mount/browser.ts). */
export function kindOf(id: string, boss: boolean): ItemKind {
  const at = id.indexOf(":");
  const prefix = at < 0 ? "" : id.slice(0, at);
  if (prefix === "w") return "weapon";
  if (prefix === "s") return "cutscene";
  if (prefix === "local") return "local";
  if (prefix === "skill") return "skill";
  return boss ? "boss" : "character";
}
