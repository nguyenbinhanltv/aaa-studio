import {
  emptyResources,
  type Capability,
  type Integration,
  type Project,
  type ProjectResources,
} from '../../../packages/project-api'
import { t } from '../lang'
import { markShared, type SharedRow } from './shared'
import { activeProject } from './storage'

const loaders: Record<string, () => Promise<Integration>> = {/* package loaders */}
export function integration(id: string) {
  return Object.hasOwn(loaders, id) ? loaders[id]() : undefined
}
let pending: Promise<ProjectResources> | undefined
export function resources() {
  return (pending ??=
    integration(activeProject())?.then((p) => p.resources()) ?? Promise.resolve(emptyResources()))
}
/** The effect library is the Studio's own, and in the build when an installed package uses it (vite.config.ts). */
const library = (import.meta.env.STUDIO_PACKAGES as Project[]).some((p) => p.capabilities?.includes('vfx-library'))
/** What the Studio lends a project made in it, which brings no code. For somebody who only looks the library shows the effects placed
 *  there and does not open (capabilities.ts). */
const lent = (may: SharedRow['may']): Capability[] => [...(may === 'look' ? [] : ['avatar' as const]), ...(library ? ['vfx-library' as const] : [])]
export async function localProjects(): Promise<(Project & SharedRow)[]> {
  const response = await fetch('/__studio/projects', { headers: { 'X-Studio': '1' }, cache: 'no-store' })
  if (!response.ok) throw Error('PROJECT_LIST')
  return (await response.json()).map((p: Project & SharedRow) => ({ ...p, entry: '/editor.html', capabilities: lent(p.may) }))
}
/** The project this page opens, made in the Studio, by its id: data only (its saved models, notes and characters of Xưởng nhân vật), no
 *  code. Undefined when the local store has none by that id. */
export async function localProject(id: string): Promise<Project | undefined> {
  const list = await localProjects().catch((cause) => {
    throw Error(t('The projects cannot be read. Check the service that runs the store, then reload.'), { cause })
  })
  const found = list.find((p) => p.id === id)
  if (found) markShared(found)
  return found
}
