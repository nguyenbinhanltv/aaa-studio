// Studio v2 L1: window.__studio, version 2. Every version 1 member stays as it was (tests/contracts/studio-api.json);
// version 2 adds `version`, `commands` (the table of apps/studio/ui/commands.ts) and `ui` (panels by id).
// L3b adds `tasks` (the long jobs of apps/studio/ui/tasks.ts); L6 adds `history` (undo and redo); L7 adds `snapshot`,
// `restore` and `link` (apps/studio/state.ts) and `palette` (Ctrl+K). Version 3 (Studio v3 F2, v2's L8) drops one
// version 1 member, `safe` (the viewport cell: `ui.viewport()`), and the old drawers' ids of `ui`.
import { commands, keyConflicts, type CommandInfo, type KeyConflict } from "./ui/commands";
import { cancelTask, taskInfo } from "./ui/tasks";
import { history } from "./ui/history";
import type { StudioState } from "./state";
import type { Workspace } from "./workspaces";

/** Panels by id (Studio v2 L4, the docked shell): `ws:<workspace>` ("ws:vfx"), `tab:<inspector tab>` ("tab:notes"),
 *  `dock:<dock tab>` ("dock:performance"), `panel:<region or floating layer>` ("panel:inspector", "panel:scene").
 *  A bare name finds a tab, a dock tab, a panel, then a workspace by id or label;
 *  the ids of the tabs are in tabnames.ts, and their old Vietnamese names still open them. The old drawers' ids ("tab:Lab",
 *  "dock:Rig", ...) went in version 3. */
export interface StudioUi {
  /** The component kit page (Studio v2 L3a), loaded on first call. */
  kit(): Promise<unknown>;
  show(id: string): Promise<void>;
  /** Open it, or close it when it is open. */
  toggle(id: string): Promise<void>;
  has(id: string): boolean;
  list(): string[];
  /** Show the stage where the workspace has a page of its own over it (UX11), or that page again. */
  stage(on: boolean): void;
  /** The part of the window no panel covers, where the subject stands. */
  viewport(): DOMRect;
  /** Studio v3 W1: the workspace now and its contract: browser parts, tabs, stage mode, the kinds its tree lists. */
  workspace(): Workspace;
}
export interface StudioApi {
  version: "3.0.0";
  /** U3.12: `conflicts()` lists the pairs of commands one key press could both reach (none, or the keys test fails);
   *  given a table of its own (`list()` rows with keys added), it checks that one instead. */
  commands: { list(): CommandInfo[]; has(id: string): boolean; run(id: string, args?: unknown): Promise<unknown>; conflicts(list?: Pick<CommandInfo, "id" | "keys" | "scope">[]): KeyConflict[] };
  ui: StudioUi;
  /** Long jobs running now ("Đo tất cả", "Quét tất cả", the Compare buttons): n of N done, and their stop. */
  tasks: { list(): { id: string; label: string; done: number; total: number }[]; cancel(id: string): void };
  /** Studio v2 L6: undo and redo (apps/studio/ui/history.ts), as Ctrl+Z and Ctrl+Shift+Z do; false when there was
   *  nothing to take back, a promise when the step asks a server (false when it was refused). `list()`: the labels of both stacks, oldest first. U4.4: all three act on the scope now (the
   *  project, the workspace and the item, or the workshop's character); `rows()` lists every entry with its scope and
   *  whether it is of the scope now. */
  history: { undo(): boolean | Promise<boolean>; redo(): boolean | Promise<boolean>; list(): { undo: string[]; redo: string[] }; rows(): ReturnType<typeof history.rows> };
  /** Studio v2 L7 (apps/studio/state.ts): where the Studio is, whole; back to such a state, part by part in a fixed
   *  order (which parts went and which could not); the address that opens it there (now by default). */
  snapshot(): StudioState;
  restore(s: Partial<StudioState>): Promise<{ applied: string[]; skipped: string[] }>;
  link(s?: StudioState): string;
  /** The Ctrl+K palette: open, close, and type in it (the rows that show, best match first since U3.12). `run(id)` runs
   *  a row by the id find() gives ("camera.shot#portrait": a choice, by its argument since U3.12), open or not, and
   *  settles when the command does (Studio v3 F1). */
  palette: { open(): void; close(): void; readonly shown: boolean; find(text: string): { id: string; label: string; disabled: boolean }[]; run(id: string): Promise<unknown> };
}
export type StateApi = Pick<StudioApi, "snapshot" | "restore" | "link" | "palette">;

/** The version 1 members (less `safe`, since version 3), plus version 2's. */
export function studioApi<V extends object>(v1: V, ui: StudioUi, state: StateApi): V & StudioApi {
  const v2: StudioApi = {
    ...state,
    version: "3.0.0",
    commands: { list: () => commands.list(), has: (id) => commands.has(id), run: (id, args) => commands.run(id, args), conflicts: (list) => (list ? keyConflicts(list) : commands.conflicts()) },
    ui,
    tasks: { list: taskInfo, cancel: cancelTask },
    history: { undo: () => history.undo(), redo: () => history.redo(), list: () => history.list(), rows: () => history.rows() },
  };
  return Object.assign(v1, v2);
}
