// The page of Thư viện động tác (docs/planning/motion-library.md, "The page"), a chunk of its own: the groups in the browser, the cards with
// their pictures (./cards, drawn by tools/motion/sheet.mjs), the search, and in the inspector the motion chosen last and what the
// project gave the character. A press on a card plays it on who stands on the stage (../mount/motions.ts), and nothing is kept before Keep.
import { GROUPS } from "../../../packages/animation/shelf/groups";
import tags from "../../../packages/animation/shelf/tags.json";
import { TAGS, type Tag } from "../../../packages/animation/tags";
import { FPS } from "../../../packages/animation/text";
import { named } from "../../../packages/project-api/words";
import { t } from "../lang";
import type { MotionBench } from "../mount/motions";
import { shared } from "../project/shared";
import { projectKey } from "../project/storage";
import { emptyState } from "../ui/bits";
import { button, offWhy } from "../ui/button";
import { bind, commands, fire } from "../ui/commands";
import { h } from "../ui/dom";
import { pressed, searchField } from "../ui/field";
import { finds, written } from "../ui/find";
import { icon } from "../ui/icons";
import { effect, type Read } from "../ui/store";
import { measure } from "../ui/table";
import { thumbGrid } from "../ui/thumbgrid";
import baseSheet from "./cards/base.webp";
import cards from "./cards/cards.json";
import posesSheet from "./cards/poses.webp";
import swordSheet from "./cards/sword.webp";
import { canMove, countOf, entryOf, foundBy, isOwn, motionsOf, movesOf, SHELVES, standsIn, type Row } from "./given";
import "./poses";
import { files, readShelf } from "./shelf";
import { chosenCard, trial } from "./trying";

/** What is said of the picture of one entry: where it lies on its sheet, how many cells it is wide, and how the grey figure goes. `aside`:
 *  metres a second to its left. `way`: how far to its left and ahead it ends, and `turns`: turned by so many degrees to its left. */
interface Cell {
  at: number[];
  wide: number;
  frames: number;
  speed?: number;
  aside?: number;
  way?: number[];
  turns?: number;
}
type Shelf = keyof typeof GROUPS;
const SHEETS: Record<Shelf, string> = { poses: posesSheet, sword: swordSheet, base: baseSheet },
  LIBRARY = Object.keys(SHEETS) as Shelf[],
  CELL = { width: 108, height: 162 },
  CAPTION = 44;
const HEAD = "m-0 text-xs font-semibold text-dim",
  NOTE = "m-0 text-xs text-dim",
  GROUP =
    "flex min-h-9 w-full flex-none cursor-pointer items-center justify-between gap-2 rounded-lg border-0 bg-transparent px-3 py-1 text-left font-sans text-sm text-dim hover:bg-hover hover:text-fg data-[within]:pl-6 aria-pressed:bg-tint aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-focus",
  /** The moves of a set stand under it, and go up, down and out with it. */
  OF_SET = "pl-4",
  OWN = "min-w-0 flex-1 cursor-pointer rounded-md border-0 bg-transparent px-1.5 py-1.5 text-left font-sans text-sm text-fg [overflow-wrap:anywhere] hover:bg-hover aria-[current=true]:text-accent focus-visible:outline-2 focus-visible:outline-focus";
/** Where the page was left in this project, in this browser. */
const LEFT = projectKey("motions");

const isLibrary = (shelf: Row["shelf"]): shelf is Shelf => shelf in SHEETS;
/** A set has the picture of its first attack. */
const cellOf = ({ id, shelf, moveset }: Row): Cell | undefined => (isLibrary(shelf) ? (cards[shelf].cells as Record<string, Cell>)[moveset?.moves[moveset.begins.attack!].motion ?? id] : undefined);
/** The group an entry of the library stands in, "<shelf>:<group>". */
const PLACE = new Map(LIBRARY.flatMap((shelf) => GROUPS[shelf].flatMap((g) => g.has.map((id) => [id, `${shelf}:${g.id}`] as const))));
const TITLES: Record<string, string> = {
  "": t("All motions"),
  project: SHELVES.project,
  ...Object.fromEntries(LIBRARY.flatMap((shelf) => [[shelf, SHELVES[shelf]] as const, ...GROUPS[shelf].map((g) => [`${shelf}:${g.id}`, named(g.name)] as const)])),
};
const doesOf = (id: string) => ((tags as Record<string, string[]>)[id] ?? []).map((tag) => named(TAGS[tag as Tag]));
/** How long one plays; a pose is held for as long as one likes. */
const lengthOf = (r: Row) => ((cell) => (cell && r.entry && !("pose" in r.entry.is) ? measure(cell.frames / FPS, 2, "s") : ""))(cellOf(r));
const speedOf = (r: Row) => {
  const { speed = 0, aside = 0 } = cellOf(r) ?? {},
    says = { speed: measure(Math.abs(speed || aside), 2, "m/s") };
  if (aside) return aside > 0 ? t("{speed}, to the left", says) : t("{speed}, to the right", says);
  return speed < 0 ? t("{speed}, backwards", says) : speed ? says.speed : "";
};
/** Where one ends that does not end as it began. */
const endsOf = (r: Row) => {
  const { way: [left, ahead] = [0, 0], turns = 0 } = cellOf(r) ?? {},
    says = { far: measure(Math.max(Math.abs(left), Math.abs(ahead)), 2, "m"), n: Math.abs(turns) };
  if (turns) return turns > 0 ? t("turned {n}° to the left", says) : t("turned {n}° to the right", says);
  if (Math.abs(left) > Math.abs(ahead)) return left > 0 ? t("{far} to the left of where it began", says) : t("{far} to the right of where it began", says);
  return ahead > 0 ? t("{far} ahead of where it began", says) : ahead ? t("{far} behind where it began", says) : "";
};

export function motionPage(o: {
  /** The page over the picture, the groups in the browser, the tab of the motion chosen. */
  main: HTMLElement;
  browser: HTMLElement;
  inspector: HTMLElement;
  shown: Read<boolean>;
  motions: Pick<MotionBench, "all" | "has" | "nameOf" | "comesWith" | "noStand" | "seen" | "says" | "takes" | "control">;
  /** Who stands on the stage. */
  item(): { id: string; name: string };
  /** What plays there, while the stage shows. */
  plays: Read<string | null>;
  /** One was chosen; `keys`: with the keyboard. */
  chosen(keys: boolean): void;
}) {
  const { motions } = o;
  let query = "",
    group = "",
    picked: string | null = null,
    /** All there is, in the order of the groups, and what of it shows. */
    rows: readonly Row[] = [],
    listed: readonly Row[] = [];
  const inGroup = (r: Row, of = group) => !of || r.shelf === of || PLACE.get(r.id) === of;
  const everything = () => {
    const all = motions.all().filter((r) => r.shelf !== "file"),
      by = new Map(all.map((r) => [r.id, r]));
    // A set leads its shelf.
    return [...LIBRARY.flatMap((shelf) => [...all.filter((r) => r.moveset && r.shelf === shelf), ...GROUPS[shelf].flatMap((g) => g.has.flatMap((id) => by.get(id) ?? []))]), ...all.filter((r) => r.shelf === "project")];
  };

  // ---- The cards -----------------------------------------------------------------------------------------------------
  function picture(r: Row, cls = "vx-thumb relative") {
    const thumb = h("span", { class: cls, "aria-hidden": "true" }),
      cell = cellOf(r);
    if (!cell || !isLibrary(r.shelf)) return thumb.append(icon("footprints")), thumb;
    const { cols, rows } = cards[r.shelf],
      [x, y] = cell.at,
      part = (n: number, of: number) => (of > 0 ? (n / of) * 100 : 0) + "%";
    thumb.classList.add("has-atlas");
    thumb.style.backgroundImage = `url("${SHEETS[r.shelf]}")`;
    thumb.style.backgroundSize = `${(cols / cell.wide) * 100}% ${rows * 100}%`;
    thumb.style.backgroundPosition = `${part(x, cols - cell.wide)} ${part(y, rows - 1)}`;
    return thumb;
  }
  const metaOf = (r: Row) =>
    isOwn(r.id) ? t("Written for this project") : r.shelf === "project" ? t("Motion file") : countOf(r) || [lengthOf(r), speedOf(r)].filter(Boolean).join(" · ") || doesOf(r.id).join(", ");
  /** The mark on the card of each one that the project gave the character, and the words of it. */
  const marks = new Map<string, HTMLElement[]>(),
    isGiven = (r: Pick<Row, "id" | "shelf">) => r.shelf !== "base" && motions.has(r.id);
  const nothing = h("p", { class: "m-0" }),
    everywhere = button({ variant: "outline", size: "sm", cmd: "motions.group", args: "", attrs: { class: "w-auto" } }, t("Look in all motions")),
    write = button({ variant: "outline", size: "sm", cmd: "agent.ask", attrs: { class: "w-auto" } }, t("Ask an agent to write it")),
    empty = h("div", { class: "flex flex-col items-start gap-2", role: "status", data: { hook: "motions-none" } }, nothing, everywhere, write);
  const grid = thumbGrid<Row>({
    label: t("Motions"),
    cell: CELL,
    caption: CAPTION,
    gap: 12,
    span: (r) => cellOf(r)?.wide ?? 1,
    key: (r) => r.id,
    empty,
    card(r) {
      const name = motions.nameOf(r),
        thumb = picture(r),
        mark = h("span", { class: "absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-pill bg-fill text-fill-text [&>svg]:size-3 [&[hidden]]:hidden", hidden: !isGiven(r), data: { hook: "card-given" } }, icon("check")),
        says = h("span", { class: "ui-sr-only", hidden: mark.hidden, data: { hook: "card-given-says" } }, t("In the list"));
      marks.set(r.id, [mark, says]);
      thumb.append(mark);
      return h("div", { class: "vx-card", title: name, data: { hook: "card", motion: r.id } }, thumb, h("span", { class: "vx-cardname", data: { hook: "card-name" } }, name), h("span", { class: "vx-cardmeta", data: { hook: "card-meta" } }, metaOf(r)), says);
    },
    pick(r) {
      // Where the keyboard was, it goes on under the character.
      o.chosen(!!document.activeElement?.matches(":focus-visible"));
      choose(r.id);
      void fire("motions.try", { id: r.id, among: listed.map((x) => x.id) });
    },
  });
  const search = searchField({
    label: t("Find a motion"),
    placeholder: t("By name or by what it does: sitting, one hand up…"),
    hook: "motions-search", class: "ui-input vx-search h-9 max-w-[420px] flex-[1_1_240px]",
    onInput: (text) => void commands.run("motions.search", text),
    results: () => grid.cursor(),
  });
  const title = h("h2", { class: "m-0 truncate font-sans text-lg font-semibold text-fg" }),
    count = h("output", { class: "text-sm text-dim tabular-nums", data: { hook: "count" } });
  o.main.append(
    h(
      "div",
      { class: "flex h-full min-h-0 flex-col gap-3 p-4 font-sans" },
      h(
        "div",
        { class: "flex flex-wrap items-center justify-between gap-3" },
        h("div", { class: "flex min-w-0 items-baseline gap-2" }, title, count),
        h("div", { class: "flex min-w-0 flex-[1_1_320px] items-center justify-end gap-2" }, search, button({ variant: "outline", cmd: "clip.open", attrs: { class: "w-auto flex-none", title: t("A motion from a file on this computer: .vrma, .fbx, .glb or .gltf") } }, icon("folder"), t("From a file…"))),
      ),
      grid.root,
    ),
  );

  // ---- The groups ----------------------------------------------------------------------------------------------------
  const groups = new Map<string, HTMLButtonElement>();
  const groupButton = (id: string) => {
    const b = button({ variant: "bare", cmd: "motions.group", args: id, attrs: { class: GROUP, "aria-pressed": "false", data: { group: id || "all", within: id.includes(":") ? "" : undefined } } }, h("span", { class: "truncate" }, TITLES[id]), h("small", { class: "text-xs tabular-nums" }));
    groups.set(id, b);
    return b;
  };
  o.browser.append(h("div", { class: "flex flex-col gap-1", role: "group", "aria-label": t("Filter by group") }, ["", "project", ...LIBRARY.flatMap((shelf) => [shelf, ...GROUPS[shelf].map((g) => `${shelf}:${g.id}`)])].map(groupButton)));

  /** Why the project's files are not there; null while they come. */
  let shelf: string | null = null;
  /** `still`: something came or went while the user reads the cards, and they stay where they are. */
  function filter(still = false) {
    const words = query.trim(),
      wanted = finds(words),
      top = grid.root.scrollTop;
    rows = everything();
    const found = rows.filter((r) => wanted(written([motions.nameOf(r), ...foundBy(r)].join(" "))));
    listed = found.filter((r) => inGroup(r));
    everywhere.hidden = !group || !words || !found.length;
    // One that nobody has; another group may hold it otherwise.
    write.hidden = !words || !!found.length || !!shared();
    bind(write, "agent.ask", { write: { words } });
    nothing.textContent = words
      ? t("No motion matches “{text}”.", { text: words })
      : shelf === null
        ? t("Reading the project's motion files…")
        : shelf || t("This project has no motions of its own yet. Those you keep from a file are here, those added in the Character workshop, at Test run, and those an agent writes.");
    grid.set(listed);
    grid.select(picked);
    if (still) grid.root.scrollTop = top;
    title.textContent = TITLES[group];
    count.textContent = words ? t("{n} results", { n: listed.length }) : String(listed.length);
    for (const [id, b] of groups) {
      const n = String(found.filter((r) => inGroup(r, id)).length);
      b.setAttribute("aria-pressed", String(id === group));
      b.title = `${TITLES[id]}: ${n}`;
      b.querySelector("small")!.textContent = n;
    }
  }

  // ---- The motion chosen, and what the character has -------------------------------------------------------------------
  const chosen = h("div", { class: "flex flex-col gap-4 font-sans", data: { hook: "motion-facts" } }),
    own = h("section", { class: "flex flex-col gap-1 pt-4 font-sans", data: { hook: "motions-own" } });
  o.inspector.append(chosen, own);
  const facts = (r: Row) => {
    const dl = h("dl", { class: "vx-facts m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs" }),
      row = (name: string, says: Node | string | undefined, fact: string) => says && dl.append(h("dt", { class: "text-dim" }, name), h("dd", { class: "m-0 min-w-0 wrap-anywhere text-fg", data: { fact } }, says)),
      { author, source, licence } = (r.entry ?? (r.moveset && entryOf(r.moveset.stance)))?.from ?? files.peek()?.find((m) => m.id === r.id)?.rights ?? {},
      { dur, wrong, broken, sword } = motions.says(r.id),
      held = r.entry && "pose" in r.entry.is;
    if (!broken) row(t("Length", "time"), held ? t("Held, with breath") : lengthOf(r) || (dur ? measure(dur, 2, "s") : ""), "length");
    row(t("Speed"), speedOf(r), "speed");
    row(t("It ends"), endsOf(r), "ends");
    row(t("What it does"), r.moveset ? t("Three attacks in a row") : doesOf(r.id).join(", "), "does");
    // Once it is kept they stand in the list below.
    row(t("Moves"), r.moveset && !motions.has(r.id) ? movesOf(r.moveset).map((id) => named(entryOf(id)!.name)).join(", ") : "", "moves");
    row(t("In the hand"), sword ? (sword === "grey" ? t("A grey sword") : t("Its own weapon")) : "", "sword");
    row(t("On this character"), broken ? t("This motion could not be read.") : wrong && t("Not made for this body: {why}", { why: wrong }), "wrong");
    row(t("Made by"), author, "author");
    row(t("Source", "step"), source && /^https?:/.test(source) && URL.canParse(source) ? h("a", { class: "text-fg underline underline-offset-2 hover:no-underline", href: source, target: "_blank", rel: "noopener noreferrer" }, new URL(source).hostname + " ↗") : source, "source");
    row(t("Licence"), licence, "licence");
    return dl;
  };
  /** One button for as long as the page is there, put into each new row: it says itself whether it can be pressed. */
  const play = motions.control();
  function drawChosen() {
    const r = rows.find((x) => x.id === picked);
    if (!r) return chosen.replaceChildren(emptyState({ icon: icon("footprints"), say: t("Press a card, and the character on the stage does the motion. Nothing is kept until you press Keep.") }));
    const { id } = o.item(),
      cell = cellOf(r),
      has = motions.has(r.id),
      tries = trial.peek()?.row.id === r.id,
      plays = o.plays.peek() === r.id,
      stands = has && standsIn(id)[0] === r.id,
      useAs = button({ variant: "outline", size: "sm", cmd: "clip.useAs", args: r.id, attrs: { title: t("The character opens in this motion, on every page of the project") } }, t("Use as the way to stand")),
      save = button({ variant: "outline", size: "sm", cmd: "clip.saveFile", args: r.id }, t("Save as a file")),
      // Of a file nobody can read how it is written.
      ask = r.entry && !shared() && button({ variant: "outline", size: "sm", cmd: "agent.ask", args: { write: { like: r.id } }, attrs: { title: t("Ask an agent for one like this, or about it") } }, t("Ask an agent"));
    pressed(useAs, stands);
    offWhy(useAs, !motions.takes() ? t("the character on the stage takes no motions") : !has && t("press Keep first: it is not in the character's list"));
    if (r.moveset) offWhy(useAs, motions.noStand(r));
    offWhy(save, !tries && !(has && motions.takes()) && t("try it first"));
    play.hidden = !r.moveset;
    bind(play, "control.take", r.id);
    chosen.replaceChildren(
      picture(r, `vx-thumb grid place-items-center overflow-hidden rounded-xl text-dim [&>svg]:size-6 ${cell ? "bg-(--st-picture) bg-no-repeat" : "bg-inset"} ${!cell || cell.wide < 2 ? "aspect-[2/3] w-44" : "aspect-[4/3] w-full"}`),
      h("div", { class: "flex flex-col gap-1" }, h("h3", { class: "m-0 text-lg font-semibold text-fg wrap-anywhere" }, motions.nameOf(r)), h("p", { class: NOTE }, [SHELVES[r.shelf], PLACE.has(r.id) ? TITLES[PLACE.get(r.id)!] : countOf(r)].filter(Boolean).join(" · "))),
      h("div", { class: "flex flex-wrap gap-2 [&>button]:w-auto" }, !plays && button({ size: "sm", cmd: "motions.try", args: { id: r.id, among: listed.map((x) => x.id) } }, t("Try it on the stage")), play, useAs, save, ask),
      facts(r),
    );
  }
  function drawOwn() {
    const { id, name } = o.item(),
      takes = motions.takes(),
      list = takes ? motionsOf(id).filter((r) => r.shelf !== "base") : [],
      ids = list.map((r) => r.id);
    const tool = (cmd: string, r: Row, pic: Parameters<typeof icon>[0], label: string, why?: string | false) => {
      const b = button({ variant: "ghost", size: "icon", cmd, args: r.id, label, attrs: { title: label, class: "size-7 flex-none" } }, icon(pic));
      offWhy(b, why);
      return b;
    };
    own.hidden = !takes;
    own.replaceChildren(
      h("h4", { class: HEAD }, t("Motions of {name}", { name })),
      h("p", { class: NOTE }, list.length ? t("Beside the base motions, which every character has.") : t("Only the base motions, which every character has. One that you keep is listed here.")),
      h(
        "ul",
        { class: "m-0 flex list-none flex-col p-0" },
        list.map((r) => {
          const says = motions.nameOf(r),
            fixed = motions.comesWith(r),
            it = button({ variant: "bare", cmd: "motions.try", args: { id: r.id, among: ids }, attrs: { class: OWN, title: fixed, "aria-current": o.plays.peek() === r.id ? "true" : undefined } }, says);
          if (fixed) return h("li", { class: `flex items-center ${OF_SET}`, data: { own: r.id } }, it);
          return h(
            "li",
            { class: "flex items-center", data: { own: r.id } },
            it,
            tool("clip.up", r, "arrowUp", t("Move {name} up", { name: says }), !canMove(id, r.id, -1) && t("It is the first of its group")),
            tool("clip.down", r, "arrowDown", t("Move {name} down", { name: says }), !canMove(id, r.id, 1) && t("It is the last of its group")),
            tool("clip.takeOut", r, "trash", t("Take out {name}", { name: says })),
          );
        }),
      ),
    );
  }
  /** Draw the tab again. The button in use keeps the keyboard; from one that is gone it goes to the row that took its place, or to the
   *  first button of the motion chosen. */
  function draw() {
    const at = document.activeElement as HTMLElement | null,
      cmd = o.inspector.contains(at) && at?.dataset.cmd,
      line = at?.closest("li"),
      place = line ? [...own.querySelectorAll("li")].indexOf(line) : -1;
    drawChosen();
    drawOwn();
    if (!cmd || document.activeElement === at) return;
    const lines = [...own.querySelectorAll("li")],
      same = [...o.inspector.querySelectorAll<HTMLButtonElement>(`[data-cmd="${cmd}"]`)].find((b) => b.closest("li")?.dataset.own === line?.dataset.own),
      row = same?.closest("li") ?? (line ? lines[Math.min(place, lines.length - 1)] : undefined),
      to = same && !same.disabled ? same : (row?.querySelector("button") ?? chosen.querySelector<HTMLButtonElement>("button:not(:disabled)"));
    to?.focus({ preventScroll: true });
  }

  // ---- What is chosen, and where the page was left ---------------------------------------------------------------------
  function keep() {
    try {
      localStorage.setItem(LEFT, JSON.stringify({ group, motion: picked }));
    } catch {
      // No room: it lasts as long as the page.
    }
  }
  function choose(id: string) {
    if (picked === id) return;
    chosenCard.set((picked = id));
    grid.select(id, true);
    draw();
    keep();
  }
  try {
    const was = JSON.parse(localStorage.getItem(LEFT) ?? "null") as { group?: unknown; motion?: unknown } | null;
    if (typeof was?.group === "string" && groups.has(was.group)) group = was.group;
    if (typeof was?.motion === "string") chosenCard.set((picked = was.motion));
  } catch {
    // Unreadable: the page starts as new.
  }

  commands.add(
    { id: "motions.search", title: t("Search the motion library"), group: t("Motion library"), run: (words) => ((query = search.value = String(words ?? "")), filter()) },
    {
      id: "motions.group",
      title: t("Show one group of the motions"),
      group: t("Motion library"),
      run(id) {
        if (!groups.has(String(id ?? ""))) return false;
        group = String(id ?? "");
        filter();
        keep();
        if (o.main.hidden) return commands.run("motions.grid");
      },
    },
  );
  filter();
  draw();
  effect(() => {
    if (!o.shown()) return;
    readShelf().then(
      () => (shelf = ""),
      (e: Error) => (shelf = t("The project's motion files could not be read: {why}", { why: e.message })),
    ).then(() => filter(true));
  });
  // Files that came or went, or have another name: their cards are made anew.
  effect(() => {
    for (const m of files() ?? []) grid.redraw(m.id);
    filter(true);
  });
  // The same of the motions written for the project: an agent may write one, or write it anew, while the page is open.
  let texts: readonly Row[] = [];
  effect(() => {
    void motions.seen();
    const now = motions.all().filter((r) => isOwn(r.id));
    if (now.length === texts.length && now.every((r, i) => r.entry === texts[i].entry && r.name === texts[i].name)) return;
    texts = now;
    filter(true);
    for (const r of now) grid.redraw(r.id);
  });
  // Another character, or its list says something new.
  effect(() => {
    void motions.seen();
    void o.plays();
    if (!o.shown()) return;
    const now = trial()?.row;
    if (now && now.id !== picked && now.shelf !== "file") return choose(now.id);
    for (const [id, both] of marks) for (const mark of both) mark.hidden = !isGiven({ id, shelf: rows.find((r) => r.id === id)?.shelf ?? "base" });
    draw();
  });
}
