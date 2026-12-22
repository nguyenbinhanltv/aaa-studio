import './styles/home.css'
import type { Project } from '../../packages/project-api'
import { nextTheme, onTheme, THEME_NAMES, themeSetting } from './ui/theme'
import { lastOpened, whenOpened } from './project/opened'

// The project page (UX6): a card per project, the last opened one first, and the card that makes a new one. It loads
// nothing of the Studio; the panel Tài nguyên comes when it is asked for.
// The interface theme (UX2). This page loads without the kit, so its button is its own.
const theme = document.querySelector<HTMLButtonElement>('#home-theme')!
const showTheme = () => {
  theme.textContent = 'Giao diện: ' + THEME_NAMES[themeSetting()]
}
theme.onclick = () => void nextTheme()
onTheme(showTheme)
showTheme()

type Row = Project & { models?: number }
const installed: Project[] = import.meta.env.STUDIO_PACKAGES
const message = document.querySelector<HTMLElement>('#home-hint')!
const template = document.querySelector<HTMLTemplateElement>('#project-card')!
const params = new URLSearchParams(location.search)
const list = document.querySelector('#project-list')!
const opened = lastOpened()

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
  const count = p.assets === undefined ? (p.models ? p.models + ' model' : 'Chưa có model') : p.assets + ' tài nguyên'
  const at = opened[p.id]
  card.querySelector('[data-about]')!.textContent = count + ' · ' + (at ? 'Mở ' + whenOpened(at) : 'Chưa mở trên trình duyệt này')
  launch.setAttribute('aria-label', 'Mở dự án ' + p.name)
  manage.setAttribute('aria-label', 'Tài nguyên của ' + p.name)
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
/** All cards, the last opened first; one main button on the page: open that project, or make the first one. */
function show(projects: Row[]) {
  const cards = projects
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (opened[b.p.id] ?? 0) - (opened[a.p.id] ?? 0) || a.i - b.i)
    .map(({ p }) => row(p))
  list.replaceChildren(...cards)
  const open = cards[0]?.querySelector('a')
  if (open) open.dataset.main = 'true'
  submit.dataset.main = String(!open)
}
const form = document.querySelector<HTMLFormElement>('#create-project')!
const nameField = form.querySelector('input')!
const submit = form.querySelector('button')!
show(installed)
if (params.has('project')) message.textContent = 'Không tìm thấy dự án trên máy. Chọn một dự án có sẵn.'
else if (!installed.length) message.textContent = 'Tạo một dự án trống để bắt đầu.'
const headers = { 'X-Studio': '1', 'Content-Type': 'application/json' }
async function directory(name?: string) {
  const response = await fetch('/__studio/projects', {
    headers,
    method: name ? 'POST' : 'GET',
    cache: 'no-store',
    body: name ? JSON.stringify({ name }) : undefined,
  })
  if (!response.ok) throw Error('PROJECT_DIRECTORY')
  return response.json()
}
directory()
  .then((projects: Row[]) => {
    if (projects.length) show([...installed, ...projects.map((p) => ({ ...p, entry: '/editor.html' }))])
  })
  .catch(() => {
    message.textContent = 'Chưa kết nối được kho dự án trên máy.'
  })
form.onsubmit = async (event) => {
  event.preventDefault()
  if (!nameField.value.trim() || submit.disabled) return
  submit.disabled = true
  try {
    const { id } = await directory(nameField.value.trim())
    location.assign('/editor.html?project=' + encodeURIComponent(id))
  } catch {
    message.textContent = 'Chưa tạo được dự án. Kiểm tra kho trên máy rồi thử lại.'
    submit.disabled = false
  }
}
