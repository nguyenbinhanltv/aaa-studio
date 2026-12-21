/// <reference types="vite/client" />
// The old VRM workshop (Studio v3 W3): a 1:1 copy of the Charakuru kit's screens in apps/studio/vrm/, with a renderer of
// its own. Since round A3 the workspace `charakuru` is Xưởng nhân vật (apps/studio/avatar/); this old one opens over the
// viewport only on the dev server, with the command vrm.legacy, until round A9 deletes it with apps/studio/vrm/. It loads
// apps/studio/vrm/ (three-vrm, the FBX reader, the step screens) the first time; the public build drops the import.
import type { studioVrmWorkspace } from "./vrm/workspace";
import { h } from "./ui/dom";

type Host = Parameters<typeof studioVrmWorkspace>[0];
type Workspace = ReturnType<typeof studioVrmWorkspace>;

/** The old workshop runs on the dev server only; null on a build. */
export const CHARAKURU = import.meta.env.DEV ? { name: "Charakuru", sub: "Avatar VRM" } : null;

export function studioCharakuru(host: Host) {
  // The workshop's own root goes in here once loaded; display: contents keeps its place in the Studio's layout.
  const root = h("div", { class: "st-vrm-slot", style: "display: contents" });
  let ws: Workspace | null = null;
  let loading: Promise<Workspace> | null = null;
  let want = false;
  if (!CHARAKURU) return { root, shown: false, state: null, escape: () => false, show() {}, hide() {} };
  const load = () =>
    (loading ??= (import.meta.env.DEV ? import("./vrm/workspace") : Promise.reject(new Error("dev only"))).then((m) => {
      ws = m.studioVrmWorkspace(host);
      root.append(ws.root);
      return ws;
    }));
  return {
    root,
    get shown() {
      return ws?.shown ?? want;
    },
    get state() {
      return ws?.state ?? null;
    },
    escape() {
      return !!ws?.escape();
    },
    show() {
      want = true;
      void load().then(
        (w) => want && w.show(),
        (e) => {
          loading = null;
          want = false;
          console.error("VRM workshop", e);
        },
      );
    },
    hide() {
      want = false;
      ws?.hide();
    },
  };
}
