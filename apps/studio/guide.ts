// The studio's guide card (the ? button, ? or H). Studio v3 F2 (v2 L8): its key sections are made from the command
// table (apps/studio/ui/commands.ts, the keys of apps/studio/ui/keymap.ts) each time it opens, so the card and the keys
// can no longer drift apart; the key table of docs/studio/guide.md is written from this card by
// `node tools/studio/keys-doc.mjs <build> --write` and checked by `node tests/studio-ui.mjs <build> keyboard`.
// Only what is not a command is written here: the mouse, and the keys a component keeps (the tree, the Ctrl+K list).
// The switch on top turns single-character shortcuts off (command keys.single, WCAG 2.1.4).
// UX15: it opens on the keys that do something where the user is; the search box looks through all of them, by key or by
// what it does; key names are this computer's (⌘ on a Mac). Every row stays in the page, hidden or not, with the
// documents' name of its key in data-key.
import type { Hands } from "./arenas/hands";
import { t } from "./lang";
import { bind, commands, type CommandInfo } from "./ui/commands";
import { isSingle, keyLabel, keyText, scopeLabel, singleKeys } from "./ui/keymap";
import { finds, written, type Written } from "./ui/find";
import { h } from "./ui/dom";
import { emptyState } from "./ui/bits";
import { pressed, searchField } from "./ui/field";
import { button } from "./ui/button";
import { dialog } from "./ui/dialog";
import { switchControl } from "./ui/toggle";

/** The sections of the card, in this order; a group not named here comes after them. */
const ORDER = [t("Playback"), t("Timeline"), t("Camera"), t("Notes"), t("Edit"), t("Navigation"), t("Sound"), t("Stage"), t("Testing"), t("Training room"), t("Help")];
/** What is not a command: the mouse and the keys a component keeps for itself; `true`: in the fight too. */
const OTHER: [string, [string, string, boolean?][]][] = [
  [
    t("Mouse"),
    [
      [t("Drag on the picture"), t("Turn the view round"), true],
      [t("Shift and drag on the picture, or drag with the middle button"), t("Move the picture")],
      [t("Scroll"), "Zoom"],
      [t("Drag a panel's edge"), t("Resize the panel; with the edge focused, the arrow keys move it by 8 px (Shift: 32 px)")],
      [t("Press a workspace in the sidebar, in a window under 1280 px"), t("Open its list over the picture, or close it; Esc closes it too")],
      [t("Drag on a note's picture"), t("Circle what needs fixing")],
    ],
  ],
  [
    t("Inside a control"),
    [
      [t("Search box of a list"), t("Enter chooses the first one found, ↓ goes to it, Esc clears the words")],
      [t("Number box"), t("Enter sets the number typed, Esc gives back the one before")],
      [t("Item tree"), t("↑ ↓ change rows, → ← open or close a group, type the first letters to jump, Enter or Space to choose")],
      [t("Row of tabs"), t("The arrows go to the next tab and open it; Home and End go to the first and the last")],
      [t("Search box"), t("Type the name of a move, a clip, a sound, an effect or a command (accents do not matter), ↑ ↓ choose, Enter opens, Esc closes")],
    ],
  ],
];

/** One row per command with keys; the ones a group numbers from 1 (Alt+1 … Alt+8, 1 2 3) in one row. */
type Row = [key: string, what: string, single?: boolean, here?: boolean, where?: string];
function rowsOf(list: CommandInfo[], who: Hands): Row[] {
  const rows: Row[] = [];
  // It would do something now: who has the keys leaves the Studio only a few.
  const works = (c: CommandInfo) => c.enabled && (!who || c.scope.includes("captured") || c.scope.includes(who));
  const numbered = (c: CommandInfo) => c.keys.length === 1 && /^(Alt\+)?\d$/.test(c.keys[0]);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    let run = [c];
    while (numbered(c) && c.keys[0].endsWith("1") && list[i + 1] && numbered(list[i + 1]) && list[i + 1].id.split(".")[0] === c.id.split(".")[0]) run.push(list[++i]);
    const where = scopeLabel(c.scope);
    const tail = where !== t("everywhere except while typing") ? where : "";
    // A numbered row names what the project has: a workspace it does not offer is left out.
    if (run.some(works)) run = run.filter(works);
    if (run.length > 1) {
      // "Workspace Nhân vật", "Workspace Hoạt ảnh" → "Workspace: Nhân vật, Hoạt ảnh".
      const head = c.title.split(" ")[0];
      const same = run.every((x) => x.title.startsWith(head + " "));
      const names = run.map((x) => (same ? x.title.slice(head.length + 1) : x.title)).join(", ");
      rows.push([`${keyLabel(run[0].keys[0])} … ${keyLabel(run.at(-1)!.keys[0])}`, same ? `${head}: ${names}` : names, run.some((x) => isSingle(x.keys[0])), run.some(works), tail]);
    } else rows.push([run[0].keys.map(keyLabel).join(t(" or ")), run[0].title, run[0].keys.some(isSingle), works(run[0]), tail]);
  }
  return rows;
}

/** `place`: the workspace on screen, whether it is the Phòng tập, who has the keys if not the page, the fight's own keys (none
 *  for a project without one), and those of who plays a set of moves. */
export function studioGuide(place: () => { label: string; room: boolean; who: Hands; fight: [key: string, what: string][]; set: readonly (readonly [key: string, what: string])[] }) {
  // Studio v2 L3b: a dialog of the kit (apps/studio/ui/dialog.ts): focus kept inside, Esc and a click beside it close
  // it, focus goes back to what had it. The content keeps the class `st-guide`.
  const sw = switchControl({ label: t("Turn off single-key shortcuts"), attrs: { data: { act: "single-keys" } } });
  bind(sw.root, "keys.single");
  let everything = false,
    asked = "";
  const find = searchField({
    label: t("Find a key"),
    placeholder: t("Find a key or something to do…"),
    class: "ui-input min-w-0 flex-1",
    onInput(text) {
      asked = text.trim();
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
    whole = button({ variant: "outline", size: "sm", cmd: "guide.all" }, t("Every key"));
  const head = h("div", { class: "flex flex-wrap items-center gap-2" }, find, h("div", { class: "flex gap-1", role: "group", "aria-label": t("Keys shown") }, here, whole));
  // What has no key is not here but in Ctrl+K: one press, or Enter in the box, takes the words there.
  const further = () => (close(), void commands.run("palette.open", asked));
  const noKey = document.createTextNode(""),
    none = emptyState({ say: noKey, compact: true, hidden: true, actions: [button({ variant: "outline", size: "sm", onClick: further, attrs: { data: { act: "further" } } }, keyText(t("Look in Ctrl+K")))] });
  none.setAttribute("role", "status");
  find.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || e.isComposing || none.hidden) return;
    e.preventDefault();
    e.stopPropagation();
    further();
  });
  const single = h(
    "label",
    { class: "flex items-center gap-3 rounded-lg bg-inset p-3 text-sm" },
    sw.root,
    h("span", null, t("Turn off single-key shortcuts"), h("small", { class: "block text-xs text-dim" }, keyText(t("R, N, M, ?, 1 2 3…: when off, only keys with Ctrl, Alt, F6, Esc, the arrows and the search box (Ctrl+K) are left")).replace("Ctrl, Alt", keyText("Ctrl+, Alt+").replaceAll("+", "")))),
  );
  // Columns that fill from the top: in rows a group of one key left a hole as high as the group beside it.
  const cols = h("div", { class: "columns-[300px] gap-x-8 [&>*]:mb-5 [&>*]:break-inside-avoid" });
  const section = (name: string, rows: Row[], src: string) => {
    // Where the keys work, once under the name when it is the same for all of them; the rows keep it, unseen, for the
    // search and for the key table of the documents.
    const where = (rows.length > 1 && rows.every((r) => r[4] === rows[0][4]) && rows[0][4]) || "";
    return h(
      "section",
      { data: { src } },
      h("h3", { class: "m-0 text-sm font-semibold" }, name),
      h("p", { class: "m-0 mb-2 text-xs text-dim" }, where.charAt(0).toUpperCase() + where.slice(1)),
      h(
        "dl",
        { class: "m-0 flex flex-col gap-1" },
        rows.map(([key, what, one, now = true, at]) =>
          h(
            "div",
            { class: "grid grid-cols-[7rem_1fr] gap-3 text-sm", data: { here: now ? "1" : undefined, find: written([key, keyText(key), what, at].join(" ")) } },
            h("dt", { class: "font-semibold", data: { key, single: one ? "1" : undefined } }, keyText(key)),
            h("dd", { class: "m-0 text-dim" }, what, !!at && h("span", { hidden: !!where }, ` (${at})`)),
          ),
        ),
      ),
    );
  };
  function filter() {
    let shown = 0;
    const wanted = finds(asked);
    for (const s of cols.children as HTMLCollectionOf<HTMLElement>) {
      let n = 0;
      for (const row of s.querySelectorAll<HTMLElement>("[data-find]")) {
        const on = asked ? wanted(row.dataset.find as Written) : everything || row.dataset.here === "1";
        row.hidden = !on;
        row.style.display = on ? "" : "none";
        if (on) n++;
      }
      s.hidden = !n;
      shown += n;
    }
    if (!shown) noKey.data = t("No key matches “{text}”. What has no key may be a command.", { text: asked });
    none.hidden = !!shown;
    pressed(here, !asked && !everything);
    pressed(whole, !asked && everything);
  }
  function draw() {
    sw.set(!singleKeys());
    const at = place();
    here.textContent = t("In {label}", { label: at.label });
    const groups = new Map<string, CommandInfo[]>();
    for (const c of commands.list()) if (c.keys.length) groups.set(c.group, [...(groups.get(c.group) ?? []), c]);
    const names = [...groups.keys()].sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
    const other = (g: string, rows: Row[]) => section(g, rows, "other");
    cols.replaceChildren(
      ...names.map((g) => section(g, rowsOf(groups.get(g)!, at.who), "keymap")),
      ...(at.fight.length ? [other(t("In the fight"), at.fight.map(([key, what]) => [key, what, false, at.room]))] : []),
      other(t("While you take control of a character"), at.set.map(([key, what]) => [key, what, false, at.who === "set"])),
      ...OTHER.map(([g, rows]) => other(g, rows.map(([key, what, fight]) => [key, what, false, !at.who || (at.who === "room" && !!fight)]))),
    );
    find.value = asked = "";
    everything = false;
    filter();
  }
  const card = dialog({ title: t("Studio guide"), name: "guide", className: "st-guide w-[min(860px,92vw)] max-w-none max-h-[90vh]", body: [h("div", { class: "flex flex-col gap-4" }, head, single, none, cols)], footer: [button({ variant: "outline", cmd: "docs.open" }, t("Open the documentation")), button({ variant: "secondary", cmd: "guide.close" }, t("Close"))] });
  const close = () => card.close();
  const pick = (all: boolean) => {
    everything = all;
    find.value = asked = "";
    filter();
  };
  commands.add(
    { id: "guide.close", title: t("Close the guide"), group: t("Help"), dialog: true, enabled: () => card.opened, run: close },
    { id: "guide.here", title: t("The keys that work on this screen"), group: t("Help"), dialog: true, enabled: () => card.opened, run: () => pick(false) },
    { id: "guide.all", title: t("Every key of the Studio"), group: t("Help"), dialog: true, enabled: () => card.opened, run: () => pick(true) },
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
