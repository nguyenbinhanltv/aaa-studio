// The interface language (docs/planning/languages.md, L1): English or Vietnamese, this browser's choice for every
// project. A link, a note or a project never carries it, and the browser's own language is not followed.
//   langBoot(u)   the script vite.config.ts puts first in the <head> of every page: `lang` on <html> before anything
//                 shows and, on a Vietnamese page, the words (the file at `u`) before any module runs
//   langNow()     the language of this page, fixed from its load to its end
//   setLang(l)    keep the choice and load the page again; its address already holds the item, the clip and the frame
//   keepLang(l)   keep the choice alone: the front page has an address for each language
//   keptLang      the choice as a script in a page's <head> reads it (tools/front-page.ts)
// Loaded by vite.config.ts and by pages without the kit: no kit, no store, nothing touches the page while it loads.
export type Lang = 'en' | 'vi'

const KEY = 'aaa_studio_lang_v1'
/** What a browser speaks until someone chooses (the user, 2026-12-22). */
export const DEFAULT_LANG: Lang = 'en'
/** Each language by its own name, whatever the page speaks. */
export const LANG_NAMES: Record<Lang, string> = { en: 'English', vi: 'Tiếng Việt' } // words: name
export const isLang = (v: unknown): v is Lang => v === 'en' || v === 'vi'

// document.write, because nothing else holds the page's modules back: an awaited import would (index.ts), but one
// top-level await makes Rollup cut the whole Studio into more files.
export const langBoot = (words?: string) => `(function(d,l){try{l=localStorage.getItem("${KEY}")}catch(e){}
l=d.documentElement.lang=l==="vi"||l==="en"?l:l==="long"?"en":"${DEFAULT_LANG}";
${words ? `self.studioWordsAt="${words}";if(l==="vi")d.write('<script charset="utf-8" src="${words}"><\\/script>')` : ''}})(document)`

/** It throws where the browser keeps nothing. */
export const keptLang = `localStorage.getItem("${KEY}")`

function stored(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null // storage is off, or no browser at all (vite.config.ts, tests in Node)
  }
}
const kept = stored()
/** Whether this browser has a choice already. */
export const langChosen = kept !== null
/** The stretched English of the tests (tools/test/words.mjs): every text longer and marked. Never offered on screen. */
export const LONG = kept === 'long'
const now: Lang = LONG ? 'en' : isLang(kept) ? kept : DEFAULT_LANG
export const langNow = (): Lang => now

/** False when the browser keeps nothing. */
export function keepLang(l: Lang): boolean {
  try {
    localStorage.setItem(KEY, l)
    return true
  } catch {
    return false
  }
}

/** False when the browser keeps nothing: the page could not come back in the other language. */
export function setLang(l: Lang): boolean {
  if (l === now && !LONG) return true
  if (!keepLang(l)) return false
  // The address bar follows the Studio every 300 ms (apps/studio/state.ts); one more round, so the frame is the last one.
  setTimeout(() => location.reload(), 350)
  return true
}
