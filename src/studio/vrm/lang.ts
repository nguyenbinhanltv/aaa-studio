// The workshop's language: Vietnamese or English (the kit's app has Japanese, English, Korean and Chinese; the
// workshop keeps two). Words come in pairs where they are used, L("Tiếng Việt", "English"), as the kit's step
// screens do with L('日本語','English'); the English is the kit's own wording wherever the kit has the same words.
// The choice is the workshop's, kept in this browser: the kit's settings.json only takes the kit's four languages,
// and its own app reads that one.
export type Lang = "vi" | "en";
export const LANGS: [Lang, string][] = [
  ["vi", "Tiếng Việt"],
  ["en", "English"],
];
const KEY = "vesper_vrm_lang_v1";

let lang: Lang = (() => {
  try {
    return localStorage.getItem(KEY) === "en" ? "en" : "vi";
  } catch {
    return "vi";
  }
})();
const listeners = new Set<(l: Lang) => void>();

export const getLang = () => lang;
/** The word in the workshop's language. */
export const L = (vi: string, en: string) => (lang === "en" ? en : vi);

export function setLang(l: Lang) {
  if (l === lang) return;
  lang = l;
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* private mode: the choice lasts this page */
  }
  for (const f of listeners) f(l);
}

/** Called after the language changes (to redraw what was drawn once). Returns the way to stop. */
export function onLang(f: (l: Lang) => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}
