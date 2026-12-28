// Which workspaces the open project can use, from what it contributes and declares (docs/architecture/overview.md#project-api).
// A workspace that would be empty or fake without its capability is not offered: its rail tab is hidden, its command
// is off with the reason, and a link that names it opens the default workspace instead.
import { t } from "../lang";
import type { ProjectSession } from "./lifecycle";
import type { WorkspaceId } from "../workspaces";
import { onlyLook } from "./shared";

const NEEDS: Record<WorkspaceId, (s: ProjectSession) => boolean> = {
  character: () => true,
  animation: () => true,
  // Xưởng nhân vật works on the project's avatar routes.
  charakuru: (s) => s.declares("avatar"),
  // Kỹ năng VFX lists the project's moves.
  vfx: (s) => Object.values(s.caps.effects?.moves ?? {}).some((list) => list.length > 0),
  // Thư viện VFX is the Studio's own, in every project. Whoever only looks changes nothing, so it does not open for them.
  library: () => !onlyLook(),
  // So are the motions, and what one does there is to give them to a character.
  motions: () => !onlyLook(),
  sfx: (s) => !!s.caps.audio,
  arena: (s) => !!s.caps.practice,
};
const WHY: Record<WorkspaceId, string> = {
  character: "",
  animation: "",
  charakuru: t("The project declares no \"avatar\""),
  vfx: t("The project has no moves yet"),
  library: "",
  motions: "",
  sfx: t("The project has no sounds yet"),
  arena: t("The project has no Training room"),
};

export function workspaceAccess(session: ProjectSession) {
  const open = new Set((Object.keys(NEEDS) as WorkspaceId[]).filter((id) => NEEDS[id](session)));
  return {
    has: (id: WorkspaceId) => open.has(id),
    /** Why a workspace is not offered, in a few words (undefined when it is). */
    why(id: WorkspaceId) {
      if (open.has(id)) return undefined;
      if (id === "charakuru" || id === "library" || id === "motions") {
        const only = onlyLook();
        if (only) return only;
      }
      return WHY[id];
    },
  };
}
