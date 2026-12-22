// Which workspaces the open project can use, from what it contributes and declares (docs/architecture/overview.md#project-api).
// A workspace that would be empty or fake without its capability is not offered: its rail tab is hidden, its command
// is off with the reason, and a link that names it opens the default workspace instead.
import type { ProjectSession } from "./lifecycle";
import type { WorkspaceId } from "../workspaces";

const NEEDS: Record<WorkspaceId, (s: ProjectSession) => boolean> = {
  character: () => true,
  animation: () => true,
  // Xưởng nhân vật works on the project's avatar routes.
  charakuru: (s) => s.declares("avatar"),
  // Kỹ năng VFX lists the project's moves.
  vfx: (s) => Object.values(s.caps.effects?.moves ?? {}).some((list) => list.length > 0),
  // Thư viện VFX: the project's rooms or casts, or the reference library it declares.
  library: (s) => !!s.caps.effects?.rooms?.length || !!s.caps.effects?.casts?.length || s.declares("vfx-library"),
  sfx: (s) => !!s.caps.audio,
  arena: (s) => !!s.caps.practice,
};
const WHY: Record<WorkspaceId, string> = {
  character: "",
  animation: "",
  charakuru: 'Dự án chưa khai báo "avatar"',
  vfx: "Dự án chưa có chiêu nào",
  library: "Dự án chưa có thư viện hiệu ứng",
  sfx: "Dự án chưa có âm thanh",
  arena: "Dự án chưa có Phòng tập",
};

export function workspaceAccess(session: ProjectSession) {
  const open = new Set((Object.keys(NEEDS) as WorkspaceId[]).filter((id) => NEEDS[id](session)));
  return {
    has: (id: WorkspaceId) => open.has(id),
    /** Why a workspace is not offered, in a few words (undefined when it is). */
    why: (id: WorkspaceId) => (open.has(id) ? undefined : WHY[id]),
  };
}
