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
  return (await response.json()).map((p: Project) => ({ ...p, entry: '/editor.html' }))
}
