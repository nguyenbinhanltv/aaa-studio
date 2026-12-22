// What the Studio can open by id, taken out of apps/studio/studio.ts (U4.2): workspaces, tabs, panels and floating layers.
// What __studio.ui and the commands ui.show and ui.toggle open (plan section 6): "ws:<id>", "tab:<inspector tab>",
// "dock:<dock tab>", "panel:<browser | inspector | dock | scene | audio | layout>". A bare name finds any. The old drawers'
// ids ("tab:Hoạt ảnh", "tab:VFX", "tab:Cảnh", "tab:Âm thanh", "tab:Lab", "dock:Rig", "dock:Shader") went in Studio v3
// F2 (v2 L8); a bare "VFX" or "Hoạt ảnh" is still its workspace.
import { WORKSPACES, workspaceOf, type WorkspaceId } from "../workspaces";
import type { PanelId } from "../ui/shell";
import { toast } from "../toast";
import type { Shell } from "./parts";

export type Target = { kind: "ws"; id: WorkspaceId } | { kind: "tab"; panel: "inspector" | "dock"; id: string } | { kind: "panel"; id: PanelId } | { kind: "pop"; id: string };

export function targets({ sh, setWorkspace }: { sh: Pick<Shell, "ws" | "tabs" | "pop" | "seen" | "open">; setWorkspace(id: WorkspaceId): void }) {
  function panelOf(id: string): Target | null {
    const m = /^(ws|tab|dock|panel):(.+)$/.exec(id);
    if (!m) {
      for (const kind of ["tab", "dock", "panel", "ws"]) {
        const t = panelOf(`${kind}:${id}`);
        if (t) return t;
      }
      const w = WORKSPACES.find((x) => x.label === id);
      return w ? { kind: "ws", id: w.id } : null;
    }
    const name = m[2];
    if (m[1] === "ws") {
      const w = workspaceOf(name);
      return w ? { kind: "ws", id: w } : null;
    }
    if (m[1] === "tab") return sh.tabs.inspector.has(name) ? { kind: "tab", panel: "inspector", id: name } : null;
    // UX11: the cards' old dock tab, for links and notes: they are the workspace's page now.
    if (m[1] === "dock" && name === "Thư viện") return { kind: "ws", id: "library" };
    if (m[1] === "dock" && name === "Đo âm") return { kind: "ws", id: "sfx" };
    if (m[1] === "dock") return sh.tabs.dock.has(name) ? { kind: "tab", panel: "dock", id: name } : null;
    if (name === "browser" || name === "inspector" || name === "dock") return { kind: "panel", id: name };
    return sh.pop(name) ? { kind: "pop", id: name } : null;
  }
  const need = (id: unknown) => {
    const t = panelOf(String(id));
    if (!t) throw new Error("no such panel: " + id);
    return t;
  };
  const isShown = (t: Target) =>
    t.kind === "ws"
      ? sh.ws.peek() === t.id
      : t.kind === "tab"
        ? sh.seen(t.panel).peek() && sh.tabs[t.panel].value() === t.id
        : t.kind === "panel"
          ? sh.seen(t.id).peek()
          : sh.pop(t.id)!.shown;
  /** Open a docked panel; in a window too small for it (the viewport keeps 560 x 360) say so. */
  function openPanel(p: PanelId) {
    sh.open(p, true);
    if (!sh.seen(p).peek()) toast("Cửa sổ quá nhỏ để mở bảng này: viewport cần ít nhất 560 x 360.");
  }
  function showTarget(t: Target) {
    if (t.kind === "ws") setWorkspace(t.id);
    else if (t.kind === "tab") {
      // A tab another workspace has: go to the first one that shows it.
      const where = sh.tabs[t.panel].where(t.id);
      if (where.length && !where.includes(sh.ws.peek())) setWorkspace(where[0]);
      sh.tabs[t.panel].select(t.id);
      openPanel(t.panel);
    } else if (t.kind === "panel") openPanel(t.id);
    else sh.pop(t.id)!.set(true);
  }
  function hideTarget(t: Target) {
    if (t.kind === "ws") return;
    else if (t.kind === "tab") sh.open(t.panel, false);
    else if (t.kind === "panel") sh.open(t.id, false);
    else sh.pop(t.id)!.set(false);
  }
  /** A tab a state names (false: this Studio has none of that name). */
  const panelTab = (where: "inspector" | "dock", id: string | undefined) => {
    if (!id || !sh.tabs[where].has(id)) return false;
    showTarget({ kind: "tab", panel: where, id });
    return true;
  };
  /** The rows of ui.show and ui.toggle in Ctrl+K. */
  const uiChoices = () => [
    ...WORKSPACES.map((w) => ({ args: "ws:" + w.id, label: "Workspace " + w.label })),
    ...(["inspector", "dock"] as const).flatMap((p) => [...sh.tabs[p].list.querySelectorAll<HTMLElement>("[data-ui]")].map((t) => ({ args: t.dataset.ui!, label: `Tab ${t.dataset.ui!.slice(p === "inspector" ? 4 : 5)}` }))),
    { args: "panel:scene", label: "Lớp Cảnh" },
    { args: "panel:audio", label: "Bảng âm lượng" },
    { args: "panel:layout", label: "Lớp Bố cục bảng" },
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
