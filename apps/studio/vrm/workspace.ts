// Native VRM workshop in the Studio (dev server only). The kit's JSON API is mounted
// by tools/vite-vrm.ts; this file is the UI (Vietnamese or English, ./lang.ts), loaded on first open by ../charakuru.ts. See docs/studio/guide.md.
//   home:      the display stand | the shelf of cards and the action under it (./home.ts)
//   character: the step bar in the top bar; stage (2D for the source and the images, one WebGL view for the rest) | panel
// The step strip opens any step already reached; a step behind the current one, and every step while the agent
// works on the character, is read only. Inputs of the early steps are saved as they change (PATCH .../early).
import { commands } from "../ui/commands";
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { dialog } from "../ui/dialog";
import { field, input, textarea } from "../ui/field";
import { bindTips, toast } from "./notice";
import { vrmApi, VrmError, type CharacterDetail, type CharacterSummary, type EarlyView } from "./api";
import { IMAGE_KEYS, defaultThreeView, type Marks, type Proportion, type ThreeView } from "./early";
import { lateUi } from "./late";
import { marksUi } from "./marks";
import { partsUi } from "./parts";
import { FIN, WORK, confirmAsk, copiedFoot, copyText, failNote, lockUi, requestDialog, runningFoot, runningPanel } from "./request";
import { HomeStand, homeAction, homeOver, ico, iconBtn, shelf, stepBar, stepName, type CardActions, type Ico } from "./home";
import { LANGS, L, getLang, onLang, setLang, type Lang } from "./lang";
import { TRIPO } from "./dialogs";

// The right panel's header for each step (the kit's title.* and desc.*), and the icon of each kind of work.
// A function: the words are read in the language of the moment.
const stepHead = (): Record<string, [Ico, string, string]> => ({
  source: ["image", L("Ảnh nguồn", "Source picture"), L("Nạp một ảnh thấy cả người nhân vật", "Load one picture of the whole character")],
  images: ["grid", L("Kiểm tra ảnh", "Check the images"), L("Xem 8 ảnh và đánh dấu chỗ cần sửa", "Check the 8 images and mark what to fix")],
  candidates: ["cube", L("Kiểm tra mesh", "Mesh check"), L("Xem mesh có lỗi không, rồi chốt đầu và thân", "Check the meshes for faults, then confirm the head and body")],
  proportion: ["body", L("Tỷ lệ", "Proportions"), L("Chỉnh cỡ và vị trí của đầu và thân", "Fit the size and position of the head and body")],
  rig: ["bone", L("Kiểm tra rig", "Check the rig"), L("Cử động xương và phần đung đưa để kiểm", "Move the bones and swaying parts to check them")],
  expressions: ["face", L("Kiểm tra biểu cảm", "Check expressions"), L("Chọn biểu cảm để xem", "Pick expressions to check them")],
  review: ["play", L("Chạy thử", "Test drive"), L("Thử chuyển động và điền thông tin model", "Try motions and fill in the model info")],
});
const KIND_ICON: Record<string, Ico> = {
  images: "grid",
  "image-fix": "pencil",
  models: "cube",
  regenerate: "refresh",
  materials: "brush",
  rig: "bone",
  expressions: "face",
  "expressions-redo": "refresh",
  free: "sparkle",
};
import { onboardDialog, remakeDialog, settingsDialog, type KitSettings, type SettingsPatch } from "./dialogs";
import { vrmView, type VrmView } from "./view";
const EARLY = ["source", "images", "candidates", "proportion"];
// The stage avatar and the folder of the pipeline that builds its GLB (docs/production/assets.md, HIYUKI).
const STAGE_AVATAR = "hiyuki";
const STAGE_PIPELINE = "D:\\METAGRIT\\charakuru-avatar\\tools";
// The kit version the first-run dialog records (tools/vite-vrm.ts serves the kit as 2.0.0).
const KIT_VERSION = "2.0.0";

// The kit answers in its own language; the codes the workshop meets get the workshop's words.
const codeSay = (): Record<string, string> => ({
  locked: L("Agent đang làm trên nhân vật này. Chờ xong hoặc bấm Dừng việc rồi mới sửa được.", "The agent is working on this character. Wait until it is done, or press Stop the work, to change it."),
  busy: L("Đang có việc của nhân vật khác. Chờ việc đó xong rồi nhờ tiếp.", "Another character has work in progress. Wait until it is done, then make the request."),
  request_busy: L("Đang có một lời nhờ chưa xong.", "A request is still open."),
  not_found: L("Không tìm thấy nhân vật.", "Character not found."),
});
const say = (e: unknown) => (e instanceof VrmError && codeSay()[e.code]) || (e instanceof Error ? e.message : String(e));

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
  bindTips(root);
  // Until the settings and the characters are in: the kit's loading box.
  const loadingText = h("span", null);
  const loading = h("div", { class: "st-vrm-loading" }, h("div", { class: "st-vrm-lbox" }, h("span", { class: "st-vrm-spin" }), loadingText));
  root.append(loading);
  // While a model loads into the viewer.
  const vloadText = h("span", null);
  const vload = h("div", { class: "st-vrm-vload", hidden: true }, h("span", { class: "st-vrm-spin" }), vloadText);

  const bar = h("header", { class: "st-vrm-bar" });
  const state = h("span", { class: "st-vrm-state" });
  const themeBtn = h("button", { type: "button", class: "st-vrm-ib", on: { click: () => void setSettings({ theme: kitSettings?.theme === "dark" ? "light" : "dark" }) } });
  const gearBtn = h("button", { type: "button", class: "st-vrm-ib", on: { click: () => openSettings() } }, ico("gear", 18));
  const close = button({ variant: "bare", cmd: "vrm.close", attrs: { class: "st-vrm-close" } }, "✕");
  // The kit's brand: its logo (home) and the sponsor line, with Tripo's mark for each theme (screens.mjs top()).
  // The pictures come from the kit's public/brand through tools/vite-vrm.ts; the sponsor line stays English, as in the kit.
  const brand = h("button", { type: "button", class: "st-vrm-logo", on: { click: () => void goHome() } }, h("img", { src: "/__vrm/brand/logo.svg", alt: "Charakuru" }));
  const kbrand = h(
    "div",
    { class: "st-vrm-kbrand" },
    brand,
    h(
      "a",
      { class: "st-vrm-spon", href: TRIPO, target: "_blank", rel: "noopener noreferrer sponsored", "aria-label": "Sponsored by Tripo" },
      h("small", null, "Sponsored by"),
      h("span", null, h("img", { class: "l", src: "/__vrm/brand/tripo-light.png", alt: "" }), h("img", { class: "d", src: "/__vrm/brand/tripo-dark.png", alt: "" }), "Tripo"),
    ),
  );
  // The kit's language picker (globe, select, caret), here Tiếng Việt or English only.
  const langSel = h("select", { on: { change: () => setLang(langSel.value as Lang) } }, LANGS.map(([v, n]) => h("option", { value: v }, n)));
  langSel.value = getLang();
  const langBox = h("label", { class: "st-vrm-lang", title: "Ngôn ngữ / Language" }, ico("globe", 17), langSel, ico("caret", 14));
  langSel.setAttribute("aria-label", "Ngôn ngữ / Language");
  // The kit's credit at the bottom left of the home screen.
  const credit = h("div", { class: "st-vrm-credit" }, h("span", null, "Made by ", h("b", null, "Nano（ナノ）")), h("img", { src: "/__vrm/brand/nano-avatar.jpg", alt: "" }));

  const stage = h("div", { class: "st-vrm-stage" });
  const stage3d = h("div", { class: "st-vrm-3d" });
  const stage2d = h("div", { class: "st-vrm-2d" });
  const over = h("div", { class: "st-vrm-over" });
  stage.append(stage3d, stage2d, over);
  const vtitle = h("span", { class: "st-vrm-pt" });
  const vtools = h("span", { class: "st-vrm-tools" });
  const vhead = h("header", { class: "st-vrm-ph" }, vtitle, vtools);
  const vfoot = h("div", { class: "st-vrm-vfoot" });
  const vpc = h("section", { class: "st-vrm-vpc bare" }, vhead, stage, vfoot);
  const lcol = h("div", { class: "st-vrm-lcol" });
  const ws = h("div", { class: "st-vrm-ws" }, lcol, vpc);
  const shelfBox = h("div", { class: "st-vrm-shelf", role: "region" });
  const act = h("footer", { class: "st-vrm-act" });
  const side = h("div", { class: "st-vrm-rcol" }, shelfBox, act);
  const rpHead = h("header", { class: "st-vrm-rph" });
  const rpBody = h("div", { class: "st-vrm-rpb" });
  const rp = h("div", { class: "st-vrm-rp", role: "region" }, rpHead, rpBody);
  const foot = h("footer", { class: "st-vrm-act" });
  const panel = h("div", { class: "st-vrm-panel" }, rp, foot);
  const body = h("div", { class: "st-vrm-body home" }, ws, side, panel);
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
  // The finished character's mode: Preview (play with it) or Request (ask the agent for any change).
  let mode: "preview" | "edit" = "preview";
  // The source picture's zoom (the kit's W.zoom) and the part a "remake one part" request makes again.
  let srcZoom = 1;
  let srcFit: (() => void) | null = null;
  let srcRO: ResizeObserver | null = null;
  let regenPart: "head" | "body" | null = null;
  const stopped = new Set<string>();
  let poll = 0;
  let polling = false;
  let lastState: string | null = null;
  // Home: the picked character stands on the display stand; opening it moves to its steps.
  let screen: "home" | "char" = "home";
  let pickId = "";
  let homeDetail: CharacterDetail | null = null;
  let stand: HomeStand | null = null;
  // A picture of each character's model once it was loaded (the kit's snapshots): cards and step dots.
  const snaps: Record<string, string> = {};
  // The kit's settings (theme, agent, image mode), shared with the kit's own app.
  let kitSettings: KitSettings | null = null;
  // The request text copied for a character, for "Copy lại", until its request is gone.
  const copiedText: Record<string, { text: string; request: string }> = {};
  // A failed request closed by the user, by character: its note stays hidden.
  const dismissed: Record<string, string> = {};
  let reqOpen: { id: string; dlg: ReturnType<typeof requestDialog> } | null = null;
  const lock = lockUi(stage);

  // The words on the elements made once, set again when the language changes (the rest is drawn each time).
  function relabel() {
    root.setAttribute("aria-label", L("Xưởng avatar VRM", "VRM avatar workshop"));
    loadingText.textContent = L("Đang nạp", "Loading");
    vloadText.textContent = L("Đang nạp model…", "Loading the model…");
    gearBtn.setAttribute("aria-label", L("Cài đặt", "Settings"));
    gearBtn.title = L("Cài đặt", "Settings");
    close.setAttribute("aria-label", L("Về sân khấu", "Back to the stage"));
    close.title = L("Về sân khấu", "Back to the stage");
    brand.title = L("Trang chính · Về danh sách nhân vật", "Home · Back to the characters");
    brand.setAttribute("aria-label", L("Trang chính", "Home"));
    langSel.value = getLang();
    shelfBox.setAttribute("aria-label", L("Kệ nhân vật", "Character shelf"));
    rp.setAttribute("aria-label", L("Bảng của bước", "Step panel"));
    state.textContent = lastState === "unconfigured" ? L("chưa thấy kit", "kit not found") : lastState === "error" ? L("lỗi", "error") : "";
  }
  relabel();
  // The text over the stage when there is nothing to show, kept as a function to say it again in another language.
  let noted: (() => string) | null = null;
  // The language changed while the workshop was hidden: its screen is drawn again once it is back.
  let langStale = false;
  // Another language: the words drawn once, then the screen as it is now (home, or the open character), from the
  // data already loaded.
  function redrawLang() {
    drawBar();
    if (screen === "home") drawHome();
    else {
      void drawStage();
      drawPanel();
    }
    if (noted && !stage2d.hidden && stage2d.querySelector(":scope > .st-vrm-empty")) note(noted);
  }
  onLang(() => {
    relabel();
    if (shown) redrawLang();
    else langStale = true;
  });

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
  const working = (kinds: string[]) => running() && kinds.includes(jobOf(detail)?.kind ?? "");
  // One character works with the agent at a time: the other one holding a request, if any.
  const busyOther = () => chars.find((x) => x.id !== openId && jobOf(x) && jobOf(x)!.stage !== "failed") ?? null;
  const shownStep = () => (detail?.finished ? "review" : (viewStep ?? detail?.step ?? "source"));
  const lookingBack = () => !!detail && !detail.finished && shownStep() !== detail.step;
  const readOnly = () => !detail || running() || lookingBack() || detail.finished;

  const marks = marksUi({
    id: () => openId,
    data: () => early,
    marks: () => local!.marks,
    readOnly,
    changed: () => save("marks"),
    redraw: () => (drawStage(), drawPanel()),
    working,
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
    working,
    regen: () => regenPart,
    dark: () => kitSettings?.theme !== "light",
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

  function note(text: () => string) {
    noted = text;
    stage2d.replaceChildren(h("p", { class: "st-vrm-empty" }, text()));
    stage2d.hidden = false;
    stage3d.hidden = true;
  }

  async function refreshList() {
    chars = await vrmApi.list();
    drawHome();
  }

  const pickChar = () => chars.find((x) => x.id === pickId) ?? chars[0] ?? null;
  const cardActions: CardActions = {
    pick(id) {
      pickId = id;
      drawHome();
      void homeStage();
    },
    open: (id) => void openChar(id),
    rename: (id) => renameAsk(id),
    thumb: (id) =>
      chooseFile("image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm", (f) =>
        void vrmApi
          .setThumbnail(id, f)
          .then(() => (toast(L("Đã đổi ảnh đại diện.", "Thumbnail changed.")), refreshList()))
          .catch((e) => toast(say(e))),
      ),
    duplicate: (id) =>
      void vrmApi
        .duplicate(id)
        .then((c) => (toast(L("Đã nhân bản", "Duplicated") + " · " + c.name), refreshList()))
        .catch((e) => toast(say(e))),
    exportVrm(id) {
      const c = chars.find((x) => x.id === id);
      if (c) download(vrmApi.exportVrm(id), c.name + ".vrm");
    },
    remove(id) {
      const c = chars.find((x) => x.id === id);
      if (c)
        confirmAsk({
          title: L("Xóa nhân vật?", "Delete it?"),
          text: L(`“${c.name}” vào thùng rác trong thư mục dữ liệu, chưa mất ngay.`, `“${c.name}” goes to the trash in the storage folder, so it is not gone right away.`),
          ok: L("Xóa", "Delete"),
          danger: true,
          run: () => void removeChar(id),
        });
    },
  };

  // The shelf, the action under it and the words over the stand; nothing while a character is open.
  function drawHome() {
    if (screen !== "home") return;
    const c = pickChar();
    shelfBox.replaceChildren(...shelf({ chars, pick: c?.id ?? "", job: jobOf, snap: (id) => snaps[id] ?? null, importKit, create: () => void createChar(), a: cardActions }));
    act.replaceChildren(homeAction(c, jobOf(c), (id) => void openChar(id), () => void createChar()));
    over.replaceChildren(...homeOver(c, jobOf(c)), credit);
  }

  // The stand shows what the picked character has: its source picture, from level 2 its model (the kit's wantRig).
  async function homeStage() {
    if (screen !== "home" || lastState !== "ready") return;
    const c = pickChar();
    stage2d.hidden = true;
    stage3d.hidden = false;
    const v = ensureView();
    parts.detach();
    late.detach();
    v.layout(null);
    if (!stand) {
      stand = new HomeStand(v);
      stand.tint(kitSettings?.theme !== "light");
    }
    const st = stand;
    v.onFrame((dt) => {
      const p = pickChar();
      st.update(dt, p?.id ?? "", p?.level ?? 0);
    });
    let d = c && homeDetail?.id === c.id && homeDetail.updatedAt === c.updatedAt ? homeDetail : null;
    if (c && !d) {
      d = await vrmApi.get(c.id).catch(() => null);
      if (screen !== "home" || pickChar()?.id !== c.id) return;
      homeDetail = d;
    }
    st.setArt(d?.files?.source ?? null);
    const url = c && (c.level ?? 0) >= 2 ? (d?.files?.vrm ?? "") : "";
    if (url === vrmLoaded) return;
    vrmLoaded = url;
    if (!url || !c) return v.showObject(null);
    try {
      await v.loadVrm(url);
      if (!snaps[c.id] && v.vrm) {
        snaps[c.id] = v.snapshot(v.vrm.scene);
        drawHome();
      }
    } catch {
      vrmLoaded = "";
      v.showObject(null);
    }
  }

  function applyScreen() {
    const home = screen === "home";
    body.classList.toggle("home", home);
    side.hidden = !home;
    panel.hidden = home;
    over.hidden = !home;
    view?.showGizmo(!home && shownStep() !== "candidates");
  }

  // The finished character's two modes, in place of the step bar (the kit's modeBar); off while the agent works.
  function modeBar() {
    const b = (m: "preview" | "edit", icon: Ico, label: string, tip: string) =>
      h(
        "button",
        { type: "button", class: "st-vrm-mode" + (mode === m ? " on" : ""), disabled: running(), "aria-pressed": String(mode === m), title: `${label} · ${tip}`, on: { click: () => mode !== m && ((mode = m), drawPanel()) } },
        ico(icon, 17),
        label,
      );
    return h(
      "nav",
      { class: "st-vrm-modes", "aria-label": L("Chế độ", "Modes") },
      b("preview", "play", L("Xem", "Preview"), L("Chơi với nhân vật đã xong", "Play with the finished character")),
      h("span", { class: "st-vrm-msep" }),
      b("edit", "sparkle", L("Nhờ", "Request"), L("Nhờ agent sửa bất cứ gì", "Ask the agent for any change")),
    );
  }

  // The top bar: the name (home), the crumb and the step bar or the modes (a character).
  function drawBar() {
    const d = screen === "char" ? detail : null;
    const bits: Node[] = [kbrand];
    if (d) {
      bits.push(
        h("div", { class: "st-vrm-crumb" }, h("button", { type: "button", class: "st-vrm-ib", "aria-label": L("Trang chính", "Home"), title: L("Trang chính · Về danh sách nhân vật", "Home · Back to the characters"), on: { click: () => void goHome() } }, ico("home", 18)), h("b", null, d.name)),
        h("div", { class: "st-vrm-mid" }, d.finished ? modeBar() : stepBar({ step: d.step, finished: d.finished, job: jobOf(d), open: shownStep(), source: d.files?.source ?? null, snapshot: snaps[d.id] ?? null, go: goStep })),
      );
    } else bits.push(h("div", { class: "st-vrm-mid" }));
    const dark = kitSettings?.theme !== "light";
    const label = dark ? L("Đổi sang giao diện sáng", "Switch to light") : L("Đổi sang giao diện tối", "Switch to dark");
    themeBtn.setAttribute("aria-label", label);
    themeBtn.title = label;
    themeBtn.replaceChildren(ico(dark ? "sun" : "moon", 18));
    bits.push(state, langBox, themeBtn);
    if (!d) bits.push(gearBtn);
    bar.replaceChildren(...bits, close);
  }

  // Light or dark, as the kit's theme: the workshop's colours, the 3D view and the stand.
  // The workshop's dialogs open in the shared portal, outside the workshop: a mark on <html> gives them its theme.
  const markLight = () => document.documentElement.toggleAttribute("data-vrm-light", shown && kitSettings?.theme === "light");

  function applyTheme() {
    const dark = kitSettings?.theme !== "light";
    root.classList.toggle("light", !dark);
    markLight();
    view?.setTheme(dark);
    stand?.tint(dark);
    drawBar();
  }

  async function setSettings(p: SettingsPatch) {
    try {
      kitSettings = { ...(await vrmApi.patchSettings(p)) };
      applyTheme();
    } catch (e) {
      toast(say(e));
    }
  }

  function openSettings() {
    if (!kitSettings) return;
    settingsDialog({
      get: () => kitSettings!,
      set: setSettings,
      openFolder: () => void vrmApi.openFolder().catch((e) => toast(say(e))),
      importKit,
    });
  }

  async function goHome() {
    if (screen === "home") return;
    await flush();
    for (const f of Object.keys(timers) as Field[]) window.clearTimeout(timers[f]);
    for (const k of Object.keys(pend) as Field[]) delete pend[k];
    // The request dialog goes; a copied request stays copied (its note is on the card).
    if (reqOpen) {
      reqOpen.dlg.taken();
      reqOpen = null;
    }
    pickId = openId || pickId;
    openId = "";
    detail = null;
    early = null;
    local = null;
    viewStep = null;
    marks.reset();
    parts.reset();
    late.reset();
    lock.update(null);
    screen = "home";
    applyScreen();
    drawBar();
    drawHome();
    await homeStage();
  }

  async function createChar() {
    try {
      const c = await vrmApi.create();
      await refreshList();
      await openChar(c.id);
    } catch (e) {
      toast(say(e));
    }
  }

  function importKit() {
    chooseFile(".charakit", (f) =>
      void vrmApi
        .importKit(f)
        .then((c) => {
          toast(L("Đã nạp kit", "Kit imported") + " · " + c.name);
          pickId = c.id;
          return refreshList().then(() => homeStage());
        })
        .catch((e) => toast(say(e))),
    );
  }

  function renameAsk(id: string) {
    const c = chars.find((x) => x.id === id);
    if (!c) return;
    const name = input({ value: c.name, maxLength: 80 });
    const ok = button({ variant: "default" }, L("Đổi tên", "Rename"));
    const cancel = button({ variant: "outline" }, L("Thôi", "Cancel"));
    const dlg = dialog({ title: L("Đổi tên", "Rename"), closeLabel: L("Đóng", "Close"), body: field({ label: L("Tên", "Name"), control: name }).root, footer: [cancel, ok] });
    const go = () => {
      const v = name.value.trim();
      if (!v) return;
      dlg.close();
      void vrmApi
        .rename(id, v)
        .then(() => refreshList())
        .then(() => (openId === id ? openChar(id) : undefined))
        .catch((e) => toast(say(e)));
    };
    cancel.addEventListener("click", () => dlg.close());
    ok.addEventListener("click", go);
    name.addEventListener("keydown", (e) => e.key === "Enter" && go());
    dlg.open();
    name.select();
  }

  async function openChar(id: string) {
    if (screen !== "char") {
      screen = "char";
      pickId = id;
      stand?.leave();
      view?.onFrame(null);
      applyScreen();
    }
    if (id !== openId) {
      for (const f of Object.keys(timers) as Field[]) window.clearTimeout(timers[f]);
      for (const k of Object.keys(pend) as Field[]) delete pend[k];
      openId = id;
      viewStep = null;
      mode = "preview";
      local = null;
      early = null;
      marks.reset();
      parts.reset();
      late.reset();
      vrmLoaded = "";
    }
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
    if (!view) {
      view = vrmView(stage3d);
      view.setTheme(kitSettings?.theme !== "light");
      view.showGizmo(screen === "char");
    }
    return view;
  }

  function show3d() {
    stage2d.hidden = true;
    stage3d.hidden = false;
    return ensureView();
  }

  // The source: a drop zone until there is a picture, then the picture on a checkerboard at the header's zoom.
  function sourceStage() {
    const pick = () => chooseImage((f) => void uploadSource(f));
    srcRO?.disconnect();
    srcRO = null;
    srcFit = null;
    if (!early?.source) return h("button", { type: "button", class: "st-vrm-drop", disabled: readOnly(), on: { click: pick } }, ico("upload", 44), h("b", null, L("Thả ảnh nguồn vào đây", "Drop the picture here")), h("span", null, L("hoặc bấm để chọn (PNG, JPEG, WebP)", "or click to choose (PNG, JPEG, WebP)")));
    const img = h("img", { src: early.source.url, alt: L("Ảnh nguồn", "Source picture") });
    const box = h("div", { class: "st-vrm-checker" }, img);
    const fit = () => (img.style.height = `${Math.max(40, Math.round((box.clientHeight - 28) * srcZoom))}px`);
    srcFit = fit;
    srcRO = new ResizeObserver(fit);
    srcRO.observe(box);
    return box;
  }
  function srcTools() {
    const zoom = (x: "+" | "-" | "fit") => {
      srcZoom = x === "fit" ? 1 : Math.max(0.5, Math.min(4, srcZoom * (x === "+" ? 1.25 : 0.8)));
      srcFit?.();
      drawView();
    };
    const out: Node[] = [
      iconBtn("minus", L("Thu nhỏ", "Zoom out"), () => zoom("-")),
      h("span", { class: "st-vrm-zv" }, `${Math.round(srcZoom * 100)}%`),
      iconBtn("plus", L("Phóng to", "Zoom in"), () => zoom("+")),
      iconBtn("fit", L("Hiện toàn bộ", "Show all"), () => zoom("fit")),
    ];
    if (!readOnly()) out.push(h("i", { class: "st-vrm-sep" }), h("button", { type: "button", class: "st-vrm-btnsm", on: { click: () => chooseImage((f) => void uploadSource(f)) } }, ico("upload", 15), h("span", null, L("Thay ảnh", "Replace"))));
    return out;
  }

  async function drawStage() {
    const step = shownStep();
    if (step !== "candidates" && step !== "proportion") parts.detach();
    if (EARLY.includes(step)) late.detach();
    if (!detail) return note(() => L("Chọn một nhân vật, hoặc tạo mới.", "Choose a character, or make a new one."));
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
    if (!url) return note(() => L("Chưa có VRM để xem. Bước này do agent làm trong thư mục kit.", "No VRM to show yet. The agent does this step in the kit folder."));
    const v = show3d();
    late.attach(v);
    if (vrmLoaded === url) return;
    vrmLoaded = url;
    if (vload.parentElement !== stage3d) stage3d.append(vload);
    vload.hidden = false;
    try {
      await v.loadVrm(url);
      if (!snaps[detail.id] && v.vrm) {
        snaps[detail.id] = v.snapshot(v.vrm.scene);
        drawBar();
      }
    } catch (e) {
      vrmLoaded = "";
      note(() => L("Không mở được VRM: ", "Could not open the VRM: ") + say(e));
    } finally {
      vload.hidden = true;
    }
  }

  function goStep(id: string) {
    if (running()) return;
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
    const why = other
      ? L(`Chờ xong việc của ${other.name}; mỗi lần một nhân vật`, `Wait until the work on ${other.name} is done; one character at a time`)
      : (o.why ?? L("Copy lời nhờ để dán vào phiên agent", "Copies the request; paste it into the agent chat"));
    const outline = o.variant === "outline";
    return h(
      "button",
      { type: "button", class: outline ? "st-vrm-btnw" : "st-vrm-ask" + (off ? "" : " st-vrm-pulse"), disabled: off, title: why, on: { click: () => void openRequest(kind, o.input?.() ?? {}) } },
      ico(outline ? "refresh" : "sparkle", outline ? 16 : 18),
      outline ? label : h("span", null, label),
    );
  }

  // The right panel's header (the kit's rph): the icon carries the description as its tooltip.
  function rph(icon: Ico, title: string, desc: string, badge?: string) {
    rpHead.replaceChildren(
      h("span", { class: "st-vrm-rpi", title: desc ? `${title} · ${desc}` : title }, ico(icon, 19)),
      h("b", null, title, badge ? h("em", { class: "st-vrm-ro" }, badge) : null),
    );
  }
  const askBtn = (icon: Ico, label: string, click: () => void, o: { off?: boolean; title?: string } = {}) =>
    h("button", { type: "button", class: "st-vrm-ask", disabled: !!o.off, title: o.title ?? label, on: { click } }, ico(icon, 18), h("span", null, label));
  const wideBtn = (icon: Ico, label: string, click: () => void, o: { off?: boolean; title?: string } = {}) =>
    h("button", { type: "button", class: "st-vrm-btnw", disabled: !!o.off, title: o.title ?? label, on: { click } }, ico(icon, 16), label);

  // The mesh check's view of the selected part above the right panel, and enlarged over the workspace.
  function candExtras(on: boolean) {
    panel.querySelector(":scope > .st-vrm-rvp")?.remove();
    ws.querySelector(":scope > .st-vrm-zoomm")?.remove();
    if (!on) return;
    const top = parts.candView();
    if (top) panel.prepend(top);
    const z = parts.zoomLayer();
    if (z) ws.append(z);
  }

  function drawPanel() {
    drawBar();
    drawView();
    if (!detail) {
      candExtras(false);
      lock.update(null);
      rpHead.replaceChildren();
      rpBody.replaceChildren();
      foot.replaceChildren();
      return;
    }
    const d = detail;
    const step = shownStep();
    const j = jobOf(d);
    candExtras(step === "candidates" && !d.finished);
    lock.update(j);
    const busy = !!j && running();
    rp.classList.toggle("busy", busy);
    if (j && busy) {
      rph(KIND_ICON[j.kind] ?? "sparkle", WORK[j.kind] ?? L("Agent đang làm", "The agent is working"), L("Agent đang làm; xong thì làm tiếp được", "The agent is working; you can continue when it is done"));
      const steps = runningPanel(j);
      rpBody.replaceChildren(...(steps ? [steps] : []));
      foot.replaceChildren(runningFoot(j, () => stopAsk(d.id, j.id)));
      foot.hidden = false;
      return;
    }
    let body: (Node | null)[] = [];
    let feet: (Node | null)[] = [];
    if (d.finished) {
      const edit = mode === "edit";
      rph(
        edit ? "sparkle" : "play",
        edit ? L("Nhờ", "Request") : L("Xem", "Preview"),
        edit ? L("Nhờ agent sửa bất cứ gì", "Ask the agent for any change") : L("Chơi với nhân vật đã xong", "Play with the finished character"),
      );
      [body, feet] = edit ? editPanel() : previewPanel(d);
    } else {
      const [icon, title, desc] = stepHead()[step] ?? ["image", stepName(step), ""];
      rph(icon, title, desc, lookingBack() ? L("Xem lại", "Looking back") : undefined);
      [body, feet] = stepPanel(d, step);
      // An earlier step only shows what was made: back to the current step, or remake from this one.
      if (lookingBack())
        feet = [
          askBtn("chev", L("Về bước hiện tại", "Back to the current step"), () => goStep(d.step)),
          // As the kit's lookFoot, on every step: from the source the dialog starts at the images.
          wideBtn("refresh", L("Làm lại từ bước này…", "Remake from this step…"), () => remake(d, step, false), { off: running() }),
        ];
    }
    if (j?.stage === "copied") feet = [copiedFoot(() => void recopy(d.id), () => void cancelCopied(d.id))];
    if (j?.stage === "failed") feet.unshift(failNote(j, () => dismissFailure(d)));
    rpBody.replaceChildren(...body.filter((b): b is Node => b !== null));
    foot.replaceChildren(...feet.filter((b): b is Node => b !== null));
    foot.hidden = !foot.childElementCount;
  }

  // The body and the button island of a step being made.
  function stepPanel(d: CharacterDetail, step: string): [(Node | null)[], (Node | null)[]] {
    if (EARLY.includes(step) && !early) return [[h("p", { class: "st-vrm-hint" }, L("Đang nạp dữ liệu bước…", "Loading the step…"))], []];
    if (step === "source") {
      const pick = () => chooseImage((f) => void uploadSource(f));
      return [
        sourcePanel(readOnly()),
        [early?.source ? reqButton("images", L("Nhờ vẽ 8 ảnh", "Request the images")) : askBtn("upload", L("Chọn ảnh", "Choose a picture"), pick, { off: readOnly() })],
      ];
    }
    if (step === "images") {
      const n = marks.count();
      const all = IMAGE_KEYS.every((k) => early?.images[k]);
      const body: (Node | null)[] = [h("p", { class: "st-vrm-label" }, n ? L(`Cần sửa · ${n}`, `Fixes · ${n}`) : L("Cần sửa", "Fixes")), marks.panel()];
      if (n && !readOnly()) body.push(button({ variant: "outline", size: "sm", onClick: () => (marks.clear(), drawStage(), drawPanel()) }, L("Xóa mọi dấu", "Clear all marks")));
      return [
        body,
        [
          n
            ? reqButton("image-fix", L(`Nhờ sửa ảnh (${n})`, `Request the fixes (${n})`))
            : reqButton("models", L("Nhờ dựng mesh", "Request the meshes"), { off: !all, why: all ? undefined : L("Cần đủ 8 ảnh", "Available once all 8 images exist") }),
        ],
      ];
    }
    if (step === "candidates") {
      const both = !!(early?.candidates?.head && early?.candidates?.body);
      const why = both ? undefined : L("Cần có cả đầu và thân", "Available once the head and the body exist");
      return [
        [parts.candidatesPanel()],
        [
          reqButton("materials", L("Nhờ tách UV và lắp", "Request texturing and assembly"), { off: !both, why }),
          h(
            "div",
            { class: "st-vrm-row2" },
            reqButton("regenerate", L("Nhờ dựng lại đầu", "Remake the head"), { off: !both, why, input: () => ((regenPart = "head"), { part: "head" }), variant: "outline" }),
            reqButton("regenerate", L("Nhờ dựng lại thân", "Remake the body"), { off: !both, why, input: () => ((regenPart = "body"), { part: "body" }), variant: "outline" }),
          ),
        ],
      ];
    }
    if (step === "proportion") return [[parts.proportionPanel()], [reqButton("rig", L("Nhờ rig", "Request rigging"), { off: !early?.assembled?.length })]];
    if (step === "rig") return [late.rigPanel(), [reqButton("expressions", L("Nhờ biểu cảm", "Request expressions"), { off: (d.level ?? 0) < 3 })]];
    if (step === "expressions") {
      const feet: (Node | null)[] = [];
      if (!lookingBack()) {
        const toReview = () =>
          void vrmApi
            .review(d.id)
            .then(() => (toast(L("Sang chạy thử · Thử chuyển động và điền thông tin model", "On to the test drive · Try the motions and fill in the model info")), openChar(d.id)))
            .catch((e) => toast(say(e)));
        feet.push(
          askBtn("chev", L("Sang chạy thử", "Go on to the test drive"), toReview, {
            off: running() || !d.integrated,
            title: d.integrated
              ? L("Sang chạy thử · Sang ngay, không cần agent", "Go on to the test drive · Moves on to the test drive right away, without the agent")
              : L("Sang chạy thử · Dùng được khi VRM đã có biểu cảm gắn vào thân", "Go on to the test drive · Available once the expressions are on the body in the VRM"),
          }),
        );
        const redo = reqButton("expressions-redo", L("Nhờ làm lại biểu cảm", "Redo the expressions"), {
          variant: "outline",
          why: L("Viết cần sửa gì trước", "Write what to change first"),
          input: () => ({ note: late.note() }),
        });
        late.watch(redo, () => !!late.note());
        feet.push(redo);
      }
      return [late.exprPanel(), feet];
    }
    // The test drive: the model info; the motions are in the left column.
    const feet =
      d.step === "review" && !lookingBack()
        ? [
            askBtn("check", L("Đánh dấu hoàn thành", "Mark as finished"), () => finishAsk(d), {
              off: running() || !d.files?.vrm,
              title: L("Đánh dấu hoàn thành · Các bước làm đóng lại và mở nhân vật đã xong", "Mark as finished · The production steps close and the finished character opens"),
            }),
          ]
        : [];
    return [late.infoPanel(), feet];
  }

  // Before a picture: what works well (the kit's chips); after: the features to keep, for the image request.
  function sourcePanel(ro: boolean) {
    if (!early?.source) {
      const chip = (icon: Ico, label: string, tip: string) => h("span", { class: "st-vrm-chip2", title: `${label} · ${tip}` }, ico(icon, 16), label);
      return [
        h(
          "div",
          { class: "st-vrm-sec" },
          h("p", { class: "st-vrm-label" }, L("Ảnh hợp", "Works well")),
          h(
            "div",
            { class: "st-vrm-chips" },
            chip("body", L("Cả người", "Whole body"), L("Thấy từ đầu tới chân", "From head to toe")),
            chip("face", L("Một nhân vật", "One character"), L("Chỉ vẽ một nhân vật", "Only one character")),
            chip("split", L("Ít che nhau", "Little overlap"), L("Tay chân và tóc không che thân nhiều", "Limbs and hair do not cover the body much")),
            chip("image", L("Nền đơn giản", "Plain background"), L("Nền một màu hoặc đơn giản", "A plain or simple background")),
          ),
        ),
      ];
    }
    const feat = textarea({ rows: 4, value: local?.features ?? "", readOnly: ro, placeholder: L("Ví dụ: hai mắt khác màu", "e.g. the eyes have different colours") });
    feat.title = L("Đặc điểm giữ lại · Đưa vào lời nhờ vẽ ảnh", "Features to keep · Goes into the image request");
    feat.addEventListener("input", () => {
      if (!local || ro) return;
      local.features = feat.value;
      save("features");
    });
    return [field({ label: L("Đặc điểm giữ lại", "Features to keep"), control: feat }).root];
  }

  // The finished character, Preview: the model info (and the Studio's own extras); export and remake below.
  function previewPanel(d: CharacterDetail): [(Node | null)[], (Node | null)[]] {
    const mb = d.vrmSize ? Math.max(1, Math.round(d.vrmSize / 1048576)) : 0;
    const exportVrm = () =>
      late.author() ? download(vrmApi.exportVrm(d.id), d.name + ".vrm") : toast(L("Điền Tác giả trong Thông tin model trước khi xuất.", "Enter the author in the model info before exporting."));
    const kit = h(
      "div",
      { class: "st-vrm-sec" },
      h("p", { class: "st-vrm-label" }, L("Gói kit", "Kit")),
      button({ variant: "outline", size: "sm", onClick: () => download(vrmApi.exportKit(d.id), d.name + ".charakit") }, L("Xuất .charakit", "Export .charakit")),
    );
    return [
      [...late.infoPanel(), stageSection(), kit],
      [
        askBtn("download", L("Xuất VRM", "Export VRM"), exportVrm, { title: L(`Xuất VRM · VRM 1.0${mb ? ` · khoảng ${mb} MB` : ""}`, `Export VRM · VRM 1.0${mb ? ` · about ${mb} MB` : ""}`) }),
        wideBtn("refresh", L("Làm lại…", "Remake…"), () => remake(d, "images", true), { off: running() }),
      ],
    ];
  }

  // The finished character, Request: what to change, the request and its picture; the copy button below.
  function editPanel(): [(Node | null)[], (Node | null)[]] {
    const free = reqButton("free", L("Copy lời nhờ", "Copy the request"), { input: late.freeInput, why: L("Viết lời nhờ trước", "Write your request first") });
    late.watch(free, () => !!late.freeInput().text);
    return [late.freePanel(), [free]];
  }

  // The viewer card (the kit's viewport): its title and tools, the left column of the late steps, the play bar.
  function drawView() {
    const d = screen === "char" ? detail : null;
    vpc.classList.toggle("bare", !d);
    view?.showGizmo(!!d && shownStep() !== "candidates");
    if (!d) {
      vhead.hidden = true;
      lcol.hidden = true;
      ws.classList.remove("has-l", "wide");
      vfoot.replaceChildren();
      return;
    }
    const step = shownStep();
    vhead.hidden = false;
    if (EARLY.includes(step)) {
      vtitle.textContent = step === "proportion" ? L("Nhìn tự do", "Free view") : step === "candidates" ? L("Kiểm tra mesh", "Mesh check") : stepName(step);
      vtools.replaceChildren(...(step === "candidates" ? parts.candTools() : step === "source" && early?.source ? srcTools() : []));
      lcol.hidden = true;
      ws.classList.remove("has-l", "wide");
      vfoot.replaceChildren();
      return;
    }
    const head = late.viewHead(!!d.finished && mode === "edit");
    vtitle.textContent = head.title;
    vtools.replaceChildren(...head.tools);
    const col = late.leftCol();
    lcol.replaceChildren(...col);
    lcol.hidden = !col.length;
    ws.classList.toggle("has-l", col.length > 0);
    ws.classList.toggle("wide", step === "expressions");
    vfoot.replaceChildren(...(d.finished || step === "review" ? [late.transport()] : []));
  }

  // The avatar on the Studio stage is a GLB made from a finished character by its own pipeline (katana sockets, baked
  // springs, its clips; docs/production/assets.md). The workshop shows the way there and never writes public/.
  function stageSection() {
    const copy = () =>
      void navigator.clipboard
        .writeText(STAGE_PIPELINE)
        .then(() => toast(L("Đã copy đường dẫn pipeline.", "Pipeline path copied."), { icon: "copy" }))
        .catch((e) => toast(say(e)));
    return h(
      "div",
      { class: "st-vrm-sec" },
      h("p", { class: "st-vrm-label" }, L("Trên sân Studio", "On the Studio stage")),
      h(
        "p",
        { class: "st-vrm-hint" },
        L(
          "HIYUKI trên sân là GLB riêng (public/assets/hiyuki/HIYUKI.glb), dựng từ VRM bằng pipeline charakuru-avatar: retarget clip, nướng lò xo, gắn kiếm. Muốn đưa nhân vật này lên sân: Xuất VRM, chạy pipeline (docs/production/assets.md), rồi chép GLB khi đã duyệt.",
          "HIYUKI on the stage is its own GLB (public/assets/hiyuki/HIYUKI.glb), built from the VRM by the charakuru-avatar pipeline: clips retargeted, springs baked, sword attached. To bring this character to the stage: export the VRM, run the pipeline (docs/production/assets.md), then copy the GLB once it is approved.",
        ),
      ),
      h(
        "div",
        { class: "st-vrm-seg" },
        button({ variant: "outline", size: "sm", onClick: () => host.leave(STAGE_AVATAR) }, L("Xem HIYUKI trên sân", "See HIYUKI on the stage")),
        button({ variant: "ghost", size: "sm", attrs: { title: STAGE_PIPELINE }, onClick: copy }, L("Copy đường dẫn pipeline", "Copy the pipeline path")),
      ),
    );
  }

  // Remake: the character, or a copy of it, goes back to a step; what later steps made is taken off.
  function remake(d: CharacterDetail, from: string, copy: boolean) {
    remakeDialog({
      from,
      copy,
      async go(step, asCopy) {
        try {
          await flush();
          const c = await vrmApi.remake(d.id, step, asCopy);
          toast(L(`Đang làm lại · ${stepName(step)}: bắt đầu từ đây`, `Remaking · ${stepName(step)}: starting here`));
          await refreshList();
          if (asCopy) await openChar(c.id);
          else {
            viewStep = null;
            await openChar(d.id);
          }
          return true;
        } catch (e) {
          toast(say(e));
          return false;
        }
      },
    });
  }

  function chooseFile(accept: string, fn: (f: File) => void) {
    const i = h("input", { type: "file", accept });
    i.addEventListener("change", () => {
      const f = i.files?.[0];
      if (f) fn(f);
    });
    i.click();
  }
  const chooseImage = (fn: (f: File) => void) => chooseFile("image/png,image/jpeg,image/webp", fn);

  async function uploadSource(file: File) {
    if (!detail || readOnly()) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast(L("Chọn ảnh PNG, JPEG hoặc WebP.", "Choose a PNG, JPEG or WebP picture."));
    try {
      await flush();
      adopt(await vrmApi.putSource(detail.id, file));
      srcZoom = 1;
      toast(L("Đã nạp ảnh nguồn · Nhờ vẽ 8 ảnh để agent vẽ tám góc nhìn", "Picture loaded · Request the images to have the agent draw 8 views"), { icon: "image" });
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
    // A request that went before is over: its entry must not close this dialog when the poll sees it go.
    delete copiedText[d.id];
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
            toast(L("Không copy được vào bộ nhớ tạm. Chọn lời nhờ rồi copy tay.", "Could not copy to the clipboard. Select the request and copy it."), { error: true });
            return false;
          }
          try {
            const saved = await vrmApi.request(id, kind, input, draft.request.id, text);
            copiedText[id] = { text, request: saved.request.id };
            if (kind === "free") await late.sendPicture(saved.request.id).catch((e) => toast(L("Không gửi được ảnh kèm: ", "Could not send the attached picture: ") + say(e)));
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
    if (text && (await copyText(text))) toast(L("Đã copy lại · Dán vào phiên agent.", "Copied again · Paste it into the agent chat."), { icon: "copy" });
    else toast(L("Không copy được vào bộ nhớ tạm. Chọn lời nhờ rồi copy tay.", "Could not copy to the clipboard. Select the request and copy it."), { error: true });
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
      title: L("Dừng việc?", "Stop the work?"),
      text: L("Khóa được gỡ và bước trở về như trước lời nhờ. Không làm tiếp giữa chừng được.", "The lock comes off and the step goes back to before the request. It cannot resume midway."),
      ok: L("Dừng", "Stop"),
      danger: true,
      run: () =>
        void vrmApi
          .cancel(jobId)
          .then(() => (stopped.add(jobId), toast(L("Đã dừng việc · Dừng cả trong phiên agent nữa.", "The work was stopped · Stop it in the agent chat as well.")), openId === id ? openChar(id) : undefined))
          .catch((e) => toast(say(e))),
    });
  }

  function finishAsk(d: CharacterDetail) {
    confirmAsk({
      title: L("Đánh dấu hoàn thành?", "Mark as finished?"),
      text: L("Các bước làm đóng lại và mở nhân vật đã xong.", "The production steps close and the finished character opens."),
      ok: L("Đánh dấu hoàn thành", "Mark as finished"),
      flow: [L("Chạy thử", "Test drive"), L("Hoàn thành", "Finished")],
      run: () =>
        void vrmApi
          .finish(d.id)
          .then(() => (toast(L("Đã hoàn thành · Chỉnh hoặc xuất ngay tại đây.", "Finished · Adjust or export it from here.")), (viewStep = null), openChar(d.id)))
          .catch((e) => toast(say(e))),
    });
  }

  // What the agent did since the last look, for every character: took the request, finished or failed.
  const shelfSig = (list: CharacterSummary[]) => JSON.stringify(list.map((c) => [c.id, c.name, c.step, c.level, c.finished, c.updatedAt, c.thumb?.url, c.job?.stage, dismissed[c.id]]));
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
      // A job stopped here is gone, not done.
      if (pj && ["lock", "run"].includes(pj.stage) && (!j || j.stage === "done") && !stopped.has(pj.id)) toast(`${open ? L("Xong", "Done") : c.name + L(": xong", ": done")} · ${FIN[pj.kind] ?? ""}`, { ms: 5000 });
      if (j?.stage === "failed" && pj && pj.stage !== "failed")
        toast(`${open ? L("Không xong", "It did not work") : c.name + L(": không xong", ": it did not work")} · ${j.error?.message || L("Agent không gửi lý do.", "The agent sent no reason.")}`, { error: true });
    }
    if (moved) {
      drawHome();
      void homeStage();
    }
    // The progress on the cards moves without a redraw (the kit's live()).
    for (const c of list) {
      const bar = shelfBox.querySelector<HTMLElement>(`[data-cprog="${c.id}"]`);
      if (bar) bar.style.width = Math.round((c.job?.progress ?? 0) * 100) + "%";
    }
  }

  async function removeChar(id: string) {
    try {
      if (openId === id) await goHome();
      await vrmApi.remove(id);
      if (pickId === id) pickId = "";
      delete snaps[id];
      toast(L("Đã xóa.", "Deleted."));
      await refreshList();
      await homeStage();
    } catch (e) {
      toast(say(e));
    }
  }

  async function boot() {
    try {
      const s = await vrmApi.status();
      lastState = s.ready ? "ready" : "unconfigured";
      // The data folder is in the settings, as in the kit; the bar speaks only when something is wrong.
      state.textContent = s.ready ? "" : L("chưa thấy kit", "kit not found");
      if (!s.ready) {
        note(() => L("Chưa thấy kit Charakuru. Đặt kit trong studio.local.json.", "Charakuru kit not found. Set the kit in studio.local.json."));
        return;
      }
      kitSettings = { ...(await vrmApi.settings()) } as KitSettings;
      applyTheme();
      if (kitSettings.onboardedVersion == null) onboardDialog({ version: KIT_VERSION, set: setSettings });
      chars = await vrmApi.list();
      loading.classList.add("off");
      drawHome();
      if (screen === "home") {
        applyScreen();
        drawBar();
        await homeStage();
      }
    } catch (e) {
      lastState = "error";
      state.textContent = L("lỗi", "error");
      loading.classList.add("off");
      note(() => say(e));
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
    // The titles are getters: the command palette reads them in the language of the moment.
    {
      id: "vrm.folder",
      get title() {
        return L("Mở thư mục dữ liệu", "Open the data folder");
      },
      group: "Avatar VRM",
      run: () => vrmApi.openFolder(),
    },
    {
      id: "vrm.close",
      get title() {
        return L("Về sân khấu", "Back to the stage");
      },
      group: "Avatar VRM",
      run: () => host.leave(),
    },
    {
      id: "vrm.create",
      get title() {
        return L("Tạo nhân vật VRM mới", "New VRM character");
      },
      group: "Avatar VRM",
      run: () => createChar(),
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
    /** Esc inside the workshop: the top dialog first, then back from an enlarged image; true when it did something. */
    escape() {
      if (!shown) return false;
      // With the focus outside it (a redraw dropped it), the Studio's Esc must still close the dialog, not the workshop.
      const top = [...document.querySelectorAll<HTMLElement>("body > .ui-portal [role=dialog], body > .ui-portal [role=alertdialog]")].pop();
      if (top) {
        top.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        return true;
      }
      if (shownStep() === "candidates" && parts.escape()) return true;
      return shownStep() === "images" && marks.escape();
    },
    show() {
      if (shown) return;
      shown = true;
      rateBefore = host.rate();
      host.rate(0);
      host.canvas.style.visibility = "hidden";
      root.style.left = host.left() + "px";
      root.hidden = false;
      markLight();
      void boot().then(() => {
        // The language changed while hidden: the open character's panel is drawn again in the new one.
        if (!langStale || !shown) return;
        langStale = false;
        redrawLang();
      });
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
      markLight();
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
