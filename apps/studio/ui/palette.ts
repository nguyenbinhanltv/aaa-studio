// Studio v2 L7: the command palette (Ctrl+K). Every command of the table (apps/studio/ui/commands.ts) in one list, in a
// dialog of the kit, filtered as you type without regard to Vietnamese marks ("do tat" finds "Đo tất cả", the same
// fold as the item tree's search). The commands used last from it come first; each row shows its key and, when the
// command is off, why. A command that takes an argument lists one row per choice when its owner offers them
// (`offer()`: the shots, the workspaces, the item's moves and clips); one with no choices and no use without its
// argument shows as locked, with where to use it instead.
// U3.12 (A Palette L1, L4, UI 1): a choice's row is keyed by its argument ("item.choose#tacet", not its place in the
// list), so Vừa dùng runs the item, move or clip it showed even after the list changed, and drops one that went. Typing
// ranks the rows (the kit's `ranked` list, apps/studio/ui/command.ts), the commands used last a little higher, and
// marks the matched letters. UX4: it is the search of the top bar; with something typed it also finds things by name
// (`find()`: moves, clips, rooms, sounds, effects; apps/studio/finder.ts), each row saying its kind. Saving Vừa dùng never stops the command: a full or closed storage is skipped.
import { loadOther, otherWords, t } from "../lang";
import { commands, type Command } from "./commands";
import { command } from "./command";
import { dialog } from "./dialog";
import { h } from "./dom";
import { keyLabel, keyText } from "./keymap";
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
/** Those choices as they are now; undefined for a command that offers none. */
export const choicesOf = (id: string) => offers.get(id)?.();
/** Something found by its name: what it is called, what it is, and the argument that opens it. */
export interface Found {
  label: string;
  hint: string;
  args: unknown;
  /** Other words it is found by, besides its hint. */
  words?: string[];
}
interface Names {
  /** Names at hand. */
  now?: () => Found[];
  /** Names that have to load: asked for with the first letter, once. If they do not come the search goes on without
   *  them and asks again the next time. With `now` beside it, `now` has them from then on. */
  later?: () => Promise<Found[]>;
  /** Too many for a row each: read with the first letter of each search, and of them only the best few show, in a group of
   *  their own under the rest (HU21). */
  many?: () => Found[];
}
const finds: (Names & { cmd: string; got?: Found[] })[] = [];
/** Names that `cmd` opens, listed only while something is typed. */
export function find(cmd: string, names: Names) {
  finds.push({ cmd, ...names });
}
// Commands that take an argument but do something useful without one (a toggle given no side, a viewer on its list).
const BARE = new Set(["scene.reduceFlash", "arena.ground", "skill.show", "perf.hud"]);
// What these do has a row of its own: ui.show opens the same places, and each workspace is a command with its key.
const TWICE = new Set(["ui.toggle", "ws.show"]);

// Vừa dùng: { v: 2, rows: row ids, last first }. The plain array of before U3.12 held choices by their place in the
// list, which may name another choice now, so it is not read.
const recent = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(RECENT) ?? "null");
    const rows = v && typeof v === "object" && "v" in v && v.v === 2 && "rows" in v ? v.rows : null;
    return Array.isArray(rows) ? rows.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
function remember(id: string) {
  try {
    localStorage.setItem(RECENT, JSON.stringify({ v: 2, rows: [id, ...recent().filter((x) => x !== id)].slice(0, KEEP) }));
  } catch {
    // Storage full or off: the command runs all the same, without a place in Vừa dùng.
  }
}
/** A choice's argument as a row id's tail: a string as it is, anything else as JSON ("true", "0.5", '{"id":"x","rate":0.5}'). */
const argKey = (a: unknown) => (typeof a === "string" ? a : (JSON.stringify(a) ?? String(a)));
export function palette() {
  let d: ReturnType<typeof dialog> | null = null;
  let list: ReturnType<typeof command> | null = null;

  /** The name on the Studio's own button for a command (its title is often the longer tooltip), without the key and the
   *  second line on it. */
  function buttonName(id: string) {
    for (const b of document.querySelectorAll<HTMLElement>(`#studio [data-cmd="${CSS.escape(id)}"]`)) {
      const name = b.cloneNode(true) as HTMLElement;
      for (const e of name.querySelectorAll("kbd, small")) e.remove();
      const t = (name.textContent ?? "").replace(/\s+/g, " ").trim();
      if (t && t.length <= 32) return t;
    }
    return "";
  }
  type Row = { id: string; cmd: Command; args?: unknown; label: string; hint?: string; words?: string[]; keys: string; disabled: boolean };
  const foundRows = (cmdId: string, list: Found[]): Row[] => {
    const cmd = [...commands.all()].find((c) => c.id === cmdId);
    return cmd ? list.map((f) => ({ id: `${cmdId}#${argKey(f.args)}`, cmd, args: f.args, label: f.label, hint: f.hint, words: f.words, keys: "", disabled: false })) : [];
  };
  /** What a command is found by besides its label: its id, group and title, and all of them in the other language. */
  const words = (r: Row) => {
    const here = [r.cmd.group, r.cmd.title, r.cmd.also ?? ""];
    return [r.cmd.id, ...here, ...[...here, ...r.label.split(": ")].map(otherWords)].filter(Boolean);
  };
  /** The names of `many`, as they are now, and each as an item of the list. */
  const manyRows = () => {
    const found = finds.flatMap((f) => (f.many ? f.many().map((x) => ({ cmd: f.cmd, x })) : []));
    return found.flatMap(({ cmd, x }) => {
      const [r] = foundRows(cmd, [x]),
        keys = [x.hint, ...(x.words ?? [])];
      return r ? [{ r, item: { id: r.id, label: r.label, hint: r.hint, keywords: [...keys, ...[r.label, ...(x.words ?? [])].map(otherWords)].filter(Boolean) } }] : [];
    });
  };
  const foundGroup = (rs: Row[]) => ({ heading: t("By name"), typed: true, items: rs.map((r) => ({ id: r.id, label: r.label, hint: r.hint, keywords: [r.hint ?? "", ...(r.words ?? [])] })) });
  function rows() {
    const all = [...commands.all()],
      used = recent();
    const out: Row[] = [];
    for (const c of all) {
      if (TWICE.has(c.id)) continue;
      const on = !c.enabled || c.enabled(),
        why = on ? undefined : (c.why?.() ?? t("Not available right now")),
        keys = c.keys?.length ? keyText(keyLabel(c.keys[0])) : "",
        // A command with an argument: its buttons name one choice each, not the command.
        named = c.run.length ? "" : buttonName(c.id),
        label = named || c.title,
        about = named && named !== c.title ? c.title : undefined;
      const choices = offers.get(c.id)?.() ?? null;
      if (choices?.length) {
        const taken = new Set<string>();
        for (const ch of choices) {
          // Two choices with the same argument (a list that names one twice): the second gets "~2".
          let id = `${c.id}#${argKey(ch.args)}`;
          for (let n = 2; taken.has(id); n++) id = `${c.id}#${argKey(ch.args)}~${n}`;
          taken.add(id);
          out.push({ id, cmd: c, args: ch.args, label: `${c.title}: ${ch.label}`, hint: why && t("Locked: {why}", { why }), keys: "", disabled: !on });
        }
        continue;
      }
      // An argument it cannot do without, and nobody offers its choices: shown, locked, with where it is used. Offered, but
      // with nothing to choose now (no long task to stop): locked too.
      const needs = c.run.length > 0 && !BARE.has(c.id) && !choices,
        none = c.run.length > 0 && !BARE.has(c.id) && !!choices;
      out.push({
        id: c.id,
        cmd: c,
        label,
        hint: needs ? t("Locked: use it from its button in the panel (it needs a chosen item)") : why || none ? t("Locked: {why}", { why: why ?? t("nothing to choose from right now") }) : about,
        keys,
        disabled: !on || needs || none,
      });
    }
    // Found by name: the lists at hand now, and those a search loaded before.
    const named = finds.flatMap((f) => foundRows(f.cmd, f.now?.() ?? f.got ?? []));
    const commandRows = out.slice();
    out.push(...named);
    const byId = new Map(out.map((r) => [r.id, r]));
    const byName = new Map(commandRows.map((r) => [r.id, r]));
    const first = used.map((id) => byId.get(id)).filter((r): r is Row => !!r && !r.disabled);
    const groups = new Map<string, Row[]>();
    for (const r of commandRows) (groups.get(r.cmd.group) ?? groups.set(r.cmd.group, []).get(r.cmd.group)!).push(r);
    // What cannot run now comes last, as it does while typing: in its group, and a group of nothing else after the others.
    const off = (rs: Row[]) => +rs.every((r) => r.disabled),
      ordered = [...groups].sort(([, a], [, b]) => off(a) - off(b)).map(([heading, rs]) => ({ heading, rs: rs.sort((a, b) => +a.disabled - +b.disabled) }));
    // While typing, the last used comes a little higher: 24 for the last, 4 less for each before it.
    const boost = new Map(first.map((r, i) => [r.id, 24 - 4 * i]));
    const item = (r: Row, prefix = "") => ({
      id: prefix + r.id,
      label: r.label,
      hint: r.hint,
      shortcut: r.keys || undefined,
      disabled: r.disabled,
      boost: boost.get(r.id),
      keywords: words(r),
    });
    return {
      out,
      named: byName,
      groups: [
        ...(first.length ? [{ heading: t("Recently used"), idle: true, items: first.map((r) => item(r, "recent:")) }] : []),
        ...(named.length ? [foundGroup(named)] : []),
        ...ordered.map(({ heading, rs }) => ({ heading, items: rs.map((r) => item(r)) })),
      ],
    };
  }
  function run(id: string, all: ReturnType<typeof rows>["out"], many: Row[]) {
    const known = all.find((x) => x.id === id.replace(/^recent:/, "")),
      r = known ?? many.find((x) => x.id === id);
    if (!r || r.disabled) return;
    close();
    // With nothing typed no setting is listed, so none takes a place in Vừa dùng.
    if (known) remember(r.id);
    Promise.resolve()
      .then(() => commands.run(r.cmd.id, r.args))
      // U1.1: shown like a button's failure, as an error message with "Chép chi tiết" (apps/studio/ui/errors.ts).
      .catch((e: unknown) => report(r.label, e));
  }
  function open() {
    if (d) return;
    const { out, named, groups } = rows();
    let many: Row[] = [];
    const seek = {
      heading: t("Settings"),
      most: 8,
      list() {
        const found = manyRows();
        many = found.map(({ r }) => r);
        return found.map(({ item }) => item);
      },
    };
    const l = (list = command({ label: t("Search"), placeholder: t("Find a clip, a move, a sound, an effect, a setting or a command… (accents do not matter)"), empty: t("Nothing matches. Try another word, for example \"hong nguyet\", \"notes\" or \"stage\"."), groups, ranked: true, seek, onSelect: (id) => run(id, out, many) }));
    l.input.addEventListener(
      "input",
      () => {
        for (const f of finds)
          if (f.later && !f.got)
            f.later().then(
              (got) => {
                f.got = got;
                const more = foundRows(f.cmd, got).filter((r) => !out.some((x) => x.id === r.id));
                out.push(...more);
                if (list === l) l.add(foundGroup(more));
              },
              (e: unknown) => console.warn(t("Search: a list of names did not load"), e),
            );
      },
      { once: true },
    );
    d = dialog({
      title: t("Search"),
      description: t("Clips, moves, sounds, effects, settings and every command. ↑ ↓ to choose, Enter to open, Esc to close."),
      name: "palette",
      className: "ui-palette",
      body: h("div", { data: { ui: "palette" } }, list.root),
      onClose() {
        d = null;
        list = null;
      },
    });
    d.open();
    list.input.focus();
    void loadOther().then((came) => {
      if (!came || list !== l) return;
      l.rekey((id) => {
        const r = named.get(id.replace(/^recent:/, ""));
        return r && words(r);
      });
    });
  }
  function close() {
    d?.close();
  }
  commands.add({
    id: "palette.open",
    title: t("Find anything and run commands"),
    group: t("Help"),
    keys: ["Ctrl+K"],
    scope: ["global", "text"],
    // With words, from a search that did not have them: they are typed already.
    run(...[words]: unknown[]) {
      if (typeof words !== "string") return d ? close() : open();
      open();
      if (!list) return;
      list.input.value = words;
      list.input.dispatchEvent(new Event("input"));
    },
  });
  return {
    open,
    close,
    get shown() {
      return !!d;
    },
    /** Type in the open palette, for tests and scripts: the rows that show, in order (best match first while typing).
     *  `label` is the row's name, without its second line (U3.12; before, the hint was run on after it). */
    find(text: string) {
      list?.filter(text);
      return [...(d?.content.querySelectorAll<HTMLElement>(".ui-command-item:not([hidden])") ?? [])].map((e) => ({ id: e.dataset.id ?? "", label: e.querySelector(".ui-command-label")?.textContent ?? "", disabled: e.getAttribute("aria-disabled") === "true" }));
    },
    /** Run a row by its id, as Enter on it would, but settle with the command and reject a locked or unknown row:
     *  the sweep (tests/studio-sweep.mjs) runs every choice this way. */
    run(id: string): Promise<unknown> {
      const r = rows().out.find((x) => x.id === id.replace(/^recent:/, "")) ?? manyRows().find((x) => x.r.id === id)?.r;
      if (!r) return Promise.reject(new Error("no such row: " + id));
      if (r.disabled) return Promise.reject(new Error("locked: " + id));
      return Promise.resolve().then(() => commands.run(r.cmd.id, r.args));
    },
  };
}
