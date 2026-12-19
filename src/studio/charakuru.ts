/// <reference types="vite/client" />
// Charakuru / VRM workshop in the Studio (dev server only): the tree row, and a stand-in for the workshop that loads
// src/studio/vrm/ (three-vrm, the FBX reader, the step screens) the first time the row is opened. The Studio's first
// load and ?qa never fetch that chunk, and the public build drops the import with the row.
import type { studioVrmWorkspace } from "./vrm/workspace";
import { h } from "./ui/dom";

type Host = Parameters<typeof studioVrmWorkspace>[0];
type Workspace = ReturnType<typeof studioVrmWorkspace>;

export const CHARAKURU_ROW = import.meta.env.DEV ? { id: "t:charakuru", group: "Công cụ", name: "Charakuru", sub: "Avatar VRM" } : null;

export function studioCharakuru(host: Host) {
  // The workshop's own root goes in here once loaded; display: contents keeps its place in the Studio's layout.
  const root = h("div", { class: "st-vrm-slot", style: "display: contents" });
  let ws: Workspace | null = null;
  let loading: Promise<Workspace> | null = null;
  let want = false;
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
