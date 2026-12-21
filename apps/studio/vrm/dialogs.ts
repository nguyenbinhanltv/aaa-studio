// The kit's settings, first-run and remake dialogs (public/app/screens.mjs settingsDialog(), onboardDialog(),
// remakeDialog(); main.mjs ACT.themeSet/agentSet/imageSet/onbGo, remake()). The settings are the kit's own
// settings.json in the data folder (GET/PATCH /api/settings), shared with the kit's app. The language row (and the
// first-run dialog's globe and select, as the kit's langSelect) is the workshop's own: Tiếng Việt or English, set at
// once with setLang() and kept in this browser (lang.ts); the kit's settings.json language is left alone, since it
// only takes the kit's four. An open dialog follows a change of language: its title and body are drawn again.
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { dialog } from "../ui/dialog";
import { select } from "../ui/select";
import { ico, stepName } from "./home";
import { L, LANGS, getLang, onLang, setLang, type Lang } from "./lang";

// The kit's Tripo link (screens.mjs TRIPO, a sponsored invite link), shown in the settings as in the kit.
export const TRIPO = "https://tripo.pxf.io/ZVeGLR?p.invite_code=IVLLEH";

export interface KitSettings {
  language?: string;
  theme: "light" | "dark";
  agent: "claude" | "codex" | null;
  imageMode: "tripo" | "custom" | null;
  onboardedVersion: string | null;
  dataDir: string;
}
export type SettingsPatch = Partial<Pick<KitSettings, "theme" | "agent" | "imageMode" | "onboardedVersion">>;

// Named in both languages, as the kit's top.language ("言語 / Language"), so it can be found in either.
const LANG_LABEL = "Ngôn ngữ / Language";

/** The workshop's language choice (the kit's langSelect): a select that changes the language at once. */
export function langSelect() {
  return select({ options: LANGS.map(([value, label]) => ({ value, label })), value: getLang(), size: "sm", label: LANG_LABEL, onChange: (v) => setLang(v as Lang) });
}

/** The globe and the language select of the first-run dialog's header (the kit's k-lang label). */
export function langPick() {
  const s = langSelect();
  const el = h("label", { class: "st-vrm-lang", title: LANG_LABEL, style: { display: "flex", alignItems: "center", gap: "6px", marginLeft: "auto", color: "var(--muted-foreground)" } }, ico("globe", 17), s.root);
  return { el, select: s.select };
}

const seg = <V extends string>(cur: V | null, items: [V, string][], pick: (v: V) => void) =>
  h(
    "div",
    { class: "st-vrm-seg2" },
    items.map(([v, label]) => h("button", { type: "button", class: cur === v ? "on" : "", "aria-pressed": String(cur === v), on: { click: () => pick(v) } }, label)),
  );

const opt = (on: boolean, title: string, desc: string | null, pick: () => void) =>
  h("button", { type: "button", class: "st-vrm-opt" + (on ? " on" : ""), role: "radio", "aria-checked": String(on), on: { click: pick } }, h("i"), h("span", null, h("b", null, title), desc ? h("em", null, desc) : null));

const imageOpts = (cur: string | null, pick: (v: "tripo" | "custom") => void) =>
  h(
    "div",
    { class: "st-vrm-opts", role: "radiogroup", "aria-label": L("Cách làm ảnh", "How images are made") },
    opt(cur === "tripo", L("Dùng tạo ảnh của Tripo (tốn credit Tripo)", "Use Tripo image generation (uses Tripo credits)"), null, () => pick("tripo")),
    opt(cur === "custom", L("Dùng cách tạo ảnh của riêng tôi (tùy chỉnh)", "Use my own image generation (custom)"), null, () => pick("custom")),
  );

// Redraw a dialog's body and keep the focus where it was (the same button, or the language select), so Tab and Esc
// stay in the dialog.
function keep(content: HTMLElement | null, fn: () => void) {
  const a = document.activeElement;
  const sel = a instanceof HTMLSelectElement && !!content?.contains(a);
  const was = !sel && a instanceof HTMLElement && content?.contains(a) ? a.textContent : null;
  fn();
  if (!content || content.contains(document.activeElement)) return;
  const same = sel ? content.querySelector<HTMLElement>("select") : was ? [...content.querySelectorAll<HTMLElement>("button")].find((b) => b.textContent === was) : null;
  (same ?? content).focus();
}

// While the dialog is open, a change of language sets its title again and calls redraw; stops when it is closed.
function follow(dlg: ReturnType<typeof dialog>, title: () => string, redraw: () => void) {
  const off = onLang(() => {
    if (!dlg.opened) return;
    const t = dlg.content.querySelector(".ui-dialog-title");
    if (t) t.textContent = title();
    dlg.content.querySelector(".ui-dialog-x")?.setAttribute("aria-label", L("Đóng", "Close"));
    redraw();
  });
  return () => void off();
}

const row = (label: Node | string, control: Node | null, wide = false) =>
  h("div", { class: "st-vrm-krow" + (wide ? " b" : "") }, label instanceof HTMLSpanElement ? label : h("span", null, label), control);

// Choosing Claude with no image mode yet takes Tripo, as the kit does.
const agentPatch = (s: KitSettings, agent: "claude" | "codex"): SettingsPatch => (agent === "claude" && !s.imageMode ? { agent, imageMode: "tripo" } : { agent });

const settingsTitle = () => L("Cài đặt", "Settings");

/** Settings: language, theme, agent, how images are made, the data folder, autosave, kit import. */
export function settingsDialog(o: { get(): KitSettings; set(p: SettingsPatch): Promise<void>; openFolder(): void; importKit(): void }) {
  const body = h("div", { class: "st-vrm-set" });
  const draw = () => keep(body.closest<HTMLElement>("[role=dialog]"), paint);
  const paint = () => {
    const s = o.get();
    const change = (p: SettingsPatch) => void o.set(p).then(draw);
    body.replaceChildren(
      h("h3", null, L("Hiển thị", "Display")),
      row(L("Ngôn ngữ", "Language"), langSelect().root),
      row(L("Giao diện", "Theme"), seg(s.theme, [["light", L("Sáng", "Light")], ["dark", L("Tối", "Dark")]], (v) => change({ theme: v }))),
      h("h3", null, L("Agent và ảnh", "Agent and images")),
      row("Agent", seg(s.agent, [["claude", "Claude"], ["codex", "Codex"]], (v) => change(agentPatch(s, v)))),
      row(
        h("span", null, L("Cách làm ảnh", "How images are made"), s.agent === "codex" ? h("em", null, L("Codex dùng trình tạo ảnh có sẵn của nó", "Codex uses its built-in image generation")) : null),
        s.agent === "codex" ? null : imageOpts(s.imageMode ?? "tripo", (v) => change({ imageMode: v })),
        true,
      ),
      h("h3", null, L("Lưu trữ", "Storage")),
      row(h("span", null, L("Nơi giữ nhân vật", "Where characters are kept"), h("code", null, s.dataDir)), button({ variant: "outline", size: "sm", onClick: o.openFolder }, L("Mở", "Open"))),
      row(h("span", null, L("Tự lưu", "Autosave"), h("em", null, L("Thay đổi được lưu ngay", "Changes are saved right away"))), null),
      row(
        h("span", null, L("Nạp kit", "Import a kit"), h("em", null, L("Đưa một file .charakit vào app. File đã chọn vẫn giữ nguyên", "Brings a .charakit into the app. The chosen file is kept"))),
        button({ variant: "outline", size: "sm", onClick: () => (dlg.close(), o.importKit()) }, ico("upload", 15), L("Nạp kit", "Import a kit")),
      ),
      h("h3", null, L("Dịch vụ", "Services")),
      row(h("span", null, "Tripo", h("em", null, L("Dùng để dựng mô hình 3D", "Used to make the 3D models"))), h("a", { class: "st-vrm-link", href: TRIPO, target: "_blank", rel: "noopener noreferrer sponsored" }, L("Mở Tripo ↗", "Open Tripo ↗"))),
    );
  };
  const dlg = dialog({ title: settingsTitle(), closeLabel: L("Đóng", "Close"), body, className: "st-vrm-setd", onClose: () => stop() });
  const stop = follow(dlg, settingsTitle, draw);
  draw();
  dlg.open();
  return dlg;
}

const onboardTitle = () => L("Bắt đầu", "Getting started");

/** First run: the agent and how images are made; it cannot be closed until an agent is chosen. The header has the
 *  language choice, as the kit's. */
export function onboardDialog(o: { version: string; set(p: SettingsPatch): Promise<void> }) {
  let agent: "claude" | "codex" | null = null;
  let image: "tripo" | "custom" = "tripo";
  let done = false;
  const body = h("div", { class: "st-vrm-set" });
  const startLabel = h("span", null, L("Bắt đầu", "Start"));
  const start = h("button", { type: "button", class: "st-vrm-ask", disabled: true, on: { click: () => go() } }, ico("chev", 18), startLabel);
  const draw = () => keep(body.closest<HTMLElement>("[role=dialog]"), paint);
  const paint = () => {
    body.replaceChildren(
      h("p", null, L("Chọn agent và cách làm ảnh. Đổi lại được trong Cài đặt.", "Choose your agent and how images are made. You can change them later in the settings.")),
      h("h3", null, "Agent"),
      h(
        "div",
        { class: "st-vrm-opts", role: "radiogroup", "aria-label": "Agent" },
        opt(agent === "claude", "Claude", L("Lời nhờ gửi tới Claude Code", "Requests go to Claude Code"), () => ((agent = "claude"), draw())),
        opt(agent === "codex", "Codex", L("Lời nhờ gửi tới Codex; Codex tự làm ảnh bằng trình tạo ảnh có sẵn", "Requests go to Codex; it makes the images with its built-in generation"), () => ((agent = "codex"), draw())),
      ),
      ...(agent === "claude" ? [h("h3", null, L("Cách làm ảnh", "How images are made")), imageOpts(image, (v) => ((image = v), draw()))] : []),
    );
    startLabel.textContent = L("Bắt đầu", "Start");
    start.disabled = !agent;
  };
  const dlg = dialog({
    title: onboardTitle(),
    body,
    footer: start,
    closeButton: false,
    className: "st-vrm-reqd st-vrm-onb",
    // Esc or a press outside never skips it: it opens again until an agent is chosen.
    onClose: () => !done && queueMicrotask(() => dlg.open()),
  });
  // The kit puts the globe and select at the right of the title.
  const pick = langPick();
  const head = dlg.content.querySelector<HTMLElement>(".ui-dialog-header");
  if (head) {
    Object.assign(head.style, { flexDirection: "row", alignItems: "center" });
    head.append(pick.el);
  }
  const stop = follow(dlg, onboardTitle, () => {
    pick.select.value = getLang();
    draw();
  });
  async function go() {
    if (!agent) return;
    done = true;
    stop();
    dlg.close();
    await o.set({ agent, imageMode: agent === "claude" ? image : null, onboardedVersion: o.version });
  }
  draw();
  dlg.open();
  return dlg;
}

// The steps a remake starts from (the kit's REMAKE_STEPS): always all five.
export const REMAKE_STEPS = ["images", "candidates", "proportion", "rig", "expressions"];

const remakeTitle = () => L("Làm lại", "Remake");

/** Remake: from which step, and this character or a copy. */
export function remakeDialog(o: { from: string; copy: boolean; go(from: string, copy: boolean): Promise<boolean> }) {
  let from = REMAKE_STEPS.includes(o.from) ? o.from : "images";
  let copy = o.copy;
  const body = h("div", { class: "st-vrm-set" });
  const draw = () => keep(body.closest<HTMLElement>("[role=dialog]"), paint);
  const cancel = button({ variant: "outline" }, L("Thôi", "Cancel"));
  const okLabel = h("span", null, L("Làm lại", "Remake"));
  const ok = h("button", { type: "button", class: "st-vrm-ask", on: { click: () => void run() } }, ico("refresh", 17), okLabel);
  const paint = () => {
    body.replaceChildren(
      h("p", null, L("Chọn bước bắt đầu lại và điều xảy ra với nhân vật này.", "Choose where to restart and what happens to this character.")),
      h("h3", null, L("Từ bước", "From")),
      h(
        "div",
        { class: "st-vrm-steps2" },
        REMAKE_STEPS.map((id) => h("button", { type: "button", class: from === id ? "on" : "", "aria-pressed": String(from === id), data: { from: id }, on: { click: () => ((from = id), draw()) } }, stepName(id))),
      ),
      h("h3", null, L("Nhân vật này", "This character")),
      h(
        "div",
        { class: "st-vrm-opts", role: "radiogroup", "aria-label": L("Nhân vật này", "This character") },
        opt(copy, L("Làm lại trên bản sao", "Remake a copy"), L("Giữ nguyên nhân vật này, tạo bản sao để làm tiếp", "Keeps this one and makes a copy to work on"), () => ((copy = true), draw())),
        opt(!copy, L("Làm lại chính nhân vật này", "Remake this one"), L("Đưa nhân vật này về lại đang làm, từ bước đã chọn", "Turns this one back into work in progress from the chosen step"), () => ((copy = false), draw())),
      ),
    );
    cancel.textContent = L("Thôi", "Cancel");
    okLabel.textContent = L("Làm lại", "Remake");
  };
  const dlg = dialog({ title: remakeTitle(), closeLabel: L("Đóng", "Close"), body, footer: [cancel, ok], className: "st-vrm-remake", onClose: () => stop() });
  const stop = follow(dlg, remakeTitle, draw);
  cancel.addEventListener("click", () => dlg.close());
  async function run() {
    ok.disabled = true;
    if (await o.go(from, copy)) dlg.close();
    else ok.disabled = false;
  }
  draw();
  dlg.open();
  return dlg;
}
