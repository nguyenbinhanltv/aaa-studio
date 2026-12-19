/// <reference types="vite/client" />
// Native VRM workshop in the Studio (dev server only). The kit's JSON API is mounted
// by tools/vite-vrm.ts; this file is the Vietnamese UI. See docs/studio.md.
import { commands } from "../ui/commands";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { field, input, textarea } from "../ui/field";
import { toast } from "../toast";
import { vrmApi, VrmError, type CharacterDetail, type CharacterSummary, type EarlyView } from "./api";
import { vrmView, type VrmView } from "./view";

export const VRM_ROW = import.meta.env.DEV
  ? { id: "t:charakuru", group: "Công cụ", name: "Charakuru", sub: "Avatar VRM" }
  : null;

const STEPS: [string, string][] = [
  ["source", "Nguồn"],
  ["images", "Ảnh"],
  ["candidates", "Mesh"],
  ["proportion", "Tỷ lệ"],
  ["rig", "Rig"],
  ["expressions", "Biểu cảm"],
  ["review", "Chạy thử"],
];

const IMAGE_LABEL: Record<string, string> = {
  "head-front": "Đầu trước",
  "head-left": "Đầu trái",
  "head-right": "Đầu phải",
  "head-back": "Đầu sau",
  "body-front": "Thân trước",
  "body-left": "Thân trái",
  "body-right": "Thân phải",
  "body-back": "Thân sau",
};

const NEXT_KIND: Record<string, { kind: string; label: string }> = {
  source: { kind: "images", label: "Nhờ vẽ 8 ảnh" },
  images: { kind: "models", label: "Nhờ dựng mesh" },
  candidates: { kind: "materials", label: "Nhờ tách UV và lắp" },
  proportion: { kind: "rig", label: "Nhờ rig" },
  rig: { kind: "expressions", label: "Nhờ biểu cảm" },
};

const say = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function studioVrmWorkspace(host: {
  rate(r?: number): number;
  canvas: HTMLCanvasElement;
  left(): number;
  leave(): void;
}) {
  const root = h("section", { class: "st-vrm" });
  root.hidden = true;
  root.setAttribute("aria-label", "Xưởng avatar VRM");

  const bar = h("header", { class: "st-vrm-bar" });
  const state = h("span", { class: "st-vrm-state" });
  const folderBtn = button({ variant: "bare", cmd: "vrm.folder" }, "Thư mục dữ liệu");
  const close = button({ variant: "bare", cmd: "vrm.close", label: "Về sân khấu", attrs: { class: "st-vrm-close", title: "Về sân khấu" } }, "✕");
  bar.append(h("strong", null, "Avatar VRM"), state, folderBtn, close);

  const shelf = h("div", { class: "st-vrm-shelf" });
  const stage = h("div", { class: "st-vrm-stage" });
  const panel = h("div", { class: "st-vrm-panel" });
  const body = h("div", { class: "st-vrm-body" }, shelf, stage, panel);
  root.append(bar, body);

  let shown = false;
  let rateBefore = 1;
  let view: VrmView | null = null;
  let chars: CharacterSummary[] = [];
  let openId = "";
  let detail: CharacterDetail | null = null;
  let early: EarlyView | null = null;
  let poll = 0;
  let polling = false;
  let lastState: string | null = null;

  function note(text: string) {
    stage.replaceChildren(h("p", { class: "st-vrm-empty" }, text));
  }

  async function refreshList() {
    chars = await vrmApi.list();
    drawShelf();
  }

  function drawShelf() {
    const add = button({ variant: "default", size: "sm", cmd: "vrm.create" }, "Nhân vật mới");
    const list = h("div", { class: "st-vrm-list" });
    for (const c of chars) {
      const row = h("button", {
        type: "button",
        class: "st-vrm-card" + (c.id === openId ? " on" : ""),
        data: { id: c.id },
        on: { click: () => void openChar(c.id) },
      });
      if (c.thumb?.url) row.append(h("img", { src: c.thumb.url, alt: "" }));
      row.append(h("b", null, c.name), h("span", null, c.finished ? "Hoàn thành" : STEPS.find((s) => s[0] === c.step)?.[1] ?? c.step));
      list.append(row);
    }
    shelf.replaceChildren(h("div", { class: "st-vrm-shelf-head" }, add), list);
  }

  async function openChar(id: string) {
    openId = id;
    drawShelf();
    try {
      detail = await vrmApi.get(id);
      early = await vrmApi.early(id).catch(() => null);
      await drawStage();
      drawPanel();
    } catch (e) {
      toast(say(e));
    }
  }

  async function drawStage() {
    view?.dispose();
    view = null;
    stage.replaceChildren();
    const vrmUrl = detail?.files?.vrm;
    if (vrmUrl) {
      view = vrmView(stage);
      try {
        await view.loadVrm(vrmUrl);
      } catch (e) {
        view.dispose();
        view = null;
        note("Không mở được VRM: " + say(e));
      }
      return;
    }
    if (early?.source?.url) {
      stage.append(h("img", { class: "st-vrm-source", src: early.source.url, alt: "Ảnh nguồn" }));
      return;
    }
    note(detail ? "Chưa có VRM để xem. Làm các bước bên phải." : "Chọn một nhân vật, hoặc tạo mới.");
  }

  function drawPanel() {
    if (!detail) {
      panel.replaceChildren(h("p", { class: "st-vrm-empty" }, "Chọn nhân vật trên kệ."));
      return;
    }
    const d = detail;
    const steps = h("ol", { class: "st-vrm-steps" });
    for (const [id, label] of STEPS) {
      const li = h("li", { class: id === d.step ? "now" : "" }, label);
      steps.append(li);
    }
    const name = input({ value: d.name });
    const rename = field({ label: "Tên", control: name }).root;
    name.addEventListener("change", () => {
      void vrmApi.rename(d.id, name.value).then(() => refreshList()).then(() => openChar(d.id)).catch((e) => toast(say(e)));
    });

    const bits: (Node | string)[] = [steps, rename];

    if (d.job) {
      bits.push(h("p", { class: "st-vrm-job" }, `Agent đang làm: ${d.job.kind} · ${d.job.stage}${d.job.progress != null ? " · " + Math.round(d.job.progress * 100) + "%" : ""}`));
      bits.push(button({ variant: "destructive", size: "sm", onClick: () => void stopJob(d.job!.id) }, "Dừng việc"));
    }

    if (early) {
      const feat = textarea({ rows: 3, value: early.features });
      bits.push(field({ label: "Đặc điểm giữ lại", control: feat }).root);
      feat.addEventListener("change", () => {
        void vrmApi.patchEarly(d.id, { features: feat.value }).catch((e) => toast(say(e)));
      });
      const file = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp" });
      file.addEventListener("change", () => {
        const f = file.files?.[0];
        if (f) void vrmApi.putSource(d.id, f).then(() => openChar(d.id)).catch((e) => toast(say(e)));
      });
      bits.push(field({ label: "Ảnh nguồn", control: file }).root);
      const grid = h("div", { class: "st-vrm-images" });
      for (const [key, label] of Object.entries(IMAGE_LABEL)) {
        const pic = early.images[key];
        const cell = h("figure", null, pic ? h("img", { src: pic.url, alt: label }) : h("div", { class: "st-vrm-ph" }), h("figcaption", null, label));
        grid.append(cell);
      }
      bits.push(grid);
    }

    const next = NEXT_KIND[d.step];
    if (next && !d.job) bits.push(button({ variant: "default", onClick: () => void ask(d.id, next.kind) }, next.label));
    if (d.step === "images" && !d.job) bits.push(button({ variant: "outline", size: "sm", onClick: () => void ask(d.id, "image-fix") }, "Nhờ sửa ảnh"));
    if (d.step === "candidates" && !d.job) bits.push(button({ variant: "outline", size: "sm", onClick: () => void ask(d.id, "regenerate") }, "Nhờ dựng lại mesh"));
    if (d.step === "expressions" && !d.job) {
      bits.push(button({ variant: "outline", size: "sm", onClick: () => void ask(d.id, "expressions-redo") }, "Nhờ làm lại biểu cảm"));
      bits.push(button({ variant: "secondary", size: "sm", onClick: () => void vrmApi.review(d.id).then(() => openChar(d.id)).catch((e) => toast(say(e))) }, "Sang chạy thử"));
    }
    if (d.files?.vrm) {
      bits.push(h("p", { class: "st-vrm-label" }, "Biểu cảm"));
      const expr = h("div", { class: "st-vrm-expr" });
      for (const n of view?.expressions() ?? []) {
        expr.append(button({ variant: "outline", size: "sm", onClick: () => view?.setExpression(n, 1) }, n));
      }
      bits.push(expr);
      bits.push(button({ variant: "outline", size: "sm", onClick: () => view?.expressions().forEach((n) => view?.setExpression(n, 0)) }, "Về mặt thường"));
      bits.push(h("p", { class: "st-vrm-label" }, "Chuyển động"));
    }
    if (d.finished || d.files?.vrm) {
      bits.push(button({ variant: "secondary", size: "sm", onClick: () => download(vrmApi.exportVrm(d.id), d.name + ".vrm") }, "Xuất VRM"));
      bits.push(button({ variant: "outline", size: "sm", onClick: () => download(vrmApi.exportKit(d.id), d.name + ".charakit") }, "Xuất .charakit"));
    }
    if (d.step === "review" && !d.finished) bits.push(button({ variant: "default", onClick: () => void vrmApi.finish(d.id).then(() => openChar(d.id)).catch((e) => toast(say(e))) }, "Đánh dấu hoàn thành"));
    if (d.finished && !d.job) bits.push(button({ variant: "outline", size: "sm", onClick: () => void ask(d.id, "free") }, "Nhờ sửa thêm"));

    bits.push(
      button({ variant: "outline", size: "sm", onClick: () => void vrmApi.duplicate(d.id).then((c) => refreshList().then(() => openChar(c.id))).catch((e) => toast(say(e))) }, "Nhân bản"),
      button({ variant: "destructive", size: "sm", onClick: () => void removeChar(d.id) }, "Xóa"),
    );
    panel.replaceChildren(...bits);
    if (d.files?.vrm) {
      void vrmApi.motions().then((ms) => {
        if (detail?.id !== d.id) return;
        for (const m of ms) panel.append(button({ variant: "outline", size: "sm", onClick: () => void view?.playVrma(m.url).catch((e) => toast(say(e))) }, m.name));
      });
    }
  }

  function download(url: string, name: string) {
    const a = h("a", { href: url, download: name });
    a.click();
  }

  async function ask(id: string, kind: string) {
    try {
      const draft = await vrmApi.previewRequest(id, kind);
      const saved = await vrmApi.request(id, kind, {}, draft.request.id, draft.text);
      await navigator.clipboard.writeText(saved.text);
      toast("Đã copy lời nhờ. Dán vào phiên agent trong thư mục kit.");
      await openChar(id);
    } catch (e) {
      toast(say(e));
    }
  }

  async function stopJob(id: string) {
    try {
      await vrmApi.cancel(id);
      if (openId) await openChar(openId);
    } catch (e) {
      toast(say(e));
    }
  }

  async function removeChar(id: string) {
    try {
      await vrmApi.remove(id);
      openId = "";
      detail = null;
      await refreshList();
      panel.replaceChildren();
      note("Đã chuyển nhân vật vào thùng rác của kit.");
    } catch (e) {
      toast(say(e));
    }
  }

  async function boot() {
    try {
      const s = await vrmApi.status();
      lastState = s.ready ? "ready" : "unconfigured";
      state.textContent = s.ready ? "sẵn sàng · " + s.data : "chưa thấy kit";
      if (!s.ready) {
        note("Chưa thấy kit Charakuru. Đặt kit trong studio.local.json.");
        return;
      }
      await refreshList();
      const first = chars.find((c) => c.finished) ?? chars[0];
      if (!openId && first) await openChar(first.id);
      else if (!chars.length) note("Chưa có nhân vật. Bấm Nhân vật mới.");
    } catch (e) {
      lastState = "error";
      state.textContent = "lỗi";
      note(e instanceof VrmError ? e.message : say(e));
    }
  }

  commands.add(
    { id: "vrm.folder", title: "Mở thư mục dữ liệu", group: "Avatar VRM", run: () => fetch("/api/settings/open-folder", { method: "POST", headers: { "X-Studio": "1" } }) },
    { id: "vrm.close", title: "Về sân khấu", group: "Avatar VRM", run: () => host.leave() },
    {
      id: "vrm.create",
      title: "Tạo nhân vật VRM mới",
      group: "Avatar VRM",
      run: () =>
        vrmApi
          .create()
          .then((c) => refreshList().then(() => openChar(c.id)))
          .catch((e) => toast(say(e))),
    },
    { id: "charakuru.start", title: "Xưởng VRM đã gắn vào Studio", group: "Charakuru", run: () => undefined },
    { id: "charakuru.stop", title: "Không còn app kit riêng", group: "Charakuru", run: () => undefined },
    { id: "charakuru.folder", title: "Mở thư mục dữ liệu", group: "Charakuru", run: () => fetch("/api/settings/open-folder", { method: "POST", headers: { "X-Studio": "1" } }) },
    { id: "charakuru.tab", title: "Xưởng VRM nằm trong Studio", group: "Charakuru", run: () => undefined },
    { id: "charakuru.close", title: "Về sân khấu", group: "Charakuru", run: () => host.leave() },
  );

  return {
    root,
    get shown() {
      return shown;
    },
    get state() {
      return lastState;
    },
    show() {
      if (shown) return;
      shown = true;
      rateBefore = host.rate();
      host.rate(0);
      host.canvas.style.visibility = "hidden";
      root.style.left = host.left() + "px";
      root.hidden = false;
      void boot();
      polling = true;
      const tick = () => {
        if (!polling) return;
        poll = window.setTimeout(() => {
          if (openId)
            void vrmApi.get(openId).then((d) => {
              if (d.job?.stage !== detail?.job?.stage || d.step !== detail?.step) void openChar(openId);
            });
          tick();
        }, 1500);
      };
      tick();
    },
    hide() {
      if (!shown) return;
      shown = false;
      root.hidden = true;
      polling = false;
      window.clearTimeout(poll);
      view?.dispose();
      view = null;
      host.canvas.style.visibility = "";
      host.rate(rateBefore);
    },
  };
}
