import { isLang, keepLang, LANG_NAMES, langChosen, setLang } from '../lang/setting'
import { pageWords } from '../lang/page'
import { nextTheme, onTheme, themeSetting } from './theme'

// The theme button of a page that loads without the kit: the project list, and the site's front page (apps/landing). The page brings
// the button (one in its bar, one in its foot), marked `data-page-theme`. Its few words stand here in both languages:
// the front page does not load vi.json.
const lang = document.documentElement.lang === 'vi' ? 'vi' : 'en'
if (lang === 'vi') pageWords()
const names =
  lang === 'vi'
    ? { system: 'Giao diện: Theo máy', light: 'Giao diện: Sáng', dark: 'Giao diện: Tối' } // words: both
    : { system: 'Theme: System', light: 'Theme: Light', dark: 'Theme: Dark' }
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-page-theme]')
const show = () => {
  for (const b of buttons) b.textContent = names[themeSetting()]
}
for (const b of buttons) b.onclick = () => void nextTheme()
onTheme(show)
show()

// The language button beside it, marked `data-page-lang` (L1): it names the language it changes to, in that language, so
// whoever cannot read the page finds theirs. On the front page it is a link to the page in the other language; the Studio
// then opens in that language too.
// Whoever comes straight to the Vietnamese page, with no choice made yet, has made it.
for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-page-lang]')) {
  if (lang === 'vi' && !langChosen) keepLang('vi')
  a.onclick = () => void (isLang(a.hreflang) && keepLang(a.hreflang))
}
for (const b of document.querySelectorAll<HTMLButtonElement>('button[data-page-lang]')) {
  const other = lang === 'en' ? 'vi' : 'en'
  b.textContent = LANG_NAMES[other]
  b.lang = other
  b.onclick = () => void setLang(other)
}
