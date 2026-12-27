// Studio v2 L3a: the "Bộ thành phần" page: every component of apps/studio/ui/ in every variant, in one dialog.
// Opened by __studio.ui.kit(), loaded on demand (its own chunk, never in the first load). tests/studio-kit.mjs
// drives each demo through its data-kit="…" section and reads the result from output[data-kit-out="…"].
import "./ui.css";
import "./kit.css";
import { h } from "./dom";
import { computed, effect, signal, text } from "./store";
import { badge, card, emptyState, glyph, kbd, progress, scrollArea, separator, skeleton, type BadgeVariant } from "./bits";
import { button, type ButtonSize, type ButtonVariant } from "./button";
import { field, input, label, textarea } from "./field";
import { select } from "./select";
import { slider } from "./slider";
import { checkbox, switchControl, toggle, toggleGroup } from "./toggle";
import { tabs } from "./tabs";
import { tooltip } from "./tooltip";
import { dialog } from "./dialog";
import { t } from "../lang";
import { contextMenu, dropdown } from "./menu";
import { command } from "./command";
import { resizable } from "./resizable";
import { startTask } from "./tasks";
import { lockWhileBusy, taskPanel } from "./progress";

const out = (name: string, first = "—") => h("output", { class: "ui-kit-out", data: { kitOut: name }, "aria-live": "polite" }, first || null);
const row = (...children: (Node | string | null)[]) => h("div", { class: "ui-kit-row" }, children);
const section = (name: string, title: string, description: string, ...content: Node[]) => {
  const c = card({ title, description, content: h("div", { class: "ui-kit-stack" }, content) });
  c.dataset.kit = name;
  return c;
};

function buttons() {
  const n = signal(0);
  const o = out("button", "");
  text(o, () => `Đã bấm ${n()} lần`);
  const variants: Exclude<ButtonVariant, "bare">[] = ["default", "secondary", "outline", "ghost", "destructive", "link"];
  const names = { default: "Mặc định", secondary: "Phụ", outline: "Viền", ghost: "Trong suốt", destructive: "Xóa", link: "Liên kết" };
  const sizes: ButtonSize[] = ["sm", "default", "lg"];
  return section(
    "button",
    "Nút",
    "Sáu kiểu, ba cỡ và nút biểu tượng. Enter và Space đều bấm.",
    row(...variants.map((v) => button({ variant: v, onClick: () => n.update((x) => x + 1), attrs: { data: { kitBtn: v } } }, names[v]))),
    row(...sizes.map((s) => button({ variant: "outline", size: s }, `Cỡ ${s}`)), button({ variant: "outline", size: "icon", label: "Tìm" }, glyph("search")), button({ variant: "secondary" }, glyph("check"), "Có biểu tượng"), button({ disabled: true }, "Bị khóa")),
    o,
  );
}

function fields() {
  const name = field({ label: "Tên chiêu", control: input({ placeholder: "Huyết Nhật" }), hint: "Tên hiện trong danh mục." });
  const frames = field({ label: "Số frame", control: input({ type: "number", value: "0", min: 1, max: 240 }), error: "Phải từ 1 đến 240." });
  frames.control.addEventListener("change", () => {
    const v = +frames.control.value;
    frames.error(v >= 1 && v <= 240 ? null : "Phải từ 1 đến 240.");
  });
  const note = field({ label: "Ghi chú", control: textarea({ placeholder: "Ễ Ộ Ử ặ ằ ỡ: chữ có dấu đủ chỗ" }) });
  const off = field({ label: "Đường dẫn GLB", control: input({ value: "models/avatar.glb", disabled: true }) });
  name.root.dataset.kitField = "name";
  frames.root.dataset.kitField = "frames";
  return section("field", "Ô nhập", "Nhãn gắn for, gợi ý và lỗi đọc qua aria-describedby, lỗi đặt aria-invalid.", name.root, frames.root, note.root, off.root);
}

function selects() {
  const o = out("select", "avatar");
  const s = select({
    value: "avatar",
    options: [
      { group: "Nhân vật", options: [{ value: "avatar", label: "Avatar" }, { value: "rookie", label: "Tân binh" }] },
      { group: "Hình nộm", options: [{ value: "dummy", label: "Bia tập" }, { value: "boss", label: "Boss khác", disabled: true }] },
    ],
    onChange: (v) => (o.textContent = v),
  });
  const small = select({ size: "sm", label: "Sân thử", disabled: true, options: [{ value: "grid", label: "Lưới trung tính" }] });
  return section("select", "Chọn", "Dựa trên select gốc: bàn phím và danh sách bật ra như của trình duyệt.", field({ label: "Nhân vật", control: s.select }).root, row(small.root), o);
}

function sliders() {
  const o = out("slider", "40");
  const s = slider({ label: "Cường độ bloom", value: 40, onInput: (v) => (o.textContent = String(v)) });
  const speed = slider({ label: "Tốc độ phát", min: 0.1, max: 2, step: 0.05, value: 1 });
  const off = slider({ label: "Bị khóa", value: 70, disabled: true });
  return section("slider", "Thanh trượt", "Mũi tên một bước; PageUp, PageDown và Shift+mũi tên mười bước; Home, End về hai đầu.", s.root, speed.root, off.root, o);
}

function toggles() {
  const o = out("toggle");
  const sw = switchControl({ checked: true, onChange: (on) => (o.textContent = `Lặp: ${on ? "bật" : "tắt"}`), attrs: { id: "ui-kit-switch" } });
  const sw2 = switchControl({ label: "Giảm chớp (bị khóa)", disabled: true });
  const boxes = [
    checkbox({ checked: true, attrs: { id: "ui-kit-cb1" }, onChange: (on) => (o.textContent = `Hit-stop: ${on ? "bật" : "tắt"}`) }),
    checkbox({ attrs: { id: "ui-kit-cb2" } }),
    checkbox({ checked: "mixed", attrs: { id: "ui-kit-cb3" } }),
    checkbox({ label: "Bị khóa", disabled: true }),
  ];
  const t1 = toggle({ label: "Hiện xương", onChange: (on) => (o.textContent = `Xương: ${on ? "hiện" : "ẩn"}`) }, glyph("grip"));
  const t2 = toggle({ variant: "outline", pressed: true, size: "sm" }, "Tại chỗ");
  const t3 = toggle({ variant: "outline", size: "lg" }, "Lặp");
  const single = toggleGroup({
    label: "Kiểu chuyển động",
    type: "single",
    variant: "outline",
    value: ["inplace"],
    items: [
      { value: "inplace", label: "Tại chỗ" },
      { value: "root", label: "Theo gốc" },
      { value: "lock", label: "Khóa", disabled: true },
      { value: "path", label: "Theo đường" },
    ],
    onChange: (v) => (o.textContent = `Chuyển động: ${v.join(", ") || "không"}`),
  });
  const multi = toggleGroup({
    label: "Lớp phủ",
    type: "multiple",
    items: [
      { value: "bones", label: "Xương" },
      { value: "sockets", label: "Điểm gắn" },
      { value: "grid", label: "Lưới" },
    ],
    onChange: (v) => (o.textContent = `Lớp phủ: ${v.join(", ") || "không"}`),
  });
  single.root.dataset.kitGroup = "single";
  multi.root.dataset.kitGroup = "multiple";
  return section(
    "toggle",
    "Công tắc và nút bật",
    "Switch, Checkbox (Enter không đổi), Toggle, Toggle Group với một điểm dừng Tab và mũi tên.",
    row(sw.root, label("Lặp clip", "ui-kit-switch"), sw2.root, h("span", { class: "ui-kit-muted" }, "Giảm chớp")),
    row(boxes[0].root, label("Hit-stop", "ui-kit-cb1"), boxes[1].root, label("Rung máy quay", "ui-kit-cb2"), boxes[2].root, label("Mọi lớp", "ui-kit-cb3"), boxes[3].root),
    row(t1.root, t2.root, t3.root),
    single.root,
    multi.root,
    o,
  );
}

function tabsDemo() {
  const o = out("tabs", "animation");
  const panel = (s: string) => h("p", { class: "ui-kit-muted" }, s);
  const t = tabs({
    label: "Không gian làm việc",
    value: "animation",
    items: [
      { id: "character", label: "Nhân vật", panel: panel("Rig, blendshape, vật liệu.") },
      { id: "animation", label: "Hoạt ảnh", panel: panel("Danh sách clip và dòng thời gian.") },
      { id: "vfx", label: "Kỹ năng VFX", panel: panel("Shader, preset và hồ sơ.") },
      { id: "assets", label: "Tài sản", panel: panel("Chưa làm trong v2."), disabled: true },
      { id: "arena", label: "Phòng tập", panel: panel("Điều khiển trực tiếp.") },
    ],
    onChange: (id) => (o.textContent = id),
  });
  return section("tabs", "Thẻ", "Mũi tên trái phải đổi thẻ và quay vòng, Home và End tới đầu cuối, thẻ khóa bị bỏ qua.", t.root, o);
}

function tooltips() {
  const a = button({ variant: "outline", attrs: { data: { kitTip: "a" } } }, "Phát lại");
  tooltip(a, "Phát lại clip đang chọn (R)");
  const b = button({ variant: "ghost", size: "icon", label: "Chụp ảnh" }, glyph("search"));
  tooltip(b, "Chụp ảnh khung nhìn (P)", "bottom");
  return section("tooltip", "Chú thích", "Hiện sau 300 ms khi trỏ chuột hoặc Tab tới, Esc đóng.", row(a, b));
}

function dialogs() {
  const o = out("dialog");
  const nameField = field({ label: "Tên preset", control: input({ value: "Huyết Nhật · đỏ" }) });
  const save = dialog({
    title: "Lưu preset",
    description: "Preset lưu cùng ghi chú của chiêu.",
    body: nameField.root,
    footer: [button({ variant: "outline", onClick: () => save.close(), attrs: { "data-cancel": "" } }, "Hủy"), button({ onClick: () => ((o.textContent = "Đã lưu: " + nameField.control.value), save.close()) }, "Lưu")],
  });
  const alert = dialog({
    kind: "alert",
    title: "Ghi đè mốc?",
    description: "Mốc cũ của chiêu E sẽ mất và không hoàn lại được.",
    footer: [button({ variant: "outline", onClick: () => alert.close(), attrs: { "data-cancel": "" } }, "Hủy"), button({ variant: "destructive", onClick: () => ((o.textContent = "Đã ghi đè"), alert.close()) }, "Ghi đè")],
  });
  const sheet = dialog({
    kind: "sheet",
    title: "Thuộc tính",
    description: "Ngăn bên phải, như inspector.",
    body: [field({ label: "Tốc độ", control: input({ value: "1" }) }).root, field({ label: "Seed", control: input({ value: "42" }) }).root],
    footer: [button({ onClick: () => sheet.close() }, "Xong")],
  });
  const open = (d: { open(): void }, name: string) => button({ variant: "outline", onClick: () => d.open(), attrs: { data: { kitOpen: name } } }, name === "dialog" ? "Mở hộp thoại" : name === "alert" ? "Ghi đè mốc…" : "Mở ngăn bên");
  return section("dialog", "Hộp thoại", "Dialog, Alert Dialog, Sheet: bẫy tiêu điểm, Esc đóng, tiêu điểm về nút đã mở.", row(open(save, "dialog"), open(alert, "alert"), open(sheet, "sheet")), o);
}

function menus() {
  const o = out("menu");
  const trigger = button({ variant: "outline", attrs: { data: { kitMenu: "" } } }, "Tùy chọn clip", glyph("chevron"));
  dropdown(
    trigger,
    [
      { heading: "Clip A1" },
      { label: "Phát lại", shortcut: "R", onSelect: () => (o.textContent = "Phát lại") },
      { label: "Lặp", checked: false, onSelect: () => (o.textContent = "Lặp") },
      { label: "Sao chép tên", onSelect: () => (o.textContent = "Sao chép tên") },
      { label: "Xuất GLB", disabled: true },
      "separator",
      { label: "Thêm ghi chú", shortcut: "N", onSelect: () => (o.textContent = "Thêm ghi chú") },
      { label: "Xóa khỏi danh sách", destructive: true, onSelect: () => (o.textContent = "Xóa khỏi danh sách") },
    ],
    "Tùy chọn clip",
  );
  const area = button({ variant: "outline", attrs: { class: "ui-kit-area", data: { kitContext: "" } } }, "Nhấp chuột phải (hoặc Shift+F10) vào đây");
  contextMenu(
    area,
    [
      { label: "Đặt mốc", onSelect: () => (o.textContent = "Đặt mốc") },
      { label: "Về frame đầu", shortcut: "Home", onSelect: () => (o.textContent = "Về frame đầu") },
      "separator",
      { label: t("Write a note here…"), why: t("This item has no skeleton"), onSelect: () => (o.textContent = "") },
      { label: "Bỏ chọn", onSelect: () => (o.textContent = "Bỏ chọn") },
    ],
    "Thao tác trên dòng thời gian",
  );
  return section("menu", "Menu", "Mũi tên, Home, End, gõ chữ để nhảy, Enter chọn, Esc đóng và trả tiêu điểm.", row(trigger), area, o);
}

function commands() {
  const o = out("command");
  const c = command({
    label: "Tìm lệnh",
    placeholder: "Gõ tên lệnh, nhân vật hay chiêu…",
    groups: [
      { heading: "Nhân vật", items: [{ id: "item.avatar", label: "Avatar" }, { id: "item.rookie", label: "Tân binh" }] },
      {
        heading: "Chiêu",
        items: [
          { id: "fx.E", label: "Huyết Nhật", shortcut: "E" },
          { id: "fx.Q", label: "Thiên Lôi", shortcut: "Q" },
          { id: "fx.R", label: "Nguyệt Môn", shortcut: "R", keywords: ["ultimate", "chiêu cuối"] },
        ],
      },
      {
        heading: "Lệnh",
        items: [
          { id: "shot", label: "Chụp ảnh", shortcut: "P" },
          { id: "palette", label: "Ô tìm", shortcut: "Ctrl K" },
          { id: "audio.mute", label: "Tắt tiếng", shortcut: "M" },
          { id: "export", label: "Xuất video", disabled: true },
        ],
      },
    ],
    onSelect: (id) => (o.textContent = id),
  });
  return section("command", "Danh sách lệnh", "Gõ để lọc (bỏ qua dấu: “huyet” ra “Huyết”), mũi tên chọn, Enter chạy.", c.root, o);
}

function bits() {
  const variants: BadgeVariant[] = ["default", "secondary", "destructive", "outline"];
  const lines = Array.from({ length: 16 }, (_, i) => h("p", { class: "ui-kit-line" }, `Frame ${(i + 1) * 4}: ${i % 3 ? "vung" : "trúng đòn"}`));
  const p = progress("Tải model", 100, 60);
  return section(
    "bits",
    "Mảnh nhỏ",
    "Badge, Card, Separator, Kbd, Skeleton, Scroll Area, Progress.",
    emptyState({ icon: glyph("search"), say: "Chưa có gì ở đây. Ô trống nói việc cần làm và có nút làm việc đó.", actions: [button({ size: "sm", variant: "outline" }, "Việc cần làm")] }),
    row(...variants.map((v) => badge(v === "default" ? "Mới" : v === "secondary" ? "Clip" : v === "destructive" ? "Lỗi" : "Tham khảo", v))),
    card({ title: "Avatar", description: "34 MB, 92 clip", action: badge("Sẵn sàng", "secondary"), content: h("p", { class: "ui-kit-muted" }, "Thẻ lồng trong thẻ."), footer: button({ size: "sm", variant: "outline" }, "Mở") }),
    row(h("span", null, "Hoạt ảnh"), separator("vertical"), h("span", null, "VFX"), separator("vertical", false), h("span", null, "Thư viện")),
    separator(),
    row(kbd("M"), kbd("Ctrl", "K"), kbd("Shift", "F10")),
    row(skeleton("2.5rem", "2.5rem", true), h("div", { class: "ui-kit-stack ui-kit-grow" }, skeleton("100%", "0.75rem"), skeleton("70%", "0.75rem"))),
    scrollArea("Danh sách frame", "7rem", ...lines),
    p.root,
  );
}

function panels() {
  const box = (s: string) => h("div", { class: "ui-kit-pane" }, s);
  const inner = resizable({
    direction: "vertical",
    label: "Khung nhìn và bảng dưới",
    panels: [
      { content: box("Khung nhìn"), size: 65, min: 30, label: "Khung nhìn" },
      { content: box("Bảng dưới"), size: 35, min: 15, label: "Bảng dưới" },
    ],
  });
  const outer = resizable({
    direction: "horizontal",
    label: "Bố cục mẫu",
    withHandle: true,
    panels: [
      { content: box("Danh mục"), size: 25, min: 15, max: 40, label: "Danh mục" },
      { content: inner.root, size: 50, min: 30, label: "Giữa" },
      { content: box("Thuộc tính"), size: 25, min: 15, max: 40, label: "Thuộc tính" },
    ],
  });
  const frame = h("div", { class: "ui-kit-resizable" }, outer.root);
  return section("resizable", "Chia vùng", "Thanh chia role=separator: mũi tên dịch 5%, Shift 20%, Home và End tới giới hạn, kéo bằng chuột.", frame);
}

function work() {
  const o = out("tasks");
  const locked = button({ variant: "secondary", onClick: () => (o.textContent = "Đo tất cả đã chạy"), attrs: { data: { kitLocked: "" } } }, "Đo tất cả");
  const run = button({
    onClick: () => {
      const t = startTask("Quét 12 clip", 12);
      o.textContent = "Đang chạy";
      const tick = () => {
        if (t.signal.aborted || t.done.peek() >= t.total) {
          o.textContent = t.signal.aborted ? `Đã dừng ở ${t.done.peek()} / ${t.total}` : "Xong 12 / 12";
          return t.end();
        }
        t.step();
        setTimeout(tick, 150);
      };
      setTimeout(tick, 150);
    },
    attrs: { data: { kitRun: "" } },
  }, "Chạy việc mẫu");
  // U1.4: a background task (the agent's request) shows its bar and Dừng but locks nothing.
  const bg = button({
    variant: "outline",
    onClick: () => {
      const t = startTask("Việc nền mẫu", 4, "background");
      const tick = () => (t.signal.aborted || t.done.peek() >= t.total ? t.end() : (t.step(), setTimeout(tick, 150)));
      setTimeout(tick, 150);
    },
    attrs: { data: { kitBackground: "" } },
  }, "Chạy việc nền");
  const r = row(run, bg, locked);
  lockWhileBusy(locked, "Đang có việc chạy: chờ xong hoặc bấm Dừng.");
  return section("tasks", "Việc dài", "Thanh tiến độ n / N có nút Dừng; việc độc quyền khóa nút khác kèm lý do, việc nền không khóa.", r, taskPanel(), o);
}

function store() {
  const n = signal(0);
  const twice = computed(() => n() * 2);
  const o = out("store", "");
  text(o, () => `n = ${n()}, gấp đôi = ${twice()}`);
  let runs = 0;
  const runsOut = h("span", { class: "ui-kit-muted", data: { kitRuns: "" } });
  effect(() => {
    twice();
    runsOut.textContent = `effect đã chạy ${++runs} lần`;
  });
  const go = button({ variant: "outline", onClick: () => { for (let i = 0; i < 50; i++) n.set(n.peek() + 1); }, attrs: { data: { kitStore: "" } } }, "Ghi 50 lần");
  return section("store", "Kho tín hiệu", "50 lần ghi trong một lượt chỉ vẽ lại một lần ở khung hình kế (luật R2).", row(go, runsOut), o);
}

let page: ReturnType<typeof dialog> | null = null;
/** Open the kit page (built once; later calls reopen it). */
export function kit() {
  if (!page) {
    page = dialog({
      title: "Bộ thành phần",
      description: "Thành phần giao diện của Studio, dựng bằng DOM thuần và Tailwind CSS. Mỗi biến thể một mẫu.",
      className: "ui-kit-root",
      body: h("div", { class: "ui-kit-grid" }, buttons(), fields(), selects(), sliders(), toggles(), tabsDemo(), tooltips(), dialogs(), menus(), commands(), bits(), panels(), work(), store()),
    });
    page.content.dataset.kitPage = "";
    page.content.setAttribute("lang", "vi");
  }
  page.open();
}
