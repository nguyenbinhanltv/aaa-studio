// The kit's settings, first-run and remake dialogs (public/app/screens.mjs settingsDialog(), onboardDialog(),
// remakeDialog(); main.mjs ACT.themeSet/agentSet/imageSet/onbGo, remake()). The settings are the kit's own
// settings.json in the data folder (GET/PATCH /api/settings), shared with the kit's app. The UI stays Vietnamese, so
// the kit's language row is left out.
import { h } from "../ui/dom";
import { button } from "../ui/button";
import { dialog } from "../ui/dialog";
import { ico, stepName } from "./home";

// The kit's Tripo link (screens.mjs TRIPO, a sponsored invite link), shown in the settings as in the kit.
const TRIPO = "https://tripo.pxf.io/ZVeGLR?p.invite_code=IVLLEH";

export interface KitSettings {
  language?: string;
  theme: "light" | "dark";
  agent: "claude" | "codex" | null;
  imageMode: "tripo" | "custom" | null;
  onboardedVersion: string | null;
  dataDir: string;
}
export type SettingsPatch = Partial<Pick<KitSettings, "theme" | "agent" | "imageMode" | "onboardedVersion">>;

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
    { class: "st-vrm-opts", role: "radiogroup", "aria-label": "Cách làm ảnh" },
    opt(cur === "tripo", "Dùng tạo ảnh của Tripo (tốn credit Tripo)", null, () => pick("tripo")),
    opt(cur === "custom", "Dùng cách tạo ảnh của riêng tôi (tùy chỉnh)", null, () => pick("custom")),
  );

// Redraw a dialog's body and keep the focus where it was (the same button), so Tab and Esc stay in the dialog.
function keep(content: HTMLElement | null, fn: () => void) {
  const a = document.activeElement;
  const was = a instanceof HTMLElement && content?.contains(a) ? a.textContent : null;
  fn();
  if (!content || content.contains(document.activeElement)) return;
  const same = was ? [...content.querySelectorAll<HTMLElement>("button")].find((b) => b.textContent === was) : null;
  (same ?? content).focus();
}

const row = (label: Node | string, control: Node | null, wide = false) =>
  h("div", { class: "st-vrm-krow" + (wide ? " b" : "") }, label instanceof HTMLSpanElement ? label : h("span", null, label), control);

// Choosing Claude with no image mode yet takes Tripo, as the kit does.
const agentPatch = (s: KitSettings, agent: "claude" | "codex"): SettingsPatch => (agent === "claude" && !s.imageMode ? { agent, imageMode: "tripo" } : { agent });

/** Settings: theme, agent, how images are made, the data folder, autosave, kit import. */
export function settingsDialog(o: { get(): KitSettings; set(p: SettingsPatch): Promise<void>; openFolder(): void; importKit(): void }) {
  const body = h("div", { class: "st-vrm-set" });
  const draw = () => keep(body.closest<HTMLElement>("[role=dialog]"), paint);
  const paint = () => {
    const s = o.get();
    const change = (p: SettingsPatch) => void o.set(p).then(draw);
    body.replaceChildren(
      h("h3", null, "Hiển thị"),
      row("Giao diện", seg(s.theme, [["light", "Sáng"], ["dark", "Tối"]], (v) => change({ theme: v }))),
      h("h3", null, "Agent và ảnh"),
      row("Agent", seg(s.agent, [["claude", "Claude"], ["codex", "Codex"]], (v) => change(agentPatch(s, v)))),
      row(
        h("span", null, "Cách làm ảnh", s.agent === "codex" ? h("em", null, "Codex dùng trình tạo ảnh có sẵn của nó") : null),
        s.agent === "codex" ? null : imageOpts(s.imageMode ?? "tripo", (v) => change({ imageMode: v })),
        true,
      ),
      h("h3", null, "Lưu trữ"),
      row(h("span", null, "Nơi giữ nhân vật", h("code", null, s.dataDir)), button({ variant: "outline", size: "sm", onClick: o.openFolder }, "Mở")),
      row(h("span", null, "Tự lưu", h("em", null, "Thay đổi được lưu ngay")), null),
      row(h("span", null, "Nạp kit", h("em", null, "Đưa một file .charakit vào app. File đã chọn vẫn giữ nguyên")), button({ variant: "outline", size: "sm", onClick: () => (dlg.close(), o.importKit()) }, ico("upload", 15), "Nạp kit")),
      h("h3", null, "Dịch vụ"),
      row(h("span", null, "Tripo", h("em", null, "Dùng để dựng mô hình 3D")), h("a", { class: "st-vrm-link", href: TRIPO, target: "_blank", rel: "noopener noreferrer sponsored" }, "Mở Tripo ↗")),
    );
  };
  const dlg = dialog({ title: "Cài đặt", body, className: "st-vrm-setd" });
  draw();
  dlg.open();
  return dlg;
}

/** First run: the agent and how images are made; it cannot be closed until an agent is chosen. */
export function onboardDialog(o: { version: string; set(p: SettingsPatch): Promise<void> }) {
  let agent: "claude" | "codex" | null = null;
  let image: "tripo" | "custom" = "tripo";
  let done = false;
  const body = h("div", { class: "st-vrm-set" });
  const start = h("button", { type: "button", class: "st-vrm-ask", disabled: true, on: { click: () => go() } }, ico("chev", 18), h("span", null, "Bắt đầu"));
  const draw = () => keep(body.closest<HTMLElement>("[role=dialog]"), paint);
  const paint = () => {
    body.replaceChildren(
      h("p", null, "Chọn agent và cách làm ảnh. Đổi lại được trong Cài đặt."),
      h("h3", null, "Agent"),
      h(
        "div",
        { class: "st-vrm-opts", role: "radiogroup", "aria-label": "Agent" },
        opt(agent === "claude", "Claude", "Lời nhờ gửi tới Claude Code", () => ((agent = "claude"), draw())),
        opt(agent === "codex", "Codex", "Lời nhờ gửi tới Codex; Codex tự làm ảnh bằng trình tạo ảnh có sẵn", () => ((agent = "codex"), draw())),
      ),
      ...(agent === "claude" ? [h("h3", null, "Cách làm ảnh"), imageOpts(image, (v) => ((image = v), draw()))] : []),
    );
    start.disabled = !agent;
  };
  const dlg = dialog({
    title: "Bắt đầu",
    body,
    footer: start,
    closeButton: false,
    className: "st-vrm-reqd st-vrm-onb",
    // Esc or a press outside never skips it: it opens again until an agent is chosen.
    onClose: () => !done && queueMicrotask(() => dlg.open()),
  });
  async function go() {
    if (!agent) return;
    done = true;
    dlg.close();
    await o.set({ agent, imageMode: agent === "claude" ? image : null, onboardedVersion: o.version });
  }
  draw();
  dlg.open();
  return dlg;
}

// The steps a remake starts from (the kit's REMAKE_STEPS): always all five.
export const REMAKE_STEPS = ["images", "candidates", "proportion", "rig", "expressions"];

/** Remake: from which step, and this character or a copy. */
export function remakeDialog(o: { from: string; copy: boolean; go(from: string, copy: boolean): Promise<boolean> }) {
  let from = REMAKE_STEPS.includes(o.from) ? o.from : "images";
  let copy = o.copy;
  const body = h("div", { class: "st-vrm-set" });
  const draw = () => keep(body.closest<HTMLElement>("[role=dialog]"), paint);
  const paint = () =>
    body.replaceChildren(
      h("p", null, "Chọn bước bắt đầu lại và điều xảy ra với nhân vật này."),
      h("h3", null, "Từ bước"),
      h(
        "div",
        { class: "st-vrm-steps2" },
        REMAKE_STEPS.map((id) => h("button", { type: "button", class: from === id ? "on" : "", "aria-pressed": String(from === id), data: { from: id }, on: { click: () => ((from = id), draw()) } }, stepName(id))),
      ),
      h("h3", null, "Nhân vật này"),
      h(
        "div",
        { class: "st-vrm-opts", role: "radiogroup", "aria-label": "Nhân vật này" },
        opt(copy, "Làm lại trên bản sao", "Giữ nguyên nhân vật này, tạo bản sao để làm tiếp", () => ((copy = true), draw())),
        opt(!copy, "Làm lại chính nhân vật này", "Đưa nhân vật này về lại đang làm, từ bước đã chọn", () => ((copy = false), draw())),
      ),
    );
  const cancel = button({ variant: "outline" }, "Thôi");
  const ok = h("button", { type: "button", class: "st-vrm-ask", on: { click: () => void run() } }, ico("refresh", 17), h("span", null, "Làm lại"));
  const dlg = dialog({ title: "Làm lại", body, footer: [cancel, ok], className: "st-vrm-remake" });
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
