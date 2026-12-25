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
  // Thư viện VFX: the project's rooms or casts, or the reference library it declares. Whoever only looks changes nothing.
  library: (s) => !!s.caps.effects?.rooms?.length || !!s.caps.effects?.casts?.length || (s.declares("vfx-library") && !onlyLook()),
  sfx: (s) => !!s.caps.audio,
  arena: (s) => !!s.caps.practice,
};
const WHY: Record<WorkspaceId, string> = {
  character: "",
  animation: "",
  charakuru: t("The project declares no \"avatar\""),
  vfx: t("The project has no moves yet"),
  library: t("The project has no effect library"),
  sfx: t("The project has no sounds yet"),
  arena: t("The project has no Training room"),
};

export function workspaceAccess(session: ProjectSession) {
  const open = new Set((Object.keys(NEEDS) as WorkspaceId[]).filter((id) => NEEDS[id](session)));
  // A project made in the Studio has the library whenever the build does (installed.ts).
  const made = session.project.entry === "/editor.html";
  return {
    has: (id: WorkspaceId) => open.has(id),
    /** The reference effects can be tried and placed here. */
    reference: open.has("library") && session.declares("vfx-library"),
    /** Why a workspace is not offered, in a few words (undefined when it is). */
    why(id: WorkspaceId) {
      if (open.has(id)) return undefined;
      if (id === "charakuru" || id === "library") {
        const only = onlyLook();
        if (only) return only;
      }
      return id === "library" && made ? t("This Studio was built without the effect library") : WHY[id];
    },
  };
}
