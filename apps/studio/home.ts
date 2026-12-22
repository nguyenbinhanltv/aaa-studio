import './styles/home.css'
import type { Project } from '../../packages/project-api'
import { nextTheme, onTheme, THEME_NAMES, themeSetting } from './ui/theme'

// The interface theme (UX2). This page loads without the kit, so its button is its own.
const theme = document.querySelector<HTMLButtonElement>('#home-theme')!
const showTheme = () => {
  theme.textContent = 'Giao diện: ' + THEME_NAMES[themeSetting()]
}
theme.onclick = () => void nextTheme()
onTheme(showTheme)
showTheme()

const installed: Project[] = import.meta.env.STUDIO_PACKAGES
const message = document.querySelector<HTMLElement>('#home-hint')!
const template = document.querySelector<HTMLElement>('.project-row')!
const params = new URLSearchParams(location.search)
const list = document.querySelector('#project-list')!
template.remove()
function row(p: Project) {
  const card = template.cloneNode(true) as HTMLElement
  const launch = card.querySelector('a')!
  const manage = card.querySelector('button')!
  card.querySelector('h2')!.textContent = p.name
  card.querySelector('small')!.textContent = p.id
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
  card.hidden = false
  list.append(card)
}
installed.forEach(row)
if (params.has('project')) message.textContent = 'Không tìm thấy dự án trên máy. Chọn một dự án có sẵn.'
else if (!installed.length) message.textContent = 'Tạo một dự án trống để bắt đầu.'
const form = document.querySelector<HTMLFormElement>('#create-project')!
const nameField = form.querySelector('input')!
const submit = form.querySelector('button')!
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
  .then((projects) => {
    for (const p of projects) row({ ...p, entry: '/editor.html' })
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
