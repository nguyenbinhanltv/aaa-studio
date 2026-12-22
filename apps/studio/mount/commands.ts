// The shell's own commands; taken out of apps/studio/studio.ts (U4.2). mount() adds them beside those of the other parts,
// in the order Ctrl+K lists them.
import type { studioGuide } from "../guide";
import type { studioNotes } from "../notes";
import type { Shot } from "../stagekit/shots";
import { toast } from "../toast";
import type { Command } from "../ui/commands";
import { history } from "../ui/history";
import { WORKSPACES, workspaceOf, type WorkspaceId } from "../workspaces";
import type { Moves } from "./moves";
import type { Camera, Shell, Timeline } from "./parts";
import type { targets } from "./targets";

/** Sound, undo and redo, the guide, Esc and R. */
export function pageCommands(o: {
  sh: Pick<Shell, "closeFloating">;
  guide: ReturnType<typeof studioGuide>;
  notes(): Pick<ReturnType<typeof studioNotes>, "writing" | "close">;
  /** Esc empties the tree's search first. */
  tree: { clear(): boolean };
  moves: Pick<Moves, "last" | "of" | "run">;
  tl: Pick<Timeline, "clip" | "pick">;
  /** The Phòng tập's keys, before R. */
  room: Command[];
}): Command[] {
  const { sh, guide, tree, moves, tl } = o;
  return [
    { id: "audio.mute", title: "Tắt hoặc bật tiếng", group: "Âm thanh", keys: ["M"], scope: ["global", "captured"], dialog: true, run: () => document.getElementById("mute")?.click() },
    // Studio v2 L6: undo and redo outside text fields (a text field keeps its own Ctrl+Z).
    {
      id: "history.undo",
      title: "Hoàn tác",
      group: "Sửa",
      keys: ["Ctrl+Z"],
      enabled: () => history.list().undo.length > 0,
      why: () => "chưa có gì để hoàn tác",
      run() {
        const label = history.list().undo.at(-1);
        const ok = history.undo();
        if (ok) toast(`Đã hoàn tác: ${label}`);
        return ok;
      },
    },
    {
      id: "history.redo",
      title: "Làm lại",
      group: "Sửa",
      keys: ["Ctrl+Shift+Z", "Ctrl+Y"],
      enabled: () => history.list().redo.length > 0,
      why: () => "chưa có gì để làm lại",
      run() {
        const label = history.list().redo.at(-1);
        const ok = history.redo();
        if (ok) toast(`Đã làm lại: ${label}`);
        return ok;
      },
    },
    { id: "guide.toggle", title: "Mở hoặc đóng hướng dẫn", group: "Trợ giúp", keys: ["?", "H"], dialog: true, enabled: () => !o.notes().writing, run: () => guide.toggle() },
    {
      id: "ui.escape",
      title: "Đóng hướng dẫn, ghi chú hoặc lớp nổi đang mở",
      group: "Điều hướng",
      keys: ["Escape"],
      scope: ["global", "text"],
      dialog: true,
      run() {
        if (o.notes().writing) o.notes().close();
        else if (guide.shown) guide.close();
        else if (tree.clear()) return;
        // Studio v2 L4: Esc closes floating layers only ("Cảnh", "Âm thanh", the browser where it floats); panels stay.
        else if (sh.closeFloating()) return;
        // Nothing floating: the focus goes back to the stage.
        else (document.activeElement as HTMLElement | null)?.blur?.();
      },
    },
    ...o.room,
    {
      id: "play.replay",
      title: "Phát lại clip hoặc chiêu đang chọn",
      group: "Phát",
      keys: ["R"],
      run() {
        if (tl.clip) tl.pick(tl.clip);
        else if (moves.last && moves.of().includes(moves.last)) moves.run(moves.last);
      },
    },
  ];
}

/** The camera, Dự án, workspaces, panels and regions. */
export function shellCommands(o: {
  sh: Pick<Shell, "seen" | "open" | "bare" | "labels" | "focusRegion">;
  access: { has(id: WorkspaceId): boolean; why(id: WorkspaceId): string | undefined };
  cam: Pick<Camera, "setShot" | "spin">;
  /** The camera's buttons follow. */
  sync(): void;
  opens: ReturnType<typeof targets>;
  setWorkspace(id: WorkspaceId): void;
}): Command[] {
  const { sh, access, cam, sync, setWorkspace } = o;
  const { need, isShown, openPanel, showTarget, hideTarget } = o.opens;
  return [
    { id: "camera.shot", title: "Góc máy", group: "Camera", run: (s) => (cam.setShot(s as Shot), sync()) },
    { id: "camera.spin", title: "Tự quay vòng", group: "Camera", run: () => ((cam.spin = !cam.spin), sync()) },
    { id: "project.edit", title: "Dự án · Tài nguyên", group: "Điều hướng", run: async () => (await import("../project/panel")).openProject(true) },
    { id: "ui.show", title: "Mở workspace, tab, bảng hoặc lớp nổi", group: "Điều hướng", run: (id) => showTarget(need(id)) },
    {
      id: "ui.toggle",
      title: "Mở, hoặc đóng khi đang mở",
      group: "Điều hướng",
      run(id) {
        const t = need(id);
        if (isShown(t)) hideTarget(t);
        else showTarget(t);
      },
    },
    // Studio v2 L4: workspaces (Alt+1 .. Alt+7 since Studio v3 W1), the panels, and F6 between the regions.
    {
      id: "ws.show",
      title: "Mở workspace theo id",
      group: "Điều hướng",
      run(id) {
        const w = workspaceOf(id);
        if (!w) throw new Error("no such workspace: " + id);
        setWorkspace(w);
      },
    },
    ...WORKSPACES.map((w, i): Command => ({ id: "ws." + w.id, title: "Workspace " + w.label, group: "Điều hướng", keys: [`Alt+${i + 1}`], scope: ["global", "text"], enabled: () => access.has(w.id), why: () => access.why(w.id), run: () => setWorkspace(w.id) })),
    { id: "panel.toggle", title: "Hiện hoặc ẩn bảng Danh mục, Thuộc tính hoặc Công cụ đo", group: "Điều hướng", run: (id) => (id === "browser" || id === "inspector" || id === "dock") && (sh.seen(id).peek() ? sh.open(id, false) : openPanel(id)) },
    { id: "panels.toggle", title: "Ẩn hoặc hiện mọi bảng", group: "Điều hướng", keys: ["Ctrl+\\"], scope: ["global", "text"], run: () => sh.bare() },
    { id: "rail.labels", title: "Hiện hoặc ẩn chữ ở thanh bên", group: "Điều hướng", run: () => sh.labels() },
    { id: "region.next", title: "Sang vùng kế", group: "Điều hướng", keys: ["F6"], scope: ["global", "text"], run: () => sh.focusRegion(1) },
    { id: "region.prev", title: "Về vùng trước", group: "Điều hướng", keys: ["Shift+F6"], scope: ["global", "text"], run: () => sh.focusRegion(-1) },
  ];
}
