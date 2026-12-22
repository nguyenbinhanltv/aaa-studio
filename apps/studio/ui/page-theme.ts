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
