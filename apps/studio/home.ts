import { t, tn } from './lang'
import './styles/home.css'
import type { Project } from '../../packages/project-api'
import './ui/page-theme'
import { brokenWords, type Broken } from './project/broken'
import { projectErrorWords } from './project/errors'
import { lastOpened, whenOpened } from './project/opened'
import type { SharedRow } from './project/shared'

// The project page (UX6): a card per project, the last opened one first, and the card that makes a new one. It loads
// nothing of the Studio; the panel Tài nguyên comes when it is asked for.

type Row = Project & SharedRow & { models?: number }
const installed: Project[] = import.meta.env.STUDIO_PACKAGES
/** What the development server left out (vite.config.ts); a build has none. */
const broken: Broken[] = import.meta.env.STUDIO_BROKEN
const message = document.querySelector<HTMLElement>('#home-hint')!
const template = document.querySelector<HTMLTemplateElement>('#project-card')!
const params = new URLSearchParams(location.search)
const list = document.querySelector('#project-list')!
const opened = lastOpened()
/** The broken package this address means: its own page leads here too (tools/project-route.ts). The address has the folder's
 *  name encoded, and not every folder has a name that needs none. */
const asked = broken.find((p) => (params.has('project') ? p.id === params.get('project') : location.pathname.startsWith(`/projects/${encodeURIComponent(p.id)}/`)))

/** A drawn picture, the same for the same project: its first letters over two shapes. Never a picture of a model. */
function art(p: Project) {
  let n = 7
  for (const c of p.id) n = (n * 31 + c.charCodeAt(0)) >>> 0
  const letters = p.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => [...w][0]?.toLocaleUpperCase('vi') ?? '')
    .join('')
  const x = 200 + (n % 90),
    r = 46 + ((n >> 5) % 26),
    hill = 70 + ((n >> 9) % 28)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 320 128')
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice')
  svg.setAttribute('class', 'absolute inset-0 size-full')
  svg.innerHTML = `<circle cx="${x}" cy="46" r="${r}" fill="currentColor" opacity=".16"/><path d="M0 128V${hill}Q80 ${hill - 44} 160 ${hill + 4}T320 ${hill - 18}V128Z" fill="currentColor" opacity=".1"/><path d="M0 128V${hill + 26}Q90 ${hill - 6} 190 ${hill + 28}T320 ${hill + 14}V128Z" fill="currentColor" opacity=".16"/>`
  const name = document.createElement('span')
  name.className = 'absolute bottom-3 left-4 text-xl font-semibold'
  name.textContent = letters
  return [svg, name]
}
function row(p: Row) {
  const card = (template.content.cloneNode(true) as DocumentFragment).querySelector<HTMLElement>('.project-row')!
  const launch = card.querySelector('a')!
  const manage = card.querySelector('button')!
  card.dataset.project = p.id
  card.querySelector('[data-art]')!.append(...art(p))
  const title = card.querySelector('h2')!
  title.textContent = title.title = p.name
  // Projects made before the form refused a name in use can share one: their cards then show the start of the id, which
  // the project's address has too.
  const id = names.filter((name) => name === plain(p.name)).length > 1 ? (/^local-([0-9a-f]{8})-/.exec(p.id)?.[1] ?? p.id) : ''
  const called = id ? `${p.name} (${id})` : p.name
  const twin = card.querySelector<HTMLElement>('[data-twin]')!
  twin.hidden = !id
  if (id) twin.textContent = t('Project id: {id}', { id })
  const count = p.assets === undefined ? (p.models ? tn('{n} model', '{n} models', p.models) : t('No model yet')) : tn('{n} asset', '{n} assets', p.assets)
  const at = opened[p.id]
  const whose = p.of && (p.may === 'edit' ? t('{owner}’s, you may edit', { owner: p.of }) : t('{owner}’s, only to look at', { owner: p.of })) + ' · '
  manage.hidden = p.may === 'look'
  card.querySelector('[data-about]')!.textContent = (whose || '') + count + ' · ' + (at ? t('Opened {at}', { at: whenOpened(at) }) : t('Not opened in this browser yet'))
  launch.setAttribute('aria-label', t('Open the project {name}', { name: called }))
  manage.setAttribute('aria-label', t('Assets of {name}', { name: called }))
  const url = new URL(p.entry, location.origin)
  if (!params.has('project') || params.get('project') === p.id) url.search = params.toString()
  url.searchParams.set('project', p.id)
  launch.href = url.href
  if (!p.legacy) {
    launch.removeAttribute('id')
    manage.removeAttribute('id')
  }
  manage.onclick = async () => {
    if (!p.legacy || (params.has('project') && params.get('project') !== p.id)) {
      url.searchParams.set('manage', '1')
      location.assign(url)
      return
    }
    // In place on the launcher: the panel works on this row's project, named first (no page default since round 5).
    ;(await import('./project/storage')).manageOnPage(p.id)
    const manager = await import('./project/panel')
    await manager.openProject(false)
  }
  return card
}
/** The card of a package that is left out. What its files say goes in as text, never as markup. */
function brokenRow(p: Broken) {
  const card = (document.querySelector<HTMLTemplateElement>('#broken-card')!.content.cloneNode(true) as DocumentFragment).querySelector('article')!
  card.dataset.broken = p.id
  const title = card.querySelector('h2')!
  title.textContent = title.title = p.name
  const why = card.querySelector<HTMLElement>('[data-why]')!
  const words = brokenWords(p.reason)
  why.textContent = words ?? p.reason
  if (!words) why.lang = 'en'
  card.querySelector('[data-repair]')!.textContent = t('Repair {file}, then start the Studio again.', { file: p.file })
  return card
}
/** The names on the page: a new project may not take one, or its card could not be told from the other's. */
let names: string[] = []
const plain = (name: string) => name.trim().normalize('NFC').toLocaleLowerCase('vi')
/** All cards, the last opened first, then the broken ones; the one the address means stands before all. One main button on
 *  the page: open the last project, or make the first one. */
function show(projects: Row[]) {
  names = [...projects.filter((p) => !p.of), ...broken].map((p) => plain(p.name))
  const cards = projects
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (opened[b.p.id] ?? 0) - (opened[a.p.id] ?? 0) || a.i - b.i)
    .map(({ p }) => row(p))
  list.replaceChildren(...(asked ? [brokenRow(asked)] : []), ...cards, ...broken.filter((p) => p !== asked).map(brokenRow))
  const open = cards[0]?.querySelector('a')
  if (open) open.dataset.main = 'true'
  submit.dataset.main = String(!open)
}
const form = document.querySelector<HTMLFormElement>('#create-project')!
const nameField = form.querySelector('input')!
const submit = form.querySelector('button')!
/** What is wrong with the new project, said under its name; '' for nothing. */
const problem = form.querySelector<HTMLElement>('#create-problem')!
function say(text: string) {
  problem.textContent = text
  problem.hidden = !text
  nameField.setAttribute('aria-invalid', String(!!text))
}
nameField.oninput = () => say('')
document.title = t('Projects') + ' · AAA Studio'
// A hosted Studio with accounts has a page about the person's own (apps/host/people.ts); its server marks this one.
const { account } = document.documentElement.dataset
if (account) {
  const link = document.createElement('a')
  link.href = account
  link.textContent = t('Account')
  link.className =
    'inline-flex h-8 items-center rounded-pill bg-inset px-4 text-sm font-medium whitespace-nowrap text-fg no-underline max-[480px]:px-3 hover:bg-hover focus-visible:outline-2 focus-visible:outline-focus'
  document.querySelector('header')!.append(link)
}
show(installed)
if (asked) message.textContent = t('The project {name} cannot open. Its card says why, and which file to repair.', { name: asked.name })
else if (params.has('project')) message.textContent = t('That project is not here. Choose one from the list.')
else if (!installed.length) message.textContent = t('Create an empty project to start.')
const headers = { 'X-Studio': '1', 'Content-Type': 'application/json' }
async function directory(name?: string) {
  const response = await fetch('/__studio/projects', {
    headers,
    method: name ? 'POST' : 'GET',
    cache: 'no-store',
    body: name ? JSON.stringify({ name }) : undefined,
  })
  const answer = await response.json()
  if (!response.ok) throw Error(answer.code)
  return answer
}
directory()
  .then((projects: Row[]) => {
    if (projects.length) show([...installed, ...projects.map((p) => ({ ...p, entry: '/editor.html' }))])
  })
  .catch((error) => {
    message.textContent = projectErrorWords(error, t('The project store does not answer yet.'))
  })
form.onsubmit = async (event) => {
  event.preventDefault()
  const name = nameField.value.trim()
  if (!name || submit.disabled) return
  if (names.includes(plain(name))) {
    say(t('There is already a project named “{name}”. Give this one another name.', { name }))
    nameField.select()
    return
  }
  say('')
  submit.disabled = true
  try {
    const { id } = await directory(name)
    location.assign('/editor.html?project=' + encodeURIComponent(id))
  } catch (error) {
    say(projectErrorWords(error, t('The project was not created. Check the project store and try again.')))
    submit.disabled = false
  }
}
