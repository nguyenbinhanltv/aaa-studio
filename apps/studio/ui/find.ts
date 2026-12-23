// How every search box of the Studio reads what is typed: the lists, the libraries, Tài nguyên, the guide and Ctrl+K.
/** Lower case, without Vietnamese tone and vowel marks, đ as d: "do tat" finds "Đo tất cả". */
export const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();
/** What a search box finds: every word typed, in any order and with any spaces, in a text already folded. One rule for
 *  every box of the Studio, so a name copied from one is found in another. */
export function finds(query: string) {
  const words = fold(query).split(/\s+/).filter(Boolean);
  return (folded: string) => words.every((w) => folded.includes(w));
}
