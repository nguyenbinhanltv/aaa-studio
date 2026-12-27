// A filter over the rows of a panel (docs/planning/humanoit.md, HU21): a box for words and a switch "Held only". It finds as
// every search box of the Studio does (./find.ts), by the name a row shows and by other words of it, in both languages. The
// panel says what its rows are: the Rig tab hides those that do not match, the Shader tab makes those that do.
import { loadOther, otherWords, t } from "../lang";
import { button, offWhy } from "./button";
import { commands } from "./commands";
import { h } from "./dom";
import { noMatch, pressed, searchField } from "./field";
import { finds, written, type Written } from "./find";
import { reveal } from "./reveal";

const known = new Map<string, Written>();
/** What a row is found by: its words, and each of them in the other language once its words are there (moreWords). */
export function rowWords(...words: (string | undefined)[]): Written {
  const key = words.join("\n");
  let text = known.get(key);
  if (!text) known.set(key, (text = written(words.flatMap((w) => (w ? [w, otherWords(w)] : [])).join(" "))));
  return text;
}
/** Asks for the words of the other language; true when they have just come, so that a search looks again. */
export async function moreWords() {
  const came = await loadOther();
  if (came) known.clear();
  return came;
}

export function rowFilter(o: {
  /** Of its commands, "<id>.find" and "<id>.heldOnly". */
  id: string;
  /** Of its box, and of what stands in the rows' place when none matches. */
  hook: string;
  none: { hook: string };
  group: string;
  label: string;
  /** What its command is called in Ctrl+K. */
  title: string;
  placeholder: string;
  /** Something is held, so that "Held only" has something to show; else why not. */
  held(): boolean;
  why: string;
  /** Where the panel is shown, for the command. */
  open(): void;
  /** The rows that show now, first to last, for Enter and the arrow down. */
  rows(): HTMLElement[];
  /** The words or the switch changed. */
  onChange(): void;
}) {
  let text = "",
    heldOnly = false,
    has = finds("");
  const type = (words: string) => {
    text = words.trim();
    has = finds(text);
    if (box.value.trim() !== text) box.value = text;
    if (text) void moreWords().then((came) => came && text && o.onChange());
    o.onChange();
  };
  const box = searchField({ label: o.label, placeholder: o.placeholder, hook: o.hook, class: "ui-input min-w-0 flex-[1_1_11rem]", onInput: type });
  box.addEventListener("keydown", (e) => {
    if ((e.key !== "Enter" && e.key !== "ArrowDown") || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    const [first] = o.rows();
    if (first) void reveal(() => first, false);
  });
  const only = button({ variant: "outline", size: "sm", cmd: `${o.id}.heldOnly`, attrs: { class: "w-auto flex-none", "aria-pressed": "false", title: t("Show only the settings you hold at a value of your own") } }, t("Held only"));
  const none = noMatch({ cmd: `${o.id}.all`, hook: o.none.hook, say: (words) => t("No setting is called “{words}” here.", { words }) });
  const clear = () => {
    const was = on();
    heldOnly = false;
    pressed(only, false);
    if (was) type("");
    return was;
  };
  const on = () => heldOnly || !!text;
  commands.add(
    {
      id: `${o.id}.find`,
      title: o.title,
      group: o.group,
      run(...[words]: unknown[]) {
        o.open();
        if (typeof words === "string") type(words);
        else void reveal(() => box, false);
      },
    },
    {
      id: `${o.id}.heldOnly`,
      title: t("Show only the settings you hold"),
      group: o.group,
      enabled: () => heldOnly || o.held(),
      why: () => o.why,
      run(...[want]: unknown[]) {
        heldOnly = typeof want === "boolean" ? want : !heldOnly;
        pressed(only, heldOnly);
        o.onChange();
      },
    },
    { id: `${o.id}.all`, title: t("Show every setting again"), group: o.group, enabled: on, why: () => t("Every setting shows"), run: () => (clear(), box.focus()) },
  );
  return {
    root: h("div", { class: "flex flex-wrap items-center gap-2", role: "search", "aria-label": o.label }, box, only),
    /** What stands in the rows' place when none matches. */
    none: none.root,
    box,
    /** Words are typed, or only what is held shows. */
    on,
    passes: (words: Written, held: boolean) => (!heldOnly || held) && has(words),
    /** So many rows are left. With nothing held any more the switch goes off, and every row shows. */
    left(n: number) {
      none.show(text, on() ? n : 1);
    },
    /** What is held changed. */
    tools() {
      offWhy(only, !heldOnly && !o.held() && o.why);
      if (!heldOnly || o.held()) return;
      heldOnly = false;
      pressed(only, false);
      o.onChange();
    },
    clear,
  };
}

/** The folds of a list while it is filtered: those with a row that matches stand open, and with nothing asked for each is
 *  again as it was, also when the list was made anew meanwhile. One the user closes stays closed until the words change. */
export function filteredFolds() {
  const was = new Map<string, boolean>();
  let asked = "";
  return (folds: Iterable<HTMLDetailsElement>, id: (fold: HTMLDetailsElement) => string, hits: (fold: HTMLDetailsElement) => number, on: boolean, words = "") => {
    const again = words !== asked;
    asked = words;
    for (const fold of folds) {
      const key = id(fold);
      if (on) {
        const first = !was.has(key);
        if (first) was.set(key, fold.open);
        fold.hidden = !hits(fold);
        if (!fold.hidden && (first || again)) fold.open = true;
      } else {
        fold.hidden = false;
        if (was.has(key)) fold.open = was.get(key)!;
      }
    }
    if (!on) was.clear();
  };
}
