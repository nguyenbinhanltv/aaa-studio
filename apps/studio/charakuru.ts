/// <reference types="vite/client" />
// Charakuru / VRM workshop in the Studio: the Xưởng Charakuru workspace (Studio v3 W3). On the dev server choosing
// the workspace opens the workshop, which loads apps/studio/vrm/ (three-vrm, the FBX reader, the step screens) the first
// time; the Studio's first load and ?qa never fetch that chunk, and the public build drops the import. On a build the
// workspace shows, over the viewport, that the workshop runs only on the dev machine (`npm run dev`).
import type { studioVrmWorkspace } from "./vrm/workspace";
import { h } from "./ui/dom";
import { button } from "./ui/button";

type Host = Parameters<typeof studioVrmWorkspace>[0];
type Workspace = ReturnType<typeof studioVrmWorkspace>;

/** The workshop, as the top bar names it; null on a build, where it cannot run. */
export const CHARAKURU = import.meta.env.DEV ? { name: "Charakuru", sub: "Avatar VRM" } : null;

/** The workspace's browser: what the workshop is and its own commands (dev), or where it runs (build). */
export function charakuruPanel() {
  const p = (text: string) => h("p", null, text);
  const parts: (Node | string)[] = [
    h("strong", null, "Xưởng Charakuru"),
    p("Xưởng avatar VRM của kit Charakuru: kệ nhân vật VRM, các bước dựng và nhật ký công việc của agent."),
    ...(CHARAKURU
      ? [
          button({ variant: "bare", cmd: "vrm.create" }, "Nhân vật VRM mới"),
          button({ variant: "bare", cmd: "vrm.folder" }, "Mở thư mục dữ liệu"),
          button({ variant: "bare", cmd: "vrm.close" }, "Về sân khấu"),
        ]
      : [p("Chỉ chạy trên máy dev.")]),
  ];
  return h("section", { class: "sh-panel sh-empty st-ck-panel", data: { pane: "Xưởng Charakuru" } }, ...parts);
}

/** On a build: the notice over the viewport, in place of the workshop. */
function devOnly() {
  return h(
    "section",
    {
      class: "sh-panel sh-empty st-ck-dev",
      role: "note",
      "aria-label": "Xưởng Charakuru",
      hidden: true,
      // The viewport cell's box (--vp-*, written by ui/shell.ts), above the canvas.
      style: "position: fixed; left: var(--vp-left, 0px); top: var(--vp-top, 0px); width: var(--vp-width, 100%); height: var(--vp-height, 100%); z-index: 40; background: var(--background)",
    },
    h("strong", null, "Xưởng Charakuru chỉ chạy trên máy dev"),
    h("p", null, "Xưởng cần server Vite và kit Charakuru trên máy này. Mở Studio bằng lệnh:"),
    h("code", null, "npm run dev"),
  );
}

export function studioCharakuru(host: Host) {
  // The workshop's own root goes in here once loaded; display: contents keeps its place in the Studio's layout.
  const root = h("div", { class: "st-vrm-slot", style: "display: contents" });
  let ws: Workspace | null = null;
  let loading: Promise<Workspace> | null = null;
  let want = false;
  if (!CHARAKURU) {
    const note = devOnly();
    root.append(note);
    let rateBefore = 1;
    return {
      root,
      get shown() {
        return !note.hidden;
      },
      state: null,
      escape: () => false,
      show() {
        if (!note.hidden) return;
        note.hidden = false;
        // The stage behind the notice rests, as it does behind the workshop.
        rateBefore = host.rate();
        host.rate(0);
      },
      hide() {
        if (note.hidden) return;
        note.hidden = true;
        host.rate(rateBefore);
      },
    };
  }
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
