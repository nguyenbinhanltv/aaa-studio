// Studio v2 L1: window.__studio, version 2. Every version 1 member stays as it was (tests/contracts/studio-api-v1.json);
// version 2 adds `version`, `commands` (the table of src/studio/ui/commands.ts) and `ui` (panels by id).
// L3b adds `tasks` (the long jobs of src/studio/ui/tasks.ts); L6 adds `history` (undo and redo); L7 adds `snapshot`,
// `restore` and `link` (src/studio/state.ts) and `palette` (Ctrl+K).
import { commands, type CommandInfo } from "./ui/commands";
import { cancelTask, taskInfo } from "./ui/tasks";
import { history } from "./ui/history";
import type { StudioState } from "./state";
import type { Workspace } from "./workspaces";

/** Panels by id (Studio v2 L4, the docked shell): `ws:<workspace>` ("ws:vfx"), `tab:<inspector tab>` ("tab:Ghi chú"),
 *  `dock:<dock tab>` ("dock:Hiệu năng"), `panel:<region or floating layer>` ("panel:inspector", "panel:scene").
 *  A bare name finds a tab, a dock tab, a panel, then a workspace by id or label. The old drawers' ids stay as
 *  aliases until L8: "tab:Hoạt ảnh", "tab:VFX", "tab:Cảnh", "tab:Âm thanh", "tab:Lab", "dock:Rig", "dock:Shader". */
export interface StudioUi {
  /** The component kit page (Studio v2 L3a), loaded on first call. */
  kit(): Promise<unknown>;
  show(id: string): Promise<void>;
  /** Open it, or close it when it is open. */
  toggle(id: string): Promise<void>;
  has(id: string): boolean;
  list(): string[];
  /** The part of the window no panel covers, where the subject stands. */
  viewport(): DOMRect;
  /** Studio v3 W1: the workspace now and its contract: browser parts, tabs, stage mode, the kinds its tree lists. */
  workspace(): Workspace;
}
export interface StudioApi {
  version: "2.0.0";
  commands: { list(): CommandInfo[]; has(id: string): boolean; run(id: string, args?: unknown): Promise<unknown> };
  ui: StudioUi;
  /** Long jobs running now ("Đo tất cả", "Quét tất cả", the Compare buttons): n of N done, and their stop. */
  tasks: { list(): { id: string; label: string; done: number; total: number }[]; cancel(id: string): void };
  /** Studio v2 L6: undo and redo (src/studio/ui/history.ts), as Ctrl+Z and Ctrl+Shift+Z do; false when there was
   *  nothing to take back. `list()`: the labels of both stacks, oldest first. */
  history: { undo(): boolean; redo(): boolean; list(): { undo: string[]; redo: string[] } };
  /** Studio v2 L7 (src/studio/state.ts): where the Studio is, whole; back to such a state, part by part in a fixed
   *  order (which parts went and which could not); the address that opens it there (now by default). */
  snapshot(): StudioState;
  restore(s: Partial<StudioState>): Promise<{ applied: string[]; skipped: string[] }>;
  link(s?: StudioState): string;
  /** The Ctrl+K palette: open, close, and type in it (the rows that show). `run(id)` runs a row by the id find() gives
   *  ("camera.shot#1", a choice with its argument), open or not, and settles when the command does (Studio v3 F1). */
  palette: { open(): void; close(): void; readonly shown: boolean; find(text: string): { id: string; label: string; disabled: boolean }[]; run(id: string): Promise<unknown> };
}
export type StateApi = Pick<StudioApi, "snapshot" | "restore" | "link" | "palette">;

/** The version 1 members, plus version 2's. */
export function studioApi<V extends object>(v1: V, ui: StudioUi, state: StateApi): V & StudioApi {
  const v2: StudioApi = {
    ...state,
    version: "2.0.0",
    commands: { list: () => commands.list(), has: (id) => commands.has(id), run: (id, args) => commands.run(id, args) },
    ui,
    tasks: { list: taskInfo, cancel: cancelTask },
    history: { undo: () => history.undo(), redo: () => history.redo(), list: () => history.list() },
  };
  return Object.assign(v1, v2);
}
