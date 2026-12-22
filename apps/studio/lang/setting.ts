// The interface language (docs/planning/languages.md, L1): English or Vietnamese, this browser's choice for every
// project. A link, a note or a project never carries it, and the browser's own language is not followed.
//   LANG_BOOT     the script vite.config.ts puts first in the <head> of every page: `lang` on <html> before anything shows
//   langNow()     the language of this page, fixed from its load to its end
//   setLang(l)    keep the choice and load the page again; its address already holds the item, the clip and the frame
// Loaded by vite.config.ts and by pages without the kit: no kit, no store, nothing touches the page while it loads.
export type Lang = 'en' | 'vi'

const KEY = 'aaa_studio_lang_v1'
/** Vietnamese until every screen is translated; round L8 makes it English. */
export const DEFAULT_LANG: Lang = 'vi'
/** Each language by its own name, whatever the page speaks. */
export const LANG_NAMES: Record<Lang, string> = { en: 'English', vi: 'Tiếng Việt' } // words: name
export const isLang = (v: unknown): v is Lang => v === 'en' || v === 'vi'

export const LANG_BOOT = `(function(l){try{l=localStorage.getItem("${KEY}")}catch(e){}
document.documentElement.lang=l==="vi"||l==="en"?l:l==="long"?"en":"${DEFAULT_LANG}"})()`

function stored(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null // storage is off, or no browser at all (vite.config.ts, tests in Node)
  }
}
const kept = stored()
/** The stretched English of the tests (tools/test/words.mjs): every text longer and marked. Never offered on screen. */
export const LONG = kept === 'long'
const now: Lang = LONG ? 'en' : isLang(kept) ? kept : DEFAULT_LANG
export const langNow = (): Lang => now

/** False when the browser keeps nothing: the page could not come back in the other language. */
export function setLang(l: Lang): boolean {
  if (l === now && !LONG) return true
  try {
    localStorage.setItem(KEY, l)
  } catch {
    return false
  }
  // The address bar follows the Studio every 300 ms (apps/studio/state.ts); one more round, so the frame is the last one.
  setTimeout(() => location.reload(), 350)
  return true
}
