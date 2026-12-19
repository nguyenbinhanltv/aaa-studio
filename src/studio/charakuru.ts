/// <reference types="vite/client" />
// Charakuru in the Studio (dev server only): the kit's own app, shown in a frame from its
// own port, with the stage stopped behind it. The kit lives outside this repo and is never
// changed or bundled; tools/vite-charakuru.ts finds and starts it. See docs/studio.md.
import { bind, commands } from "./ui/commands";

/** The tree's row: only where the dev server can start the kit. */
export const CHARAKURU_ROW = import.meta.env.DEV
  ? { id: "t:charakuru", group: "Công cụ", name: "Charakuru", sub: "Avatar VRM" }
  : null;

interface Status {
  state: "running" | "stopped" | "unconfigured";
  port: number;
  url: string;
  ours: boolean;
  kit: string;
  data: string;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = "") => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

const call = async (path: string, post = false): Promise<Status> => {
  // X-Studio: the dev server refuses a POST without it (tools/vite-charakuru.ts).
  const r = await fetch("/__charakuru/" + path, post ? { method: "POST", headers: { "X-Studio": "1" } } : {});
  const data = await r.json();
  if (!r.ok) throw new Error(data.error ?? r.statusText);
  return data;
};

export function studioCharakuru(host: {
  /** Playback rate of the stage (0 stops it); without an argument, just read it. */
  rate(r?: number): number;
  canvas: HTMLCanvasElement;
  /** Left edge of the area to cover (right of the tree). */
  left(): number;
  /** Back to the stage's item. */
  leave(): void;
}) {
  const root = el("section", "st-charakuru");
  root.hidden = true;
  root.setAttribute("aria-label", "Charakuru");
  const bar = el("header", "st-ck-bar"),
    state = el("span", "st-ck-state"),
    start = el("button", "", "▶ Khởi động"),
    tab = el("button", "", "↗ Mở tab riêng"),
    folder = el("button", "", "📁 Thư mục dữ liệu"),
    stop = el("button", "", "■ Dừng"),
    close = el("button", "st-ck-close", "✕");
  start.title = "Chạy app Charakuru (node server.mjs trong thư mục kit)";
  stop.title = "Dừng app Charakuru mà Studio đã bật";
  close.title = "Về sân khấu";
  bar.append(el("strong", "", "Charakuru"), state, start, tab, folder, stop, close);
  const body = el("div", "st-ck-body"),
    note = el("div", "st-ck-note");
  body.append(note);
  root.append(bar, body);

  let frame: HTMLIFrameElement | null = null;
  let shown = false;
  let rateBefore = 1;
  let last: Status | null = null;

  function say(lines: string[]) {
    frame?.remove();
    frame = null;
    note.hidden = false;
    note.replaceChildren(...lines.map((l) => el("p", "", l)));
  }

  function draw(s: Status) {
    last = s;
    start.hidden = s.state !== "stopped";
    stop.hidden = !(s.state === "running" && s.ours);
    tab.disabled = s.state !== "running";
    folder.disabled = s.state === "unconfigured";
    state.textContent =
      s.state === "running" ? `đang chạy · cổng ${s.port}` : s.state === "stopped" ? "chưa chạy" : "chưa cấu hình";
    root.dataset.state = s.state;
    if (s.state === "running") {
      note.hidden = true;
      if (!frame || frame.dataset.url !== s.url) {
        frame?.remove();
        frame = el("iframe", "st-ck-frame");
        frame.title = "Charakuru";
        // The kit copies its requests for the agent to the clipboard.
        frame.allow = "clipboard-read; clipboard-write";
        frame.dataset.url = s.url;
        frame.src = s.url;
        body.append(frame);
      }
      return;
    }
    if (s.state === "stopped")
      say(["Charakuru chưa chạy.", "Bấm ▶ Khởi động: Studio chạy app của kit ở " + s.kit + "."]);
    else
      say([
        "Chưa cấu hình Charakuru.",
        "Đặt đường dẫn kit trong studio.local.json ở gốc dự án: {\"charakuru\": {\"kit\": \"D:/METAGRIT/charakuru\", \"data\": \"D:/charakuru-data\"}}, hoặc biến môi trường CHARAKURU_DIR, rồi chạy lại npm run dev.",
      ]);
  }

  async function run(what: () => Promise<Status>, busy = "") {
    if (busy) state.textContent = busy;
    try {
      draw(await what());
    } catch (e) {
      state.textContent = "lỗi";
      say(["Không làm được: " + (e instanceof Error ? e.message : String(e))]);
    }
  }

  // Studio v2 L1: the bar's buttons as commands.
  const group = "Charakuru";
  commands.add(
    { id: "charakuru.start", title: start.title, group, run: () => run(() => call("start", true), "đang khởi động…") },
    { id: "charakuru.stop", title: stop.title, group, run: () => run(() => call("stop", true)) },
    { id: "charakuru.folder", title: "Mở thư mục dữ liệu", group, run: () => fetch("/__charakuru/folder", { method: "POST", headers: { "X-Studio": "1" } }) },
    { id: "charakuru.tab", title: "Mở Charakuru trong tab riêng", group, run: () => last?.url && open(last.url, "_blank") },
    { id: "charakuru.close", title: close.title, group, run: () => host.leave() },
  );
  for (const [b, id] of [[start, "start"], [stop, "stop"], [folder, "folder"], [tab, "tab"], [close, "close"]] as const) bind(b, "charakuru." + id);

  return {
    root,
    get shown() {
      return shown;
    },
    get state() {
      return last?.state ?? null;
    },
    /** Shows the kit's app; the stage stops and is not drawn behind it. */
    show() {
      if (shown) return;
      shown = true;
      rateBefore = host.rate();
      host.rate(0);
      host.canvas.style.visibility = "hidden";
      root.style.left = host.left() + "px";
      root.hidden = false;
      void run(() => call("status"), "đang kiểm…");
    },
    /** Back to the stage. The frame goes, so the kit's own 3D view stops too (the kit saves as it goes). */
    hide() {
      if (!shown) return;
      shown = false;
      root.hidden = true;
      frame?.remove();
      frame = null;
      host.canvas.style.visibility = "";
      host.rate(rateBefore);
    },
  };
}
