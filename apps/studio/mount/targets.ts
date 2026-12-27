// What the Studio can open by id, taken out of apps/studio/studio.ts (U4.2): workspaces, tabs, panels and floating layers.
// What __studio.ui and the commands ui.show and ui.toggle open (plan section 6): "ws:<id>", "tab:<inspector tab>",
// "dock:<dock tab>", "panel:<browser | inspector | dock | scene | audio | layout>". A bare name finds any; a tab's id is in
// apps/studio/tabnames.ts, and the Vietnamese name it had as its id still opens it. The old drawers'
// ids ("tab:Hoạt ảnh", "tab:VFX", "tab:Cảnh", "tab:Âm thanh", "tab:Lab", "dock:Rig", "dock:Shader") went in Studio v3
// F2 (v2 L8); a bare "VFX" or "Hoạt ảnh" is still its workspace.
import { t } from "../lang";
import { WORKSPACES, workspaceOf, type WorkspaceId } from "../workspaces";
import { tabId, tabName } from "../tabnames";
import { keyText } from "../ui/keymap";
import type { PanelId } from "../ui/shell";
import { toast } from "../toast";
import type { Shell } from "./parts";

export type Target = { kind: "ws"; id: WorkspaceId } | { kind: "tab"; panel: "inspector" | "dock"; id: string } | { kind: "panel"; id: PanelId } | { kind: "pop"; id: string };

/** Of a tab that several workspaces have, the one it opens in when none of them shows; else the first that has it. Shader is
 *  first of all for the effects of the moves, where the project has some. */
const HOME: Record<string, WorkspaceId> = { shader: "vfx" };

export function targets({ sh, setWorkspace, has }: { sh: Pick<Shell, "ws" | "tabs" | "pop" | "seen" | "open">; setWorkspace(id: WorkspaceId): void; /** The project has the workspace. */ has(id: WorkspaceId): boolean }) {
  function panelOf(id: string): Target | null {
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
  function showTarget(at: Target) {
    if (at.kind === "ws") setWorkspace(at.id);
    else if (at.kind === "tab") {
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
    else if (at.kind === "tab") sh.open(at.panel, false);
    else if (at.kind === "panel") sh.open(at.id, false);
    else sh.pop(at.id)!.set(false);
  }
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
  return { panelOf, need, isShown, openPanel, showTarget, hideTarget, panelTab, uiChoices, list };
}
