// Server-side view of the project registry (registry.ts). Only checked-in manifests under the repository are trusted.
// AAA_HOME can supply data but never executable modules.
import type { Tx } from './db.ts'
import { backendProjects, repoPackages, resolveProject, type Context } from './registry.ts'
import { listProjects, madeHere } from './projects.ts'

/** The registry's context for this process: the repository's packages, this machine's local projects, its env. */
export async function context(s?: Tx): Promise<Context> {
  const locals = await (s ? madeHere(s) : listProjects())
  return { scan: repoPackages(), locals: () => locals, env: process.env }
}
/** The original single-project package, for callers of the first API only. */
export const legacyProject = () => repoPackages().packages.find((p) => p.legacy)?.id
/** Has a Studio working document: an installed package or a project made in this editor. */
export async function editableProject(s: Tx, p: string) {
  return repoPackages().packages.some((x) => x.id === p) || !!(await s.get('select 1 from editor_projects where project=?', p))
}
/** The projects the local API opens sessions for (registry.ts backendProjects). */
export const authorizedProjects = async (s?: Tx) => backendProjects(await context(s))
export const projectInfo = async (p: string, s?: Tx) => resolveProject(p, await context(s))
