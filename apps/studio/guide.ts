// The studio's guide card (the ? button, ? or H). Studio v3 F2 (v2 L8): its key sections are made from the command
// table (apps/studio/ui/commands.ts, the keys of apps/studio/ui/keymap.ts) each time it opens, so the card and the keys
// can no longer drift apart; the key table of docs/studio/guide.md is written from this card by
// `node tools/studio/keys-doc.mjs <build> --write` and checked by `node tests/studio-ui.mjs <build> keyboard`.
// Only what is not a command is written here: the mouse, and the keys a component keeps (the tree, the Ctrl+K list).
// The switch on top turns single-character shortcuts off (command keys.single, WCAG 2.1.4).
import { bind, commands, type CommandInfo } from "./ui/commands";
import { isSingle, keyLabel, scopeLabel, singleKeys } from "./ui/keymap";
import { h } from "./ui/dom";
import { button } from "./ui/button";
import { dialog } from "./ui/dialog";
import { switchControl } from "./ui/toggle";

/** The sections of the card, in this order; a group not named here comes after them. */
const ORDER = ["Phát", "Dòng thời gian", "Ghi chú", "Sửa", "Điều hướng", "Âm thanh", "Sân", "Kiểm thử", "Phòng tập", "Trợ giúp"];
/** What is not a command: the mouse and the keys a component keeps for itself. */
const OTHER: [string, [string, string][]][] = [
  [
    "Chuột",
    [
      ["Kéo trên khung hình", "Xoay quanh"],
      ["Cuộn", "Zoom"],
      ["Kéo mép bảng", "Đổi cỡ bảng; khi mép đang được chọn, phím mũi tên dịch 8 px (Shift: 32 px)"],
      ["Kéo trên ảnh ghi chú", "Khoanh chỗ cần sửa"],
    ],
  ],
  [
    "Trong thành phần",
    [
      ["Cây mục", "↑ ↓ sang dòng, → ← mở hoặc gập nhóm, gõ vài chữ đầu để nhảy tới, Enter hoặc Space để chọn"],
      ["Hàng tab", "Mũi tên sang tab kế và mở luôn; Home, End về đầu, cuối"],
      ["Ô tìm", "Gõ tên chiêu, clip, âm, hiệu ứng hoặc lệnh (không cần dấu), ↑ ↓ chọn, Enter mở, Esc đóng"],
      ["Phòng tập", "Phím đánh E Q F Shift, R là chiêu cuối, WASD: chỉ khi Phòng tập giữ điều khiển"],
    ],
  ],
];

/** One row per command with keys; the numbered ones of a group (Alt+1 … Alt+7, 1 2 3) in one row. */
function rowsOf(list: CommandInfo[]): [key: string, what: string, single: boolean][] {
  const rows: [string, string, boolean][] = [];
  const numbered = (c: CommandInfo) => c.keys.length === 1 && /^(Alt\+)?\d$/.test(c.keys[0]);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    const run = [c];
    while (numbered(c) && list[i + 1] && numbered(list[i + 1]) && list[i + 1].id.split(".")[0] === c.id.split(".")[0]) run.push(list[++i]);
    const where = scopeLabel(c.scope);
    const tail = where && where !== "mọi chỗ trừ lúc gõ chữ" ? ` (${where})` : "";
    if (run.length > 1) {
      // "Workspace Nhân vật", "Workspace Hoạt ảnh" → "Workspace: Nhân vật, Hoạt ảnh".
      const head = c.title.split(" ")[0];
      const same = run.every((x) => x.title.startsWith(head + " "));
      const names = run.map((x) => (same ? x.title.slice(head.length + 1) : x.title)).join(", ");
      rows.push([`${keyLabel(run[0].keys[0])} … ${keyLabel(run.at(-1)!.keys[0])}`, (same ? `${head}: ${names}` : names) + tail, run.some((x) => isSingle(x.keys[0]))]);
    } else rows.push([c.keys.map(keyLabel).join(" hoặc "), c.title + tail, c.keys.some(isSingle)]);
  }
  return rows;
}

export function studioGuide() {
  // Studio v2 L3b: a dialog of the kit (apps/studio/ui/dialog.ts): focus kept inside, Esc and a click beside it close
  // it, focus goes back to what had it. The content keeps the class `st-guide`.
  const sw = switchControl({ label: "Tắt phím tắt một ký tự", attrs: { data: { act: "single-keys" } } });
  bind(sw.root, "keys.single");
  const top = h(
    "label",
    { class: "st-guide-switch" },
    sw.root,
    h("span", null, "Tắt phím tắt một ký tự", h("small", null, "R, N, M, ?, 1 2 3…: khi tắt, chỉ còn phím có Ctrl, Alt, F6, Esc, mũi tên và bảng lệnh (Ctrl+K)")),
  );
  const cols = h("div", { class: "st-guide-cols" });
  const section = (name: string, rows: [string, string, boolean?][], src: string) =>
    h(
      "section",
      { data: { src } },
      h("h3", null, name),
      h("dl", null, rows.map(([key, what, single]) => [h("dt", { data: { single: single ? "1" : undefined } }, key), h("dd", null, what)])),
    );
  function draw() {
    sw.set(!singleKeys());
    const groups = new Map<string, CommandInfo[]>();
    for (const c of commands.list()) if (c.keys.length) groups.set(c.group, [...(groups.get(c.group) ?? []), c]);
    const names = [...groups.keys()].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
    cols.replaceChildren(...names.map((g) => section(g, rowsOf(groups.get(g)!), "keymap")), ...OTHER.map(([g, rows]) => section(g, rows, "other")));
  }
  const card = dialog({ title: "Hướng dẫn studio", name: "guide", className: "st-guide", body: [top, cols], footer: button({ variant: "secondary", cmd: "guide.close" }, "Đóng") });
  const close = () => card.close();
  commands.add({ id: "guide.close", title: "Đóng hướng dẫn", group: "Trợ giúp", dialog: true, enabled: () => card.opened, run: close });
  return {
    close,
    toggle: () => {
      if (card.opened) close();
      else {
        draw();
        card.open();
      }
    },
    get shown() {
      return card.opened;
    },
  };
}
