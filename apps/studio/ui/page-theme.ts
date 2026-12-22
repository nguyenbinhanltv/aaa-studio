import { LANG_NAMES, langNow, setLang } from '../lang/setting'
import { nextTheme, onTheme, THEME_NAMES, themeSetting } from './theme'

// The theme button of a page that loads without the kit: the project list, and a package's front page. The page brings
// the button (one in its bar, one in its foot), marked `data-page-theme`.
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-page-theme]')
const show = () => {
  for (const b of buttons) b.textContent = 'Giao diện: ' + THEME_NAMES[themeSetting()]
}
for (const b of buttons) b.onclick = () => void nextTheme()
onTheme(show)
show()

// The language button beside it, marked `data-page-lang` (L1): it names the language the page has now.
const lang = langNow()
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-page-lang]')) {
  b.textContent = LANG_NAMES[lang]
  b.onclick = () => void setLang(lang === 'en' ? 'vi' : 'en')
}
