// How every search box of the Studio reads what is typed: the lists, the libraries, Tài nguyên, the guide and Ctrl+K.
/** Lower case, without Vietnamese tone and vowel marks, đ as d. */
export const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();

/** A text as finds() reads it: written() makes one. */
export type Written = string & { readonly written: true };
const D = /[dđ]/.source;
const TONES = /[\u0300\u0301\u0303\u0309\u0323]/g;
/** Lower case, each letter with its marks after it, and a syllable's tone at the syllable's end: "hoà" and "hòa" are one. */
export const written = (s: string) =>
  s
    .normalize("NFD")
    .toLowerCase()
    .replace(/[\p{L}\p{M}]+/gu, (x) => x.replace(TONES, "") + (x.match(TONES)?.join("") ?? "")) as Written;

/** A word typed, as a pattern: a letter without marks finds it with any ("do" finds Đo), a mark typed has to be there. A
 *  syllable half typed finds the whole: "chuyê" has the mark of chuyển, not yet its tone. */
function pattern(word: string) {
  let p = "";
  for (const [, base, marks] of word.matchAll(/(\P{M})(\p{M}*)/gu)) {
    p += base === "d" ? D : base.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
    for (const m of marks) p += m.search(TONES) < 0 ? `(?=\\p{M}*${m})` : `(?=[\\p{L}\\p{M}]*${m})`;
    p += "\\p{M}*";
  }
  return new RegExp(p, "u");
}
/** What a search box finds: every word typed, in any order and with any spaces, in a text written(). One rule for every box
 *  of the Studio, so a name copied from one is found in another. "do tat" finds "Đo tất cả"; "ẩn" does not find "phần". */
export function finds(query: string) {
  const words = written(query).split(/\s+/).filter(Boolean).map(pattern);
  return (text: Written) => words.every((w) => w.test(text));
}
