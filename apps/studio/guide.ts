// The studio's guide card (the ? button, ? or H). Studio v3 F2 (v2 L8): its key sections are made from the command
// table (apps/studio/ui/commands.ts, the keys of apps/studio/ui/keymap.ts) each time it opens, so the card and the keys
// can no longer drift apart; the key table of docs/studio/guide.md is written from this card by
// `node tools/studio/keys-doc.mjs <build> --write` and checked by `node tests/studio-ui.mjs <build> keyboard`.
// Only what is not a command is written here: the mouse, and the keys a component keeps (the tree, the Ctrl+K list).
// The switch on top turns single-character shortcuts off (command keys.single, WCAG 2.1.4).
// UX15: it opens on the keys that do something where the user is; the search box looks through all of them, by key or by
// what it does; key names are this computer's (⌘ on a Mac). Every row stays in the page, hidden or not, with the
// documents' name of its key in data-key.
import { bind, commands, type CommandInfo } from "./ui/commands";
import { isSingle, keyLabel, keyText, scopeLabel, singleKeys } from "./ui/keymap";
import { fold } from "./ui/command";
import { h } from "./ui/dom";
import { emptyState } from "./ui/bits";
import { pressed, searchField } from "./ui/field";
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
type Row = [key: string, what: string, single?: boolean, here?: boolean];
function rowsOf(list: CommandInfo[], fight: boolean): Row[] {
  const rows: Row[] = [];
  // It would do something now; a key of the fight only where the fight is.
  const works = (c: CommandInfo) => c.enabled && (fight || c.scope.some((s) => s !== "captured"));
  const numbered = (c: CommandInfo) => c.keys.length === 1 && /^(Alt\+)?\d$/.test(c.keys[0]);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    let run = [c];
    while (numbered(c) && list[i + 1] && numbered(list[i + 1]) && list[i + 1].id.split(".")[0] === c.id.split(".")[0]) run.push(list[++i]);
    const where = scopeLabel(c.scope);
    const tail = where && where !== "mọi chỗ trừ lúc gõ chữ" ? ` (${where})` : "";
    // A numbered row names what the project has: a workspace it does not offer is left out.
    if (run.some(works)) run = run.filter(works);
    if (run.length > 1) {
      // "Workspace Nhân vật", "Workspace Hoạt ảnh" → "Workspace: Nhân vật, Hoạt ảnh".
      const head = c.title.split(" ")[0];
      const same = run.every((x) => x.title.startsWith(head + " "));
      const names = run.map((x) => (same ? x.title.slice(head.length + 1) : x.title)).join(", ");
      rows.push([`${keyLabel(run[0].keys[0])} … ${keyLabel(run.at(-1)!.keys[0])}`, (same ? `${head}: ${names}` : names) + tail, run.some((x) => isSingle(x.keys[0])), run.some(works)]);
    } else rows.push([run[0].keys.map(keyLabel).join(" hoặc "), run[0].title + tail, run[0].keys.some(isSingle), works(run[0])]);
  }
  return rows;
}

/** `place`: the workspace on screen, and whether it is the fight's. */
export function studioGuide(place: () => { label: string; fight: boolean }) {
  // Studio v2 L3b: a dialog of the kit (apps/studio/ui/dialog.ts): focus kept inside, Esc and a click beside it close
  // it, focus goes back to what had it. The content keeps the class `st-guide`.
  const sw = switchControl({ label: "Tắt phím tắt một ký tự", attrs: { data: { act: "single-keys" } } });
  bind(sw.root, "keys.single");
  let everything = false,
    asked = "";
  const find = searchField({
    label: "Tìm phím",
    placeholder: "Tìm phím hoặc việc cần làm…",
    class: "ui-input min-w-0 flex-1",
    onInput(text) {
      asked = fold(text.trim());
      filter();
    },
  });
  // The guide opens with the focus here, so "?", which opened it, still closes it while nothing is typed.
  find.addEventListener("keydown", (e) => {
    if (e.key !== "?" || find.value || !singleKeys()) return;
    e.preventDefault();
    e.stopPropagation();
    commands.run("guide.close");
  });
  const here = button({ variant: "outline", size: "sm", cmd: "guide.here" }, ""),
    whole = button({ variant: "outline", size: "sm", cmd: "guide.all" }, "Mọi phím");
  const head = h("div", { class: "flex flex-wrap items-center gap-2" }, find, h("div", { class: "flex gap-1", role: "group", "aria-label": "Phím hiện ra" }, here, whole));
  const none = emptyState({ say: "Không có phím nào khớp. Thử tên khác, hoặc tìm lệnh ở ô tìm phía trên khung hình.", compact: true, hidden: true });
  const single = h(
    "label",
    { class: "flex items-center gap-3 rounded-lg bg-inset p-3 text-sm" },
    sw.root,
    h("span", null, "Tắt phím tắt một ký tự", h("small", { class: "block text-xs text-dim" }, keyText("R, N, M, ?, 1 2 3…: khi tắt, chỉ còn phím có Ctrl, Alt, F6, Esc, mũi tên và ô tìm (Ctrl+K)").replace("Ctrl, Alt", keyText("Ctrl+, Alt+").replaceAll("+", "")))),
  );
  const cols = h("div", { class: "grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] items-start gap-x-8 gap-y-5" });
  const section = (name: string, rows: Row[], src: string) =>
    h(
      "section",
      { data: { src } },
      h("h3", { class: "m-0 mb-2 text-sm font-semibold" }, name),
      h(
        "dl",
        { class: "m-0 flex flex-col gap-1" },
        rows.map(([key, what, one, now = true]) =>
          h(
            "div",
            { class: "grid grid-cols-[7rem_1fr] gap-3 text-sm", data: { here: now ? "1" : undefined, find: fold(key + " " + keyText(key) + " " + what) } },
            h("dt", { class: "font-semibold", data: { key, single: one ? "1" : undefined } }, keyText(key)),
            h("dd", { class: "m-0 text-dim" }, what),
          ),
        ),
      ),
    );
  function filter() {
    let shown = 0;
    for (const s of cols.children as HTMLCollectionOf<HTMLElement>) {
      let n = 0;
      for (const row of s.querySelectorAll<HTMLElement>("[data-find]")) {
        const on = asked ? asked.split(/\s+/).every((w) => row.dataset.find!.includes(w)) : everything || row.dataset.here === "1";
        row.hidden = !on;
        row.style.display = on ? "" : "none";
        if (on) n++;
      }
      s.hidden = !n;
      shown += n;
    }
    none.hidden = !!shown;
    pressed(here, !asked && !everything);
    pressed(whole, !asked && everything);
  }
  function draw() {
    sw.set(!singleKeys());
    const at = place();
    here.textContent = "Ở " + at.label;
    const groups = new Map<string, CommandInfo[]>();
    for (const c of commands.list()) if (c.keys.length) groups.set(c.group, [...(groups.get(c.group) ?? []), c]);
    const names = [...groups.keys()].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
    // The fight's own keys only for a project that has one.
    const fight = commands.list().some((c) => c.id === "practice.enter" && c.enabled);
    cols.replaceChildren(...names.map((g) => section(g, rowsOf(groups.get(g)!, at.fight), "keymap")), ...OTHER.map(([g, rows]) => section(g, fight ? rows : rows.filter(([key]) => key !== "Phòng tập"), "other")));
    find.value = asked = "";
    everything = false;
    filter();
  }
  const card = dialog({ title: "Hướng dẫn studio", name: "guide", className: "st-guide w-[min(860px,92vw)] max-w-none max-h-[90vh]", body: [h("div", { class: "flex flex-col gap-4" }, head, single, none, cols)], footer: button({ variant: "secondary", cmd: "guide.close" }, "Đóng") });
  const close = () => card.close();
  const pick = (all: boolean) => {
    everything = all;
    find.value = asked = "";
    filter();
  };
  commands.add(
    { id: "guide.close", title: "Đóng hướng dẫn", group: "Trợ giúp", dialog: true, enabled: () => card.opened, run: close },
    { id: "guide.here", title: "Phím dùng được ở màn đang mở", group: "Trợ giúp", dialog: true, enabled: () => card.opened, run: () => pick(false) },
    { id: "guide.all", title: "Mọi phím của Studio", group: "Trợ giúp", dialog: true, enabled: () => card.opened, run: () => pick(true) },
  );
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
