// The window of "Add a motion": what the library and the project's shelf hold, found by name and by what it does in both languages,
// and the way to a file on this computer. A press plays the motion on the character (../mount/motions.ts); one the character has already plays
// from its list. With `file` it lists the clips of the file that was just opened, and nothing else.
import { t } from "../lang";
import { shared } from "../project/shared";
import { emptyState } from "../ui/bits";
import { button } from "../ui/button";
import { dialog } from "../ui/dialog";
import { h } from "../ui/dom";
import { noMatch, searchField } from "../ui/field";
import { finds, written } from "../ui/find";
import { commands, fire } from "../ui/commands";
import { icon } from "../ui/icons";
import { effect, signal } from "../ui/store";
import { measure } from "../ui/table";
import { countOf, foundBy, isOwn, SHELVES, type Row } from "./given";
import { readShelf } from "./shelf";

const ROW = "flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border-0 bg-transparent px-1.5 py-1.5 text-left font-sans text-sm text-fg hover:bg-hover";

export function chooser(o: {
  /** The name of the character that takes the motion. */
  who: string;
  /** Everything there is, shelf by shelf; read again when the project's shelf came. */
  rows(): readonly Row[];
  /** What the clips came in, when they are those of a file. */
  file?: string;
  /** The character has it. */
  has(id: string): boolean;
  pick(id: string): void;
}) {
  const looking = signal(""),
    /** Why the project's shelf is not there; null while it comes in. */
    shelf = signal<string | null>(null);
  const list = h("div", { class: "flex flex-col gap-0.5", data: { hook: "motions" } }),
    state = emptyState({ compact: true, hidden: true, hook: "motions-shelf", say: "" }),
    // The words go along into the request.
    write = button({ variant: "outline", size: "sm", attrs: { data: { act: "write" } }, onClick: () => (d.close(), void fire("agent.ask", { write: { words: looking.peek() } })) }, t("Ask an agent to write it")),
    none = noMatch({ hook: "motions-none", cmd: "clip.addClear", say: (text) => t("No motion matches “{text}”.", { text }), more: o.file || shared() ? undefined : write });
  const search = searchField({ label: t("Find a motion"), placeholder: t("By name or by what it does: sitting, one hand up…"), onInput: (s) => looking.set(s.trim()), results: () => [...list.querySelectorAll("button")] });
  const undo = [
    commands.add({
      id: "clip.addClear",
      title: t("Clear the search for a motion"),
      group: t("Timeline"),
      enabled: () => !!looking.peek(),
      run() {
        search.value = "";
        looking.set("");
        search.focus();
      },
    }),
    effect(() => {
      const found = finds(looking()),
        why = shelf(),
        all = o.rows().filter((r) => found(written(foundBy(r).join(" "))));
      let group: Row["shelf"] | "" = "";
      list.replaceChildren(
        ...all.flatMap((r) => {
          const says = r.long ? measure(r.long, 2, "s") : o.has(r.id) ? t("In the list") : isOwn(r.id) ? t("Written for this project") : countOf(r),
            row = button(
              { variant: "bare", onClick: () => (d.close(), o.pick(r.id)), attrs: { class: ROW, data: { motion: r.id } } },
              h("span", { class: "min-w-0 [overflow-wrap:anywhere]" }, r.name),
              ...(says ? [h("span", { class: "flex-none text-xs text-dim" }, says)] : []),
            );
          if (r.shelf === group) return [row];
          group = r.shelf;
          return [h("h3", { class: "m-0 px-1.5 pt-2 pb-1 text-xs font-semibold text-dim" }, SHELVES[group]), row];
        }),
      );
      none.show(looking(), all.length);
      const files = o.rows().some((r) => r.shelf === "project");
      state.hidden = !!o.file || !!looking() || (why === "" && files);
      state.firstElementChild!.textContent = why === null ? t("Reading the project's motion files…") : why || t("This project has no motions of its own yet. Those you keep from a file are here, those added in the Character workshop, at Test run, and those an agent writes.");
    }),
  ];
  const heading = o.file ? t("Motions of {file}", { file: o.file }) : t("Add a motion", "clip");
  const d = dialog({
    title: heading,
    description: t("Choose one to see it on {name}. Nothing is kept until you press Keep.", { name: o.who }),
    name: "motions",
    body: [search, h("div", { class: "-mx-2 max-h-[50vh] overflow-y-auto px-2" }, none.root, list, state)],
    footer: o.file ? undefined : button({ variant: "outline", size: "sm", cmd: "clip.open" }, icon("folder"), t("From a file on this computer…")),
    onClose: () => undo.forEach((f) => f()),
  });
  const read = () =>
    readShelf().then(
      () => shelf.set(""),
      (e: Error) => shelf.set(t("The project's motion files could not be read: {why}", { why: e.message })),
    );
  if (!o.file) void read();
  d.open();
  search.focus();
  return d;
}
