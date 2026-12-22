// The language's button and commands (docs/planning/languages.md, L1): the foot of the rail and the blank editor's bar.
// The button brings its commands, one button to a page. It always says the languages by their own names, so whoever
// lands in the wrong one finds the way out.
import { toast } from '../toast'
import { button } from '../ui/button'
import { commands } from '../ui/commands'
import { h } from '../ui/dom'
import { icon } from '../ui/icons'
import { offer } from '../ui/palette'
import { t } from './index'
import { isLang, LANG_NAMES, langNow, setLang, type Lang } from './setting'

const other = (): Lang => (langNow() === 'en' ? 'vi' : 'en')
function change(l: Lang) {
  if (!setLang(l)) toast(t('This browser keeps no settings, so the language cannot change.'))
}

/** The rail's: an icon over the language's name. `bar`: a kit button in one line. */
export function langButton(bar = false) {
  const group = t('Interface')
  commands.add(
    { id: 'lang.next', title: t('Switch between English and Vietnamese'), group, run: () => change(other()) },
    {
      id: 'lang.set',
      title: t('Choose the language'),
      group,
      run(v) {
        if (!isLang(v)) return false
        change(v)
        return true
      },
    },
  )
  offer('lang.set', () => (Object.entries(LANG_NAMES) as [Lang, string][]).map(([args, label]) => ({ args, label })))
  const name = LANG_NAMES[langNow()]
  const label = h('span', bar ? null : { class: 'sh-rail-label' }, name)
  const b = button(
    bar ? { variant: 'outline', cmd: 'lang.next' } : { variant: 'bare', cmd: 'lang.next', attrs: { class: 'sh-lang sh-rail-row' } },
    icon('languages'),
    label,
  )
  b.setAttribute('aria-label', t('Language: {name}', { name }))
  b.title = t('Language: {name}. Click for {other}.', { name, other: LANG_NAMES[other()] })
  return b
}
