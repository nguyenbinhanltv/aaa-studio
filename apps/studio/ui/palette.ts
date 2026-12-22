// Studio v2 L7: the command palette (Ctrl+K). Every command of the table (apps/studio/ui/commands.ts) in one list, in a
// dialog of the kit, filtered as you type without regard to Vietnamese marks ("do tat" finds "Đo tất cả", the same
// fold as the item tree's search). The commands used last from it come first; each row shows its key and, when the
// command is off, why. A command that takes an argument lists one row per choice when its owner offers them
// (`offer()`: the shots, the workspaces, the item's moves and clips); one with no choices and no use without its
// argument shows as locked, with where to use it instead.
import { commands, type Command } from "./commands";
import { command } from "./command";
import { dialog } from "./dialog";
import { h } from "./dom";
import { projectKey } from "../project/storage";
import { report } from "./errors";

const RECENT = projectKey("palette"),
  KEEP = 6;
export interface Choice {
  label: string;
  args: unknown;
}
const offers = new Map<string, () => Choice[]>();
/** The choices of a command that takes an argument: the palette lists one row per choice. */
export function offer(id: string, list: () => Choice[]) {
  offers.set(id, list);
}
// Commands that take an argument but do something useful without one (a toggle given no side, a viewer on its list).
const BARE = new Set(["scene.reduceFlash", "arena.ground", "skill.show"]);

const recent = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(RECENT) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
};
/** "Ctrl+Shift+Z" as it is written on the keys. */
const keyText = (k: string) => k.replace("Arrow", "").replace("Left", "←").replace("Right", "→").replace("Up", "↑").replace("Down", "↓").replace("Escape", "Esc");

export function palette() {
  let d: ReturnType<typeof dialog> | null = null;
  let list: ReturnType<typeof command> | null = null;

  /** The name on the Studio's own button for a command (its title is often the longer tooltip). */
  function buttonName(id: string) {
    for (const b of document.querySelectorAll<HTMLElement>(`#studio [data-cmd="${CSS.escape(id)}"]`)) {
      const t = (b.textContent ?? "").replace(/\s+/g, " ").trim();
      if (t && t.length <= 32) return t;
    }
    return "";
  }
  function rows() {
    const all = [...commands.all()],
      used = recent();
    type Row = { id: string; cmd: Command; args?: unknown; label: string; hint?: string; keys: string; disabled: boolean };
    const out: Row[] = [];
    for (const c of all) {
      const on = !c.enabled || c.enabled(),
        why = on ? undefined : (c.why?.() ?? "Không dùng được lúc này"),
        keys = c.keys?.length ? keyText(c.keys[0]) : "",
        // A command with an argument: its buttons name one choice each, not the command.
        named = c.run.length ? "" : buttonName(c.id),
        label = named || c.title,
        about = named && named !== c.title ? c.title : undefined;
      const choices = offers.get(c.id)?.() ?? null;
      if (choices?.length) {
        choices.forEach((ch, i) => out.push({ id: `${c.id}#${i}`, cmd: c, args: ch.args, label: `${c.title}: ${ch.label}`, hint: why && "Khóa: " + why, keys: "", disabled: !on }));
        continue;
      }
      // An argument it cannot do without, and nobody offers its choices: shown, locked, with where it is used.
      const needs = c.run.length > 0 && !BARE.has(c.id) && !choices;
      out.push({
        id: c.id,
        cmd: c,
        label,
        hint: needs ? "Khóa: dùng từ nút của nó trong bảng (cần chọn một mục)" : why ? "Khóa: " + why : about,
        keys,
        disabled: !on || needs,
      });
    }
    const first = used.map((id) => out.find((r) => r.id === id && !r.disabled)).filter((r) => !!r);
    const groups = new Map<string, Row[]>();
    for (const r of out) (groups.get(r.cmd.group) ?? groups.set(r.cmd.group, []).get(r.cmd.group)!).push(r);
    const item = (r: Row, prefix = "") => ({
      id: prefix + r.id,
      label: r.label,
      hint: r.hint,
      shortcut: r.keys || undefined,
      disabled: r.disabled,
      keywords: [r.cmd.id, r.cmd.group, r.cmd.title],
    });
    return {
      out,
      groups: [
        ...(first.length ? [{ heading: "Vừa dùng", items: first.map((r) => item(r, "recent:")) }] : []),
        ...[...groups].map(([heading, rs]) => ({ heading, items: rs.map((r) => item(r)) })),
      ],
    };
  }
  function run(id: string, all: ReturnType<typeof rows>["out"]) {
    const r = all.find((x) => x.id === id.replace(/^recent:/, ""));
    if (!r || r.disabled) return;
    close();
    localStorage.setItem(RECENT, JSON.stringify([r.id, ...recent().filter((x) => x !== r.id)].slice(0, KEEP)));
    Promise.resolve()
      .then(() => commands.run(r.cmd.id, r.args))
      // U1.1: shown like a button's failure, as an error message with "Chép chi tiết" (apps/studio/ui/errors.ts).
      .catch((e: unknown) => report(r.label, e));
  }
  function open() {
    if (d) return;
    const { out, groups } = rows();
    list = command({ label: "Bảng lệnh", placeholder: "Gõ tên lệnh… (không cần dấu)", empty: "Không có lệnh nào khớp. Thử một từ khác, ví dụ \"ghi chu\", \"san\" hoặc \"phat\".", groups, onSelect: (id) => run(id, out) });
    d = dialog({
      title: "Bảng lệnh",
      description: `${commands.list().length} lệnh. ↑ ↓ để chọn, Enter để chạy, Esc để đóng.`,
      className: "ui-palette",
      body: h("div", { data: { ui: "palette" } }, list.root),
      onClose() {
        d = null;
        list = null;
      },
    });
    d.open();
    list.input.focus();
  }
  function close() {
    d?.close();
  }
  commands.add({
    id: "palette.open",
    title: "Bảng lệnh: tìm và chạy mọi lệnh",
    group: "Trợ giúp",
    keys: ["Ctrl+K"],
    scope: ["global", "text"],
    run: () => (d ? close() : open()),
  });
  return {
    open,
    close,
    get shown() {
      return !!d;
    },
    /** Type in the open palette, for tests and scripts: the rows that show, in order. */
    find(text: string) {
      list?.filter(text);
      return [...(d?.content.querySelectorAll<HTMLElement>(".ui-command-item:not([hidden])") ?? [])].map((e) => ({ id: e.dataset.id ?? "", label: e.querySelector("span")?.textContent ?? "", disabled: e.getAttribute("aria-disabled") === "true" }));
    },
    /** Run a row by its id, as Enter on it would, but settle with the command and reject a locked or unknown row:
     *  the sweep (tests/studio-sweep.mjs) runs every choice this way. */
    run(id: string): Promise<unknown> {
      const r = rows().out.find((x) => x.id === id.replace(/^recent:/, ""));
      if (!r) return Promise.reject(new Error("no such row: " + id));
      if (r.disabled) return Promise.reject(new Error("locked: " + id));
      return Promise.resolve().then(() => commands.run(r.cmd.id, r.args));
    },
  };
}
