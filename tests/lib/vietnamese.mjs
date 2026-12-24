// The Studio opens in English until someone chooses (docs/planning/languages.md, L8), and most tests read its Vietnamese
// words. So every page a test opens has already chosen Vietnamese: this wraps chromium.launch() once, for each file that
// imports it, tmp.mjs or studio-page.mjs. Another choice, or none:
//   browser.newContext({ studioLang: 'en' })    English, as someone who chose it
//   browser.newContext({ studioLang: null })    nobody chose yet: the page's own default
// newPage() takes the same option. A choice the page makes later is kept.
import { chromium } from 'playwright-core'

export const LANG_KEY = 'aaa_studio_lang_v1'

if (!chromium.speaksVietnamese) {
  chromium.speaksVietnamese = true
  const launch = chromium.launch.bind(chromium)
  chromium.launch = async (...options) => {
    const browser = await launch(...options)
    const newContext = browser.newContext.bind(browser)
    browser.newContext = async ({ studioLang = 'vi', ...rest } = {}) => {
      const context = await newContext(rest)
      // A page whose process died answers nothing any more: the test would stand there until its time is up, with its slot.
      context.on('page', (p) => p.on('crash', () => {
        console.error('the page crashed: ' + p.url())
        process.exit(1)
      }))
      if (studioLang) await context.addInitScript(([key, lang]) => {
        try { if (localStorage.getItem(key) === null) localStorage.setItem(key, lang) } catch { /* a page without storage */ }
      }, [LANG_KEY, studioLang])
      return context
    }
    browser.newPage = async (options) => {
      const context = await browser.newContext(options)
      const page = await context.newPage()
      page.once('close', () => context.close().catch(() => {}))
      return page
    }
    return browser
  }
}
