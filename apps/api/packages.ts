// Server-side view of the project registry (registry.ts). Only checked-in manifests under the repository are trusted.
// AAA_HOME can supply data but never executable modules.
import type { Store } from './db.ts'
import { backendProjects, repoPackages, resolveProject, type Context } from './registry.ts'
import { listProjects } from './projects.ts'

/** The registry's context for this process: the repository's packages, this machine's local projects, its env. */
export const context = (s?: Store): Context => ({
  scan: repoPackages(),
  locals: () =>
    s
      ? s.all('select project as id, name from editor_projects order by rowid').map((r) => ({ id: r.id, name: r.name }))
      : (listProjects() as { id: string; name: string }[]),
  env: process.env,
})
/** The original single-project package, for callers of the first API only. */
export const legacyProject = () => repoPackages().packages.find((p) => p.legacy)?.id
/** Has a Studio working document: an installed package or a project made in this editor. */
export function editableProject(s: Store, p: string) {
  return repoPackages().packages.some((x) => x.id === p) || !!s.get('select 1 from editor_projects where project=?', p)
}
/** The projects the local API opens sessions for (registry.ts backendProjects). */
export const authorizedProjects = (s?: Store) => backendProjects(context(s))
export const projectInfo = (p: string, s?: Store) => resolveProject(p, context(s))
