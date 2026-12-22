import { resources } from './installed'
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
export type DocumentState = {
  project: string
  revision: number
  state: Workspace
  modelHashes?: Record<string, string>
  backups: number[]
  /** When each backup was made (ms), in the same order; an older local API leaves it out. */
  backupTimes?: number[]
}
type Api = {
  ready: Promise<unknown>
  choose: (id: string) => Promise<unknown>
  characters: { show?: (model: Model) => Promise<boolean>; open: (f: File) => Promise<unknown> }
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
  if (studio()) void resources().then(r => { if (doc===current) r.levels?.(doc.state.cues) })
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
export async function modelBytes(id: string) {
  const res = await request<{ base64: string }>({ action: 'model', id })
  return Uint8Array.from(atob(res.base64), (c) => c.charCodeAt(0))
}
export async function pinnedModel(pin: { sha256: string; file: string; legacyLabel: string }) {
  const { modelHashes, state } = await connect()
  // Older editor servers only send labels. These are hints, never proof of identity.
  const model = state.models.find((m) =>
    modelHashes ? modelHashes[m.id] === pin.sha256 : [pin.file, pin.legacyLabel].includes(m.label),
  )
  if (!model) throw Error('NOT_FOUND')
  const bytes = await modelBytes(model.id)
  // Another editor can replace the file between the two reads.
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const hex = Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join('')
  if (hex !== pin.sha256) throw Error('STALE_BASE')
  return bytes.buffer
}
export async function showModel(item: Model) {
  const api = studio()
  if (!api) throw Error('NO_STUDIO')
  if (api.characters.show && await api.characters.show(item)) return
  const hash = current?.modelHashes?.[item.id]
  const pin = hash && (await resources()).pins[hash]
  if (pin) {
    await api.choose(pin)
    return
  }
  const bytes = await modelBytes(item.id)
  await api.characters.open(
    new File([bytes], item.label.replace(/\.(glb|vrm)$/i, '') + '.glb', { type: 'model/gltf-binary' }),
  )
}
export async function resumeProject() {
  const saved = await connect()
  const api = studio()
  if (!api) return
  const loaded = await resources()
  if (saved!==current) return
  loaded.levels?.(saved.state.cues)
  const q = initialQuery
  const model = saved.state.models.find((m) => m.id === q.get('model'))
  if (model) await showModel(model)
  else if (saved.state.view && [...q.keys()].every((k) => k === 'project'))
    await api.restore(JSON.parse(saved.state.view))
}
const initialQuery = new URLSearchParams(location.search)
