import {
  emptyResources,
  type Integration,
  type Project,
  type ProjectResources,
} from '../../../packages/project-api'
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
export async function localProjects(): Promise<Project[]> {
  const response = await fetch('/__studio/projects', { headers: { 'X-Studio': '1' }, cache: 'no-store' })
  if (!response.ok) throw Error('PROJECT_LIST')
  return (await response.json()).map((p: Project) => ({ ...p, entry: '/editor.html', capabilities: ['avatar'] }))
}
/** A project made in the Studio, by its id: data only (its saved models, notes and characters of Xưởng nhân vật), no
 *  code. Undefined when the local store has none by that id. */
export async function localProject(id: string): Promise<Project | undefined> {
  const list = await localProjects().catch((cause) => {
    throw Error('Chưa kết nối được kho dự án trên máy. Kiểm tra dịch vụ local rồi tải lại.', { cause })
  })
  return list.find((p) => p.id === id)
}
