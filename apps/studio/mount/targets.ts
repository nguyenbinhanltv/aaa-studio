// What the Studio can open by id, taken out of apps/studio/studio.ts (U4.2): workspaces, tabs, panels and floating layers.
// What __studio.ui and the commands ui.show and ui.toggle open (plan section 6): "ws:<id>", "tab:<inspector tab>",
// "dock:<dock tab>", "panel:<browser | inspector | dock | scene | audio | layout>". A bare name finds any; a tab's id is in
// apps/studio/tabnames.ts, and the Vietnamese name it had as its id still opens it. HU21: "row:shader:<material key>|<uniform>"
// and "row:rig:<mesh>|<blendshape>" are finer than a tab: one setting in it, which comes into view with the focus on it. The old drawers'
// ids ("tab:Hoạt ảnh", "tab:VFX", "tab:Cảnh", "tab:Âm thanh", "tab:Lab", "dock:Rig", "dock:Shader") went in Studio v3
// F2 (v2 L8); a bare "VFX" or "Hoạt ảnh" is still its workspace.
import { t } from "../lang";
import { WORKSPACES, workspaceOf, type WorkspaceId } from "../workspaces";
import { tabId, tabName } from "../tabnames";
import { keyText } from "../ui/keymap";
import { reveal } from "../ui/reveal";
import type { PanelId } from "../ui/shell";
import { toast } from "../toast";
import type { Shell } from "./parts";

/** The tabs of the inspector whose settings have places of their own, and what gives the row of one (HU21). */
export type Rows = Record<"shader" | "rig", { row(id: string): HTMLElement | null }>;

export type Target = { kind: "row"; tab: keyof Rows; id: string } | { kind: "ws"; id: WorkspaceId } | { kind: "tab"; panel: "inspector" | "dock"; id: string } | { kind: "panel"; id: PanelId } | { kind: "pop"; id: string };

/** Of a tab that several workspaces have, the one it opens in when none of them shows; else the first that has it. Shader is
 *  first of all for the effects of the moves, where the project has some. */
const HOME: Record<string, WorkspaceId> = { shader: "vfx" };

export function targets({ sh, setWorkspace, has, rows, canvas }: {
  sh: Pick<Shell, "ws" | "tabs" | "pop" | "seen" | "open">;
  setWorkspace(id: WorkspaceId): void;
  /** The project has the workspace. */
  has(id: WorkspaceId): boolean;
  rows: Rows;
  /** The picture: a press on it is about something else than a setting. */
  canvas: HTMLElement;
}) {
  function panelOf(id: string): Target | null {
    const row = /^row:(shader|rig):(.+)$/s.exec(id);
    if (row) return { kind: "row", tab: row[1] as keyof Rows, id: row[2] };
    const m = /^(ws|tab|dock|panel):(.+)$/.exec(id);
    if (!m) {
      for (const kind of ["tab", "dock", "panel", "ws"]) {
        const at = panelOf(`${kind}:${id}`);
        if (at) return at;
      }
      return null;
    }
    const name = m[1] === "tab" || m[1] === "dock" ? tabId(m[2]) : m[2];
    if (m[1] === "ws") {
      const w = workspaceOf(name);
      return w ? { kind: "ws", id: w } : null;
    }
    if (m[1] === "tab") return sh.tabs.inspector.has(name) ? { kind: "tab", panel: "inspector", id: name } : null;
    // UX11: the cards' old dock tab, for links and notes: they are the workspace's page now.
    if (m[1] === "dock" && name === "Thư viện") return { kind: "ws", id: "library" }; // words: name
    if (m[1] === "dock" && name === "Đo âm") return { kind: "ws", id: "sfx" }; // words: name
    if (m[1] === "dock") return sh.tabs.dock.has(name) ? { kind: "tab", panel: "dock", id: name } : null;
    if (name === "browser" || name === "inspector" || name === "dock") return { kind: "panel", id: name };
    return sh.pop(name) ? { kind: "pop", id: name } : null;
  }
  const need = (id: unknown) => {
    const at = panelOf(String(id));
    if (!at) throw new Error("no such panel: " + id);
    return at;
  };
  const isShown = (at: Target) =>
    at.kind === "ws"
      ? sh.ws.peek() === at.id
      : at.kind === "row"
        ? rowNow() === `${at.tab}:${at.id}`
        : at.kind === "tab"
          ? sh.seen(at.panel).peek() && sh.tabs[at.panel].value() === at.id
          : at.kind === "panel"
            ? sh.seen(at.id).peek()
            : sh.pop(at.id)!.shown;
  /** Open a docked panel; in a window too small for it (ui/shell.ts, the viewport's least size) say so. */
  function openPanel(p: PanelId) {
    sh.open(p, true);
    if (!sh.seen(p).peek()) toast(keyText(t("This window is too small for the panel. Make it larger, or zoom the page out (Ctrl+−).")));
  }
  /** False, later, for a setting that is not there. */
  function showTarget(at: Target): void | Promise<boolean> {
    if (at.kind === "ws") setWorkspace(at.id);
    else if (at.kind === "row") {
      showTarget({ kind: "tab", panel: "inspector", id: at.tab });
      return reveal(() => rows[at.tab].row(at.id));
    } else if (at.kind === "tab") {
      // A tab another workspace has: go to the first one that shows it.
      const where = sh.tabs[at.panel].where(at.id),
        home = HOME[at.id];
      if (where.length && !where.includes(sh.ws.peek())) setWorkspace(home && has(home) ? home : where[0]);
      sh.tabs[at.panel].select(at.id);
      openPanel(at.panel);
    } else if (at.kind === "panel") openPanel(at.id);
    else sh.pop(at.id)!.set(true);
  }
  function hideTarget(at: Target) {
    if (at.kind === "ws") return;
    else if (at.kind === "row") sh.open("inspector", false);
    else if (at.kind === "tab") sh.open(at.panel, false);
    else if (at.kind === "panel") sh.open(at.id, false);
    else sh.pop(at.id)!.set(false);
  }
  // The setting the user is at: the last one that had the focus, until another thing of its panel has it, or the picture is
  // pressed. The way to the button that copies a link, to Ctrl+K and to a note leaves it.
  let last = "";
  document.addEventListener("focusin", (e) => {
    const to = e.target as HTMLElement,
      row = to.closest<HTMLElement>("[data-row]");
    if (row) last = row.dataset.row!;
    else if (to.closest('[data-ui="inspector"]')) last = "";
  });
  canvas.addEventListener("pointerdown", () => void (last = ""), true);
  /** "shader:<material key>|<uniform>" or "rig:<mesh>|<blendshape>" of that setting while it shows. */
  const rowNow = () => (last && document.querySelector<HTMLElement>(`[data-row="${CSS.escape(last)}"]`)?.checkVisibility() ? last : undefined);
  /** A setting a state names (false: it is not there). */
  const row = (id: string) => {
    const at = panelOf("row:" + id);
    return at?.kind === "row" ? showTarget(at)! : false;
  };
  /** A tab a state names (false: this Studio has none of that name). */
  const panelTab = (where: "inspector" | "dock", name: string | undefined) => {
    const id = name && tabId(name);
    if (!id || !sh.tabs[where].has(id)) return false;
    showTarget({ kind: "tab", panel: where, id });
    return true;
  };
  /** The rows of ui.show in Ctrl+K: the tabs a workspace the project `has` shows, and the floating layers. The workspaces are commands of their own. */
  const uiChoices = (has: (id: WorkspaceId) => boolean) => [
    ...(["inspector", "dock"] as const).flatMap((p) => sh.tabs[p].ids().filter((id) => sh.tabs[p].where(id).some(has)).map((id) => ({ args: `${p === "inspector" ? "tab" : "dock"}:${id}`, label: t("{name} tab", { name: tabName(id) }) }))),
    { args: "panel:scene", label: t("Scene layer") },
    { args: "panel:audio", label: t("Volume panel") },
    { args: "panel:layout", label: t("Panel layout layer") },
  ].filter((c) => panelOf(c.args)); // a project without sound has no Bảng âm lượng
  /** Studio v3 F2: every workspace and every tab the shell has, in the rail's and the tab rows' order. */
  const list = () => [
    ...WORKSPACES.map((w) => "ws:" + w.id),
    ...sh.tabs.inspector.ids().map((n) => "tab:" + n),
    ...sh.tabs.dock.ids().map((n) => "dock:" + n),
    ...["browser", "inspector", "dock", "scene", "audio"].map((n) => "panel:" + n),
  ];
  return { panelOf, need, isShown, openPanel, showTarget, hideTarget, panelTab, row, rowNow, uiChoices, list };
}
