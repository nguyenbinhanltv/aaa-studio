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
/** The same label in the language not shown: the search finds a thing by either name. */
export const otherWords = (shown: string) => other.get(shown);
