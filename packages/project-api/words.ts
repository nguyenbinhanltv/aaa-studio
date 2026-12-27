// A project's own words in the interface's two languages (docs/planning/languages.md). The Studio's words live in
// apps/studio/lang/, which a project does not import; a project writes both languages beside each other:
//   label: say("Crimson Moon", "Hồng Nguyệt")
// The page's language is on <html lang> before any script runs, and a change opens the page again, so a label read once
// at load is right. Without a page (Node) the words are English. A plain string still works: it shows as it is.
const vi = typeof document !== "undefined" && document.documentElement?.lang === "vi";
const other = new Map<string, string>();

// Pure for the bundler, so a worker that reads only part of a table (the sound registry) drops the rest of it.
/* @__NO_SIDE_EFFECTS__ */
export function say(english: string, vietnamese: string) {
  const shown = vi ? vietnamese : english;
  other.set(shown, vi ? english : vietnamese);
  return shown;
}
/** A name that is data and holds both languages itself, as a motion of the library does. */
export const named = ({ en, vi: there }: { en: string; vi: string }) => {
  const shown = vi ? there : en;
  other.set(shown, vi ? en : there);
  return shown;
};
/** A whole number grouped by thousands with a narrow no-break space in both languages: 123 456. The dot that Vietnamese
 *  groups with reads as a decimal beside a measure (16.7 ms). */
export const int = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
/** The same label in the language not shown: the search finds a thing by either name. */
export const otherWords = (shown: string) => other.get(shown);
