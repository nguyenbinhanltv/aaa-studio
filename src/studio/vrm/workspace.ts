/// <reference types="vite/client" />
// Native VRM workshop in the Studio (dev server only). The kit's JSON API is mounted
// by tools/vite-vrm.ts; this file is the Vietnamese UI. See docs/studio.md.
//   shelf | stage (2D for the source and the images, one WebGL view for the rest) | panel of the step
// The step strip opens any step already reached; a step behind the current one, and every step while the agent
// works on the character, is read only. Inputs of the early steps are saved as they change (PATCH .../early).
import { commands } from "../ui/commands";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { field, input, textarea } from "../ui/field";
import { toast } from "../toast";
import { vrmApi, VrmError, type CharacterDetail, type CharacterSummary, type EarlyView } from "./api";
import { IMAGE_KEYS, defaultThreeView, type Marks, type Proportion, type ThreeView } from "./early";
import { marksUi } from "./marks";
import { partsUi } from "./parts";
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
const stepIndex = (id: string) => STEPS.findIndex((s) => s[0] === id);
const EARLY = ["source", "images", "candidates", "proportion"];

const KIND_LABEL: Record<string, string> = {
  images: "vẽ 8 ảnh",
  "image-fix": "sửa ảnh",
  models: "dựng mesh",
  regenerate: "dựng lại mesh",
  materials: "tách UV và lắp",
  rig: "rig",
  expressions: "biểu cảm",
  "expressions-redo": "làm lại biểu cảm",
  free: "sửa thêm",
};
const STAGE_LABEL: Record<string, string> = { copied: "đã copy lời nhờ, chờ agent", lock: "agent đã nhận", run: "agent đang làm", failed: "không xong", done: "xong" };

// The kit answers in its own language; the codes the workshop meets get Vietnamese words.
const CODE_SAY: Record<string, string> = {
  locked: "Agent đang làm trên nhân vật này. Chờ xong hoặc bấm Dừng việc rồi mới sửa được.",
  busy: "Đang có việc của nhân vật khác. Chờ việc đó xong rồi nhờ tiếp.",
  request_busy: "Đang có một lời nhờ chưa xong.",
  not_found: "Không tìm thấy nhân vật.",
};
const say = (e: unknown) => (e instanceof VrmError && CODE_SAY[e.code]) || (e instanceof Error ? e.message : String(e));

type Field = "features" | "marks" | "threeView" | "proportion";
const WAIT: Record<Field, number> = { features: 600, marks: 400, threeView: 400, proportion: 300 };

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
  const stage3d = h("div", { class: "st-vrm-3d" });
  const stage2d = h("div", { class: "st-vrm-2d" });
  stage.append(stage3d, stage2d);
  const panel = h("div", { class: "st-vrm-panel" });
  const body = h("div", { class: "st-vrm-body" }, shelf, stage, panel);
  root.append(bar, body);

  let shown = false;
  let rateBefore = 1;
  let view: VrmView | null = null;
  let vrmLoaded = "";
  let chars: CharacterSummary[] = [];
  let openId = "";
  let detail: CharacterDetail | null = null;
  let early: EarlyView | null = null;
  let viewStep: string | null = null;
  let poll = 0;
  let polling = false;
  let lastState: string | null = null;

  // The inputs as the user has them; a field with a save on its way keeps the local value.
  let local: { features: string; marks: Marks; threeView: ThreeView; proportion: Proportion } | null = null;
  const pend: Partial<Record<Field, boolean>> = {};
  const ver: Partial<Record<Field, number>> = {};
  const timers: Partial<Record<Field, number>> = {};

  const running = () => ["lock", "run"].includes(detail?.job?.stage ?? "");
  const shownStep = () => viewStep ?? (detail?.finished ? "review" : (detail?.step ?? "source"));
  const lookingBack = () => !!detail && !detail.finished && shownStep() !== detail.step;
  const readOnly = () => !detail || running() || lookingBack() || detail.finished;

  const marks = marksUi({
    id: () => openId,
    data: () => early,
    marks: () => local!.marks,
    readOnly,
    changed: () => save("marks"),
    redraw: () => (drawStage(), drawPanel()),
  });
  const parts = partsUi({
    id: () => openId,
    data: () => early,
    readOnly,
    proportion: () => local?.proportion ?? null,
    setProportion(p) {
      if (!local) return;
      local.proportion = p;
      save("proportion");
    },
    threeView: () => local?.threeView ?? defaultThreeView(),
    setThreeView(v) {
      if (!local) return;
      local.threeView = v;
      save("threeView");
    },
    redraw: () => drawPanel(),
  });

  function adopt(d: EarlyView, force = false) {
    early = d;
    // Our own saves move the character's time too; the poll must not take them for news.
    if (detail && d.updatedAt) detail.updatedAt = d.updatedAt;
    const l = local;
    local = {
      features: pend.features && l && !force ? l.features : d.features,
      marks: pend.marks && l && !force ? l.marks : structuredClone(d.marks ?? { seq: 0, items: [] }),
      threeView: pend.threeView && l && !force ? l.threeView : { ...defaultThreeView(), ...d.threeView },
      proportion: pend.proportion && l && !force ? l.proportion : structuredClone(d.proportion),
    };
    parts.data(d);
    if (!pend.proportion) parts.place();
  }

  function save(f: Field) {
    const id = openId;
    if (!id || !local || readOnly()) return;
    pend[f] = true;
    const v = (ver[f] = (ver[f] ?? 0) + 1);
    window.clearTimeout(timers[f]);
    timers[f] = window.setTimeout(() => void send(id, f, v), WAIT[f]);
  }

  async function send(id: string, f: Field, v: number) {
    try {
      const d = await vrmApi.patchEarly(id, { [f]: local![f] });
      if (openId !== id) return;
      if (ver[f] === v) pend[f] = false;
      early = d;
      if (detail && d.updatedAt) detail.updatedAt = d.updatedAt;
      if (f !== "proportion") parts.data(d);
    } catch (e) {
      if (openId === id && ver[f] === v) pend[f] = false;
      toast(say(e));
    }
  }

  // Before a request is made, the inputs it reads must be on the server.
  async function flush() {
    for (const f of Object.keys(timers) as Field[]) {
      if (!pend[f]) continue;
      window.clearTimeout(timers[f]);
      await send(openId, f, ver[f]!);
    }
  }

  function note(text: string) {
    stage2d.replaceChildren(h("p", { class: "st-vrm-empty" }, text));
    stage2d.hidden = false;
    stage3d.hidden = true;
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
    if (id !== openId) {
      for (const f of Object.keys(timers) as Field[]) window.clearTimeout(timers[f]);
      for (const k of Object.keys(pend) as Field[]) delete pend[k];
      openId = id;
      viewStep = null;
      local = null;
      early = null;
      marks.reset();
      parts.reset();
      vrmLoaded = "";
    }
    drawShelf();
    try {
      detail = await vrmApi.get(id);
      const d = await vrmApi.early(id).catch(() => null);
      if (openId !== id) return;
      if (d) adopt(d);
      await drawStage();
      drawPanel();
    } catch (e) {
      toast(say(e));
    }
  }

  function ensureView() {
    if (!view) view = vrmView(stage3d);
    return view;
  }

  function show3d() {
    stage2d.hidden = true;
    stage3d.hidden = false;
    return ensureView();
  }

  function sourceStage() {
    const ro = readOnly();
    const pick = () => chooseImage((f) => void uploadSource(f));
    if (!early?.source) {
      const drop = h("button", { type: "button", class: "st-vrm-drop", disabled: ro, on: { click: pick } }, h("b", null, "Thả ảnh nguồn vào đây"), h("span", null, "hoặc bấm để chọn (PNG, JPEG, WebP)"));
      return drop;
    }
    return h("div", { class: "st-vrm-srcview" }, h("img", { class: "st-vrm-source", src: early.source.url, alt: "Ảnh nguồn" }), ro ? null : button({ variant: "outline", size: "sm", onClick: pick }, "Thay ảnh khác"));
  }

  async function drawStage() {
    const step = shownStep();
    if (step !== "candidates" && step !== "proportion") parts.detach();
    if (!detail) return note("Chọn một nhân vật, hoặc tạo mới.");
    if (step === "source" || step === "images") {
      stage3d.hidden = true;
      stage2d.hidden = false;
      stage2d.replaceChildren(step === "source" ? sourceStage() : marks.stage());
      return;
    }
    if (step === "candidates" || step === "proportion") {
      vrmLoaded = "";
      parts.attach(show3d(), step);
      return;
    }
    const url = detail.files?.vrm;
    if (!url) return note("Chưa có VRM để xem. Bước này do agent làm trong thư mục kit.");
    const v = show3d();
    if (vrmLoaded === url) return;
    vrmLoaded = url;
    try {
      await v.loadVrm(url);
    } catch (e) {
      vrmLoaded = "";
      note("Không mở được VRM: " + say(e));
    }
  }

  function stepStrip(d: CharacterDetail) {
    const reach = d.finished ? STEPS.length - 1 : stepIndex(d.step);
    const now = shownStep();
    const ol = h("ol", { class: "st-vrm-steps" });
    STEPS.forEach(([id, label], i) => {
      const cls = [id === d.step && !d.finished ? "now" : "", id === now ? "on" : "", i < reach || d.finished ? "done" : ""].filter(Boolean).join(" ");
      const b = h(
        "button",
        {
          type: "button",
          disabled: i > reach,
          "aria-current": id === now ? "step" : undefined,
          title: i > reach ? "Chưa tới bước này" : "Xem bước " + label,
          on: { click: () => goStep(id) },
        },
        label,
      );
      ol.append(h("li", { class: cls }, b));
    });
    return ol;
  }

  function goStep(id: string) {
    viewStep = detail && id === (detail.finished ? "review" : detail.step) ? null : id;
    void drawStage();
    drawPanel();
  }

  function jobBox(d: CharacterDetail) {
    const j = d.job!;
    const pct = j.progress != null ? ` · ${Math.round(j.progress * 100)}%` : "";
    const lines: Node[] = [h("b", null, `${KIND_LABEL[j.kind] ?? j.kind} · ${STAGE_LABEL[j.stage] ?? j.stage}${pct}`)];
    if (j.line) lines.push(h("span", null, j.line));
    if (j.stage === "failed" && j.error?.message) lines.push(h("span", { class: "st-vrm-err" }, j.error.message));
    return h("div", { class: "st-vrm-job", role: "status" }, ...lines);
  }

  function reqButton(kind: string, label: string, o: { off?: boolean; why?: string; input?: () => Record<string, unknown>; variant?: "default" | "outline" } = {}) {
    // A step behind the current one, or a finished character's early steps, only shows what was made.
    if (lookingBack() || (detail?.finished && kind !== "free")) return null;
    const busy = !!detail?.job && detail.job.stage !== "failed";
    const off = !!o.off || busy;
    return button(
      { variant: o.variant ?? "default", size: o.variant === "outline" ? "sm" : "default", disabled: off, attrs: { title: busy ? "Đang có việc chưa xong" : (o.why ?? "Copy lời nhờ để dán vào phiên agent") }, onClick: () => void ask(kind, o.input?.() ?? {}) },
      label,
    );
  }

  function drawPanel() {
    if (!detail) {
      panel.replaceChildren(h("p", { class: "st-vrm-empty" }, "Chọn nhân vật trên kệ."));
      return;
    }
    const d = detail;
    const step = shownStep();
    const ro = readOnly();
    const name = input({ value: d.name });
    name.addEventListener("change", () => {
      void vrmApi.rename(d.id, name.value).then(() => refreshList()).then(() => openChar(d.id)).catch((e) => toast(say(e)));
    });
    const bits: (Node | string | null)[] = [stepStrip(d), field({ label: "Tên", control: name }).root];
    if (lookingBack()) bits.push(h("div", { class: "st-vrm-back" }, h("span", null, "Đang xem lại bước cũ · chỉ đọc"), button({ variant: "outline", size: "sm", onClick: () => goStep(d.step) }, "Về bước hiện tại")));
    else if (d.finished && step !== "review") bits.push(h("div", { class: "st-vrm-back" }, h("span", null, "Nhân vật đã hoàn thành · chỉ xem"), button({ variant: "outline", size: "sm", onClick: () => goStep("review") }, "Về chạy thử")));
    if (d.job) {
      bits.push(jobBox(d));
      if (d.job.stage !== "failed") bits.push(button({ variant: "destructive", size: "sm", onClick: () => void stopJob(d.job!.id) }, "Dừng việc"));
    }
    if (EARLY.includes(step) && !early) bits.push(h("p", { class: "st-vrm-hint" }, "Đang nạp dữ liệu bước…"));
    else if (step === "source") bits.push(...sourcePanel(ro));
    else if (step === "images") bits.push(...imagesPanel());
    else if (step === "candidates") {
      bits.push(parts.candidatesPanel());
      const both = !!(early?.candidates?.head && early?.candidates?.body);
      bits.push(reqButton("materials", "Nhờ tách UV và lắp", { off: !both, why: both ? undefined : "Cần có cả đầu và thân" }));
      bits.push(
        h(
          "div",
          { class: "st-vrm-seg" },
          reqButton("regenerate", "Nhờ dựng lại đầu", { off: !both, input: () => ({ part: "head" }), variant: "outline" }),
          reqButton("regenerate", "Nhờ dựng lại thân", { off: !both, input: () => ({ part: "body" }), variant: "outline" }),
        ),
      );
    } else if (step === "proportion") {
      bits.push(parts.proportionPanel());
      bits.push(reqButton("rig", "Nhờ rig", { off: !early?.assembled?.length }));
    } else bits.push(...latePanel(d, step));

    bits.push(
      h(
        "div",
        { class: "st-vrm-seg st-vrm-foot" },
        button({ variant: "outline", size: "sm", onClick: () => void vrmApi.duplicate(d.id).then((c) => refreshList().then(() => openChar(c.id))).catch((e) => toast(say(e))) }, "Nhân bản"),
        button({ variant: "destructive", size: "sm", disabled: running(), onClick: () => void removeChar(d.id) }, "Xóa"),
      ),
    );
    panel.replaceChildren(...bits.filter((b): b is Node | string => b !== null));
  }

  function sourcePanel(ro: boolean) {
    const out: (Node | null)[] = [];
    const feat = textarea({ rows: 4, value: local?.features ?? "", readOnly: ro, placeholder: "Ví dụ: hai mắt khác màu" });
    feat.addEventListener("input", () => {
      if (!local || ro) return;
      local.features = feat.value;
      save("features");
    });
    out.push(field({ label: "Đặc điểm giữ lại", control: feat, hint: "Đưa vào lời nhờ vẽ ảnh." }).root);
    if (!early?.source) out.push(h("p", { class: "st-vrm-hint" }, "Ảnh hợp: thấy cả người từ đầu tới chân, một nhân vật, tay chân và tóc ít che thân, nền đơn giản."));
    out.push(reqButton("images", "Nhờ vẽ 8 ảnh", { off: !early?.source, why: early?.source ? undefined : "Cần ảnh nguồn trước" }));
    return out;
  }

  function imagesPanel() {
    const n = marks.count();
    const all = IMAGE_KEYS.every((k) => early?.images[k]);
    const out: (Node | null)[] = [h("p", { class: "st-vrm-label" }, n ? `Cần sửa · ${n}` : "Cần sửa"), marks.panel()];
    if (n) {
      out.push(reqButton("image-fix", `Nhờ sửa ảnh (${n})`));
      if (!readOnly()) out.push(button({ variant: "outline", size: "sm", onClick: () => (marks.clear(), drawStage(), drawPanel()) }, "Xóa mọi dấu"));
    } else out.push(reqButton("models", "Nhờ dựng mesh", { off: !all, why: all ? undefined : "Cần đủ 8 ảnh" }));
    return out;
  }

  function latePanel(d: CharacterDetail, step: string): (Node | null)[] {
    const out: (Node | null)[] = [];
    if (step === "rig" && !d.finished) out.push(reqButton("expressions", "Nhờ biểu cảm"));
    if (step === "expressions" && !d.finished && !lookingBack()) {
      out.push(reqButton("expressions-redo", "Nhờ làm lại biểu cảm", { variant: "outline" }));
      out.push(button({ variant: "secondary", size: "sm", disabled: running(), onClick: () => void vrmApi.review(d.id).then(() => openChar(d.id)).catch((e) => toast(say(e))) }, "Sang chạy thử"));
    }
    if (d.files?.vrm && view && vrmLoaded) {
      out.push(h("p", { class: "st-vrm-label" }, "Biểu cảm"));
      const expr = h("div", { class: "st-vrm-expr" });
      for (const n of view.expressions()) expr.append(button({ variant: "outline", size: "sm", onClick: () => view?.setExpression(n, 1) }, n));
      out.push(expr, button({ variant: "outline", size: "sm", onClick: () => view?.expressions().forEach((n) => view?.setExpression(n, 0)) }, "Về mặt thường"));
      out.push(h("p", { class: "st-vrm-label" }, "Chuyển động"));
      const moves = h("div", { class: "st-vrm-expr" });
      out.push(moves);
      void vrmApi.motions().then((ms) => {
        if (detail?.id !== d.id) return;
        for (const m of ms) moves.append(button({ variant: "outline", size: "sm", onClick: () => void view?.playVrma(m.url).catch((e) => toast(say(e))) }, m.name));
        moves.append(button({ variant: "ghost", size: "sm", onClick: () => view?.stopMotion() }, "Dừng"));
      });
    } else if (d.files?.vrm) queueMicrotask(() => void waitVrm(d.id));
    if (d.finished || d.files?.vrm) {
      out.push(h("p", { class: "st-vrm-label" }, "Xuất"));
      out.push(
        h(
          "div",
          { class: "st-vrm-seg" },
          button({ variant: "secondary", size: "sm", onClick: () => download(vrmApi.exportVrm(d.id), d.name + ".vrm") }, "Xuất VRM"),
          button({ variant: "outline", size: "sm", onClick: () => download(vrmApi.exportKit(d.id), d.name + ".charakit") }, "Xuất .charakit"),
        ),
      );
    }
    if (d.step === "review" && !d.finished) out.push(button({ variant: "default", disabled: running(), onClick: () => void vrmApi.finish(d.id).then(() => openChar(d.id)).catch((e) => toast(say(e))) }, "Đánh dấu hoàn thành"));
    if (d.finished) out.push(reqButton("free", "Nhờ sửa thêm", { variant: "outline" }));
    return out;
  }

  // The expression and motion buttons need the VRM loaded: redraw the panel once it is.
  let waiting = false;
  async function waitVrm(id: string) {
    if (waiting) return;
    waiting = true;
    for (let i = 0; i < 100 && openId === id && !vrmLoaded; i++) await new Promise((r) => setTimeout(r, 100));
    waiting = false;
    if (openId === id && vrmLoaded) drawPanel();
  }

  function chooseImage(fn: (f: File) => void) {
    const i = h("input", { type: "file", accept: "image/png,image/jpeg,image/webp" });
    i.addEventListener("change", () => {
      const f = i.files?.[0];
      if (f) fn(f);
    });
    i.click();
  }

  async function uploadSource(file: File) {
    if (!detail || readOnly()) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast("Chọn ảnh PNG, JPEG hoặc WebP.");
    try {
      await flush();
      adopt(await vrmApi.putSource(detail.id, file));
      toast("Đã lưu ảnh nguồn. Bấm Nhờ vẽ 8 ảnh để agent vẽ.");
      void drawStage();
      drawPanel();
    } catch (e) {
      toast(say(e));
    }
  }

  function download(url: string, name: string) {
    h("a", { href: url, download: name }).click();
  }

  async function ask(kind: string, input: Record<string, unknown>) {
    const id = openId;
    try {
      await flush();
      const draft = await vrmApi.previewRequest(id, kind, input);
      const saved = await vrmApi.request(id, kind, input, draft.request.id, draft.text);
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
      early = null;
      local = null;
      parts.reset();
      marks.reset();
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
      note(say(e));
    }
  }

  // A file dropped on the source step.
  stage.addEventListener("dragover", (e) => {
    if (shownStep() === "source" && !readOnly()) e.preventDefault();
  });
  stage.addEventListener("drop", (e) => {
    if (shownStep() !== "source" || readOnly()) return;
    const f = e.dataTransfer?.files?.[0];
    if (!f) return;
    e.preventDefault();
    void uploadSource(f);
  });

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

  // The server moved on (a step, the agent's stage, a newly registered file): load again.
  async function check() {
    if (!openId || Object.values(pend).some(Boolean)) return;
    const id = openId;
    const d = await vrmApi.get(id).catch(() => null);
    if (!d || openId !== id || !detail) return;
    const moved = d.job?.stage !== detail.job?.stage || d.job?.line !== detail.job?.line || d.job?.progress !== detail.job?.progress || d.step !== detail.step || d.updatedAt !== detail.updatedAt;
    if (!moved) return;
    if (d.step !== detail.step) viewStep = null;
    await openChar(id);
  }

  return {
    root,
    get shown() {
      return shown;
    },
    get state() {
      return lastState;
    },
    /** Esc inside the workshop: back from an enlarged image first; true when it did something. */
    escape() {
      return shown && shownStep() === "images" && marks.escape();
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
          void check();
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
      parts.detach();
      view?.dispose();
      view = null;
      vrmLoaded = "";
      host.canvas.style.visibility = "";
      host.rate(rateBefore);
    },
  };
}
