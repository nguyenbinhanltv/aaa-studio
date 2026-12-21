import { setProjectLevels } from '../../../packages/audio/combatAudioEngine'
import { activeProject, projectKey } from './storage'

export type Model = { id: string; label: string; rev: number }
export type Workspace = {
  note: string
  labels: Record<string, string>
  removed: string[]
  cues: Record<string, number>
  presets: string
  shaders: string
  prism: string
  view: string
  models: Model[]
}
export type DocumentState = { project: string; revision: number; state: Workspace; backups: number[] }
type Api = {
  ready: Promise<unknown>
  characters: { open: (f: File) => Promise<unknown> }
  snapshot: () => unknown
  restore: (data: unknown) => Promise<unknown>
}
export function studio() {
  return (window as unknown as { __studio?: Api }).__studio
}
export async function request<T = DocumentState>(body?: unknown): Promise<T> {
  const response = await fetch(`/__studio/projects/${activeProject()}/editor`, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    redirect: 'error',
    headers: { 'X-Studio': '1', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30000),
  })
  const result = await response.json()
  if (!response.ok) throw Error(result.code)
  return result
}
let current: DocumentState | undefined
const stores = {
  presets: projectKey('skillPresets'),
  shaders: projectKey('shaderPresets'),
  prism: projectKey('prismPresets'),
} as const
function applyPresets(state: Workspace) {
  for (const [field, key] of Object.entries(stores)) {
    const value = state[field as keyof typeof stores]
    if (value) localStorage.setItem(key, value)
    else localStorage.removeItem(key)
  }
}
export function capturePresets(state: Workspace) {
  for (const [field, key] of Object.entries(stores))
    state[field as keyof typeof stores] = localStorage.getItem(key) ?? ''
}
let inFlight: Promise<DocumentState> | undefined
export const lastSaved = () => current
export function accept(doc: DocumentState) {
  if (doc.project !== activeProject()) throw Error('WRONG_PROJECT')
  current = doc
  setProjectLevels(doc.state.cues)
  // Presets are scoped to this project. The key for global audio preferences stays unchanged.
  if (doc.revision > 0 && studio()) applyPresets(doc.state)
  return doc
}
export function connect() {
  if (current) return Promise.resolve(current)
  return (inFlight ??= request()
    .then(accept)
    .finally(() => {
      inFlight = undefined
    }))
}
export function capture(state: Workspace) {
  const api = studio()
  if (api) {
    capturePresets(state)
    state.view = JSON.stringify(api.snapshot())
  }
}
export async function showModel(item: Model) {
  const api = studio()
  if (!api) throw Error('NO_STUDIO')
  const res = await request<{ base64: string }>({ action: 'model', id: item.id })
  const bytes = Uint8Array.from(atob(res.base64), (c) => c.charCodeAt(0))
  await api.characters.open(
    new File([bytes], item.label.replace(/\.glb$/i, '') + '.glb', { type: 'model/gltf-binary' }),
  )
}
export async function resumeProject() {
  const saved = await connect()
  const api = studio()
  if (!api) return
  await api.ready
  const q = initialQuery
  const model = saved.state.models.find((m) => m.id === q.get('model'))
  if (model) await showModel(model)
  else if (saved.state.view && [...q.keys()].every((k) => k === 'project'))
    await api.restore(JSON.parse(saved.state.view))
}
const initialQuery = new URLSearchParams(location.search)
