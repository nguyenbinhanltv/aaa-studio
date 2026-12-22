import { LANG_NAMES, langNow, setLang } from '../lang/setting'
import { pageWords } from '../lang/page'
import { nextTheme, onTheme, themeSetting } from './theme'

// The theme button of a page that loads without the kit: the project list, and a package's front page. The page brings
// the button (one in its bar, one in its foot), marked `data-page-theme`. Its few words stand here in both languages:
// the front page does not load vi.json.
const lang = langNow()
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

// The language button beside it, marked `data-page-lang` (L1): it names the language the page has now.
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-page-lang]')) {
  b.textContent = LANG_NAMES[lang]
  b.onclick = () => void setLang(lang === 'en' ? 'vi' : 'en')
}
