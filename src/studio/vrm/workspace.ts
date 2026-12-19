// Native VRM workshop in the Studio (dev server only). The kit's JSON API is mounted
// by tools/vite-vrm.ts; this file is the Vietnamese UI, loaded on first open by ../charakuru.ts. See docs/studio.md.
//   shelf | stage (2D for the source and the images, one WebGL view for the rest) | panel of the step
// The step strip opens any step already reached; a step behind the current one, and every step while the agent
// works on the character, is read only. Inputs of the early steps are saved as they change (PATCH .../early).
import { commands } from "../ui/commands";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { dialog } from "../ui/dialog";
import { field, input, textarea } from "../ui/field";
import { select } from "../ui/select";
import { toast } from "../toast";
import { vrmApi, VrmError, type CharacterDetail, type CharacterSummary, type EarlyView } from "./api";
import { IMAGE_KEYS, defaultThreeView, type Marks, type Proportion, type ThreeView } from "./early";
import { lateUi } from "./late";
import { marksUi } from "./marks";
import { partsUi } from "./parts";
import { FIN, confirmAsk, copiedFoot, copyText, failNote, lockUi, requestDialog, runningPanel } from "./request";
import { vrmView, type VrmView } from "./view";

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
// The stage avatar and the folder of the pipeline that builds its GLB (docs/assets.md, HIYUKI).
const STAGE_AVATAR = "hiyuki";
const STAGE_PIPELINE = "D:\\METAGRIT\\charakuru-avatar\\tools";
// The steps a remake can start from (the kit's REMAKE_FROM).
const REMAKE_FROM = ["source", "images", "candidates", "proportion", "rig", "expressions"];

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
  /** Back to the stage; with an item id, onto that item (the avatar). */
  leave(to?: string): void;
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
  // The request text copied for a character, for "Copy lại", until its request is gone.
  const copiedText: Record<string, { text: string; request: string }> = {};
  // A failed request closed by the user, by character: its note stays hidden.
  const dismissed: Record<string, string> = {};
  let reqOpen: { id: string; dlg: ReturnType<typeof requestDialog> } | null = null;
  const lock = lockUi(stage);

  // The inputs as the user has them; a field with a save on its way keeps the local value.
  let local: { features: string; marks: Marks; threeView: ThreeView; proportion: Proportion } | null = null;
  const pend: Partial<Record<Field, boolean>> = {};
  const ver: Partial<Record<Field, number>> = {};
  const timers: Partial<Record<Field, number>> = {};

  const jobOf = (c: CharacterSummary | null) => {
    const j = c?.job ?? null;
    return j && j.stage === "failed" && dismissed[c!.id] === j.id ? null : j;
  };
  const running = () => ["lock", "run"].includes(jobOf(detail)?.stage ?? "");
  // One character works with the agent at a time: the other one holding a request, if any.
  const busyOther = () => chars.find((x) => x.id !== openId && jobOf(x) && jobOf(x)!.stage !== "failed") ?? null;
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
  const late = lateUi({
    id: () => openId,
    detail: () => detail,
    step: () => (detail?.finished && shownStep() === "review" ? "done" : shownStep()),
    readOnly,
    running,
    redraw: () => drawPanel(),
    say,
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
      late.reset();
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
    if (EARLY.includes(step)) late.detach();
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
    late.attach(v);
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

  function reqButton(kind: string, label: string, o: { off?: boolean; why?: string; input?: () => Record<string, unknown>; variant?: "default" | "outline" } = {}) {
    // A step behind the current one, or a finished character's early steps, only shows what was made.
    if (lookingBack() || (detail?.finished && kind !== "free")) return null;
    const j = jobOf(detail);
    if (j && j.stage !== "failed") return null;
    const other = busyOther();
    const off = !!o.off || !!other;
    const why = other ? `Chờ xong việc của ${other.name}; mỗi lần một nhân vật` : (o.why ?? "Copy lời nhờ để dán vào phiên agent");
    return button(
      { variant: o.variant ?? "default", size: o.variant === "outline" ? "sm" : "default", disabled: off, attrs: { title: why, class: off || o.variant === "outline" ? "" : "st-vrm-pulse" }, onClick: () => void openRequest(kind, o.input?.() ?? {}) },
      label,
    );
  }

  function drawPanel() {
    if (!detail) {
      lock.update(null);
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
    const remakeBtn = () => (REMAKE_FROM.includes(step) || d.finished ? button({ variant: "ghost", size: "sm", disabled: running(), attrs: { title: "Đưa nhân vật, hoặc bản sao của nó, về lại một bước" }, onClick: () => remake(d) }, "Làm lại từ đây…") : null);
    if (lookingBack()) bits.push(h("div", { class: "st-vrm-back" }, h("span", null, "Đang xem lại bước cũ · chỉ đọc"), button({ variant: "outline", size: "sm", onClick: () => goStep(d.step) }, "Về bước hiện tại"), remakeBtn()));
    else if (d.finished && step !== "review") bits.push(h("div", { class: "st-vrm-back" }, h("span", null, "Nhân vật đã hoàn thành · chỉ xem"), button({ variant: "outline", size: "sm", onClick: () => goStep("review") }, "Về chạy thử"), remakeBtn()));
    const j = jobOf(d);
    lock.update(j);
    if (j && running()) {
      bits.push(runningPanel(j, () => stopAsk(d.id, j.id)));
      panel.replaceChildren(...bits.filter((b): b is Node | string => b !== null));
      return;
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

    if (j?.stage === "copied") bits.push(copiedFoot(() => void recopy(d.id), () => void cancelCopied(d.id)));
    if (j?.stage === "failed") bits.push(failNote(j, () => dismissFailure(d)));
    bits.push(
      h(
        "div",
        { class: "st-vrm-seg st-vrm-foot" },
        button({ variant: "outline", size: "sm", onClick: () => void vrmApi.duplicate(d.id).then((c) => refreshList().then(() => openChar(c.id))).catch((e) => toast(say(e))) }, "Nhân bản"),
        button({ variant: "destructive", size: "sm", disabled: running(), onClick: () => confirmAsk({ title: "Xóa nhân vật?", text: `“${d.name}” vào thùng rác trong thư mục dữ liệu, chưa mất ngay.`, ok: "Xóa", danger: true, run: () => void removeChar(d.id) }) }, "Xóa"),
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
    if (step === "rig") {
      out.push(...late.rigPanel());
      out.push(reqButton("expressions", "Nhờ biểu cảm", { off: (d.level ?? 0) < 3 }));
    } else if (step === "expressions") {
      out.push(...late.exprPanel());
      if (!d.finished && !lookingBack()) {
        out.push(
          button(
            { variant: "default", disabled: running() || !d.integrated, attrs: { title: d.integrated ? "Sang chạy thử, không cần agent" : "Chưa có VRM đã gắn biểu cảm vào thân" }, onClick: () => void vrmApi.review(d.id).then(() => openChar(d.id)).catch((e) => toast(say(e))) },
            "Sang chạy thử",
          ),
        );
        const redo = reqButton("expressions-redo", "Nhờ làm lại biểu cảm", { variant: "outline", why: "Viết ghi chú trước", input: () => ({ note: late.note() }) });
        late.watch(redo, () => !!late.note());
        out.push(redo);
      }
    } else if (d.finished) {
      out.push(...late.donePanel());
      const free = reqButton("free", "Nhờ sửa thêm", { input: late.freeInput });
      late.watch(free, () => !!late.freeInput().text);
      out.push(free);
      out.push(stageSection());
      out.push(h("p", { class: "st-vrm-label" }, "Xuất"));
      out.push(
        h(
          "div",
          { class: "st-vrm-seg" },
          button({ variant: "secondary", size: "sm", onClick: () => (late.author() ? download(vrmApi.exportVrm(d.id), d.name + ".vrm") : toast("Điền Tác giả trong Thông tin VRM trước khi xuất.")) }, "Xuất VRM"),
          button({ variant: "outline", size: "sm", onClick: () => download(vrmApi.exportKit(d.id), d.name + ".charakit") }, "Xuất .charakit"),
        ),
      );
    } else {
      out.push(...late.reviewPanel());
      if (d.step === "review" && !lookingBack()) out.push(button({ variant: "default", disabled: running() || !d.files?.vrm, attrs: { title: "Các bước làm đóng lại và mở nhân vật đã xong" }, onClick: () => finishAsk(d) }, "Đánh dấu hoàn thành"));
      out.push(h("p", { class: "st-vrm-hint" }, "Xuất VRM sau khi đánh dấu hoàn thành."));
    }
    return out;
  }

  // The avatar on the Studio stage is a GLB made from a finished character by its own pipeline (katana sockets, baked
  // springs, its clips; docs/assets.md). The workshop shows the way there and never writes public/.
  function stageSection() {
    const copy = () =>
      void navigator.clipboard
        .writeText(STAGE_PIPELINE)
        .then(() => toast("Đã copy đường dẫn pipeline."))
        .catch((e) => toast(say(e)));
    return h(
      "div",
      { class: "st-vrm-sec" },
      h("p", { class: "st-vrm-label" }, "Trên sân Studio"),
      h("p", { class: "st-vrm-hint" }, "HIYUKI trên sân là GLB riêng (public/assets/hiyuki/HIYUKI.glb), dựng từ VRM bằng pipeline charakuru-avatar: retarget clip, nướng lò xo, gắn kiếm. Muốn đưa nhân vật này lên sân: Xuất VRM, chạy pipeline (docs/assets.md), rồi chép GLB khi đã duyệt."),
      h(
        "div",
        { class: "st-vrm-seg" },
        button({ variant: "outline", size: "sm", onClick: () => host.leave(STAGE_AVATAR) }, "Xem HIYUKI trên sân"),
        button({ variant: "ghost", size: "sm", attrs: { title: STAGE_PIPELINE }, onClick: copy }, "Copy đường dẫn pipeline"),
      ),
    );
  }

  // Remake: the character, or a copy of it, goes back to a step; what later steps made is taken off.
  function remake(d: CharacterDetail) {
    const reach = d.finished ? REMAKE_FROM.length - 1 : Math.min(stepIndex(d.step), REMAKE_FROM.length - 1);
    const now = shownStep();
    const from = select({ value: REMAKE_FROM.includes(now) ? now : REMAKE_FROM[reach], label: "Làm lại từ bước", options: REMAKE_FROM.slice(0, reach + 1).map((id) => ({ value: id, label: STEPS[stepIndex(id)][1] })) });
    let copy = true;
    const choice = (on: boolean, title: string, text: string) => {
      const b = h("button", { type: "button", class: "st-vrm-choice" + (copy === on ? " on" : ""), "aria-pressed": String(copy === on), on: { click: () => ((copy = on), sync()) } }, h("b", null, title), h("span", null, text));
      return b;
    };
    const a = choice(true, "Làm lại trên bản sao", "Giữ nguyên nhân vật này, tạo bản sao để làm tiếp.");
    const b = choice(false, "Làm lại chính nhân vật này", "Các bước sau bước đã chọn bị gỡ; file cũ vẫn còn ở thế hệ trước.");
    const sync = () => [a, b].forEach((x, i) => (x.classList.toggle("on", (i === 0) === copy), x.setAttribute("aria-pressed", String((i === 0) === copy))));
    const ok = button({ variant: "default" }, "Làm lại");
    const cancel = button({ variant: "outline" }, "Thôi");
    const dlg = dialog({ title: "Làm lại", description: "Chọn bước bắt đầu lại và cách xử lý nhân vật hiện tại.", className: "st-vrm-remake", body: [field({ label: "Từ bước", control: from.select }).root, h("div", { class: "st-vrm-choices" }, a, b)], footer: [cancel, ok] });
    cancel.addEventListener("click", () => dlg.close());
    ok.addEventListener("click", async () => {
      ok.disabled = true;
      try {
        await flush();
        const c = await vrmApi.remake(d.id, from.select.value, copy);
        dlg.close();
        toast(`Làm lại từ bước ${STEPS[stepIndex(from.select.value)][1]}${copy ? " trên bản sao" : ""}.`);
        await refreshList();
        await openChar(c.id);
      } catch (e) {
        ok.disabled = false;
        toast(say(e));
      }
    });
    dlg.open();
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

  // The request: the server writes a draft, the dialog shows it (editable), "Copy lời nhờ" copies and records it,
  // then the dialog waits for the paste. A free request sends the view's picture with it.
  let opening = false;
  async function openRequest(kind: string, input: Record<string, unknown>) {
    const d = detail;
    if (!d || busyOther() || opening) return;
    const j = jobOf(d);
    if (j && j.stage !== "failed") return;
    if (j?.stage === "failed") dismissFailure(d);
    let draft: { request: { id: string }; text: string };
    opening = true;
    try {
      await flush();
      draft = await vrmApi.previewRequest(d.id, kind, input);
    } catch (e) {
      return toast(say(e));
    } finally {
      opening = false;
    }
    const id = d.id;
    reqOpen = {
      id,
      dlg: requestDialog({
        kind,
        from: d.finished ? null : shownStep(),
        text: draft.text,
        async copy(text) {
          if (!(await copyText(text))) {
            toast("Không copy được vào bộ nhớ tạm. Chọn lời nhờ rồi copy tay.", { error: true });
            return false;
          }
          try {
            const saved = await vrmApi.request(id, kind, input, draft.request.id, text);
            copiedText[id] = { text, request: saved.request.id };
            if (kind === "free") await late.sendPicture(saved.request.id).catch((e) => toast("Không gửi được ảnh kèm: " + say(e)));
          } catch (e) {
            toast(say(e));
            return false;
          }
          void openChar(id);
          return true;
        },
        recopy: () => void recopy(id),
        cancel: () => void cancelCopied(id),
      }),
    };
  }

  async function recopy(id: string) {
    let text = copiedText[id]?.text;
    if (!text) text = (await vrmApi.currentRequest().catch(() => null))?.text ?? "";
    if (text && (await copyText(text))) toast("Đã copy lại · Dán vào phiên agent.");
    else toast("Không copy được vào bộ nhớ tạm. Chọn lời nhờ rồi copy tay.", { error: true });
  }

  async function cancelCopied(id: string) {
    const j = jobOf(chars.find((c) => c.id === id) ?? (detail?.id === id ? detail : null));
    const req = j?.id ?? copiedText[id]?.request;
    delete copiedText[id];
    if (reqOpen?.id === id) {
      const r = reqOpen;
      reqOpen = null;
      r.dlg.taken();
    }
    try {
      if (req) await vrmApi.cancel(req);
    } catch (e) {
      toast(say(e));
    }
    if (openId === id) await openChar(id);
  }

  function dismissFailure(c: CharacterSummary) {
    const j = c.job;
    if (j?.stage !== "failed") return;
    dismissed[c.id] = j.id;
    void vrmApi.dismiss(j.id).catch(() => undefined);
    if (c.id === openId) drawPanel();
  }

  function stopAsk(id: string, jobId: string) {
    confirmAsk({
      title: "Dừng việc?",
      text: "Khóa được gỡ và bước trở về như trước lời nhờ. Không làm tiếp giữa chừng được.",
      ok: "Dừng",
      danger: true,
      run: () =>
        void vrmApi
          .cancel(jobId)
          .then(() => (toast("Đã dừng việc · Dừng cả trong phiên agent nữa."), openId === id ? openChar(id) : undefined))
          .catch((e) => toast(say(e))),
    });
  }

  function finishAsk(d: CharacterDetail) {
    confirmAsk({
      title: "Đánh dấu hoàn thành?",
      text: "Các bước làm đóng lại và mở nhân vật đã xong.",
      ok: "Đánh dấu hoàn thành",
      flow: ["Chạy thử", "Hoàn thành"],
      run: () =>
        void vrmApi
          .finish(d.id)
          .then(() => (toast("Đã hoàn thành · Chỉnh hoặc xuất ngay tại đây."), (viewStep = null), openChar(d.id)))
          .catch((e) => toast(say(e))),
    });
  }

  // What the agent did since the last look, for every character: took the request, finished or failed.
  const shelfSig = (list: CharacterSummary[]) => JSON.stringify(list.map((c) => [c.id, c.name, c.step, c.finished, c.thumb?.url, c.job?.stage]));
  function follow(list: CharacterSummary[]) {
    const prev = new Map(chars.map((c) => [c.id, c]));
    const moved = shelfSig(list) !== shelfSig(chars);
    chars = list;
    for (const c of list) {
      const p = prev.get(c.id);
      const pj = p?.job ?? null;
      const j = c.job ?? null;
      const open = c.id === openId;
      const mine = copiedText[c.id];
      // The dialog waits for the paste: the agent took the request (or it went away elsewhere).
      const taken = !!mine && ((j?.id === mine.request && j.stage !== "copied") || (!j && pj?.id === mine.request));
      if (mine && !j && pj?.id === mine.request) delete copiedText[c.id];
      if (j?.stage !== "failed") delete dismissed[c.id];
      if (reqOpen?.id === c.id && taken) {
        reqOpen.dlg.taken();
        reqOpen = null;
      }
      if (pj && ["lock", "run"].includes(pj.stage) && (!j || j.stage === "done")) toast(`${open ? "Xong" : c.name + ": xong"} · ${FIN[pj.kind] ?? ""}`, { ms: 5000 });
      if (j?.stage === "failed" && pj && pj.stage !== "failed") toast(`${open ? "Không xong" : c.name + ": không xong"} · ${j.error?.message || "Agent không gửi lý do."}`, { error: true });
    }
    if (moved) drawShelf();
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
  );

  // The server moved on (a step, the agent's stage, a newly registered file): load again.
  async function check() {
    const list = await vrmApi.list().catch(() => null);
    if (list) follow(list);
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
      late.detach();
      view?.dispose();
      view = null;
      vrmLoaded = "";
      host.canvas.style.visibility = "";
      host.rate(rateBefore);
    },
  };
}
