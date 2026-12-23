// The store the Studio's routes open when nobody says otherwise: this computer's, in AAA_HOME (apps/api/home.ts).
//
// The store's code is imported at run time by file URL, from the folder the server runs in (the repo's root, or the hosted
// server's): Vite does not bundle it into its config, Node runs its .ts itself, and a clone without the store's packages
// still builds.
import type { IncomingMessage } from 'node:http'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Home, HomeOf } from '../apps/api/home.ts'
import { notesStore } from '../apps/api/notes.ts'

export const api = (name: string) => import(pathToFileURL(resolve('apps/api', name)).href)

const here: Home = {
  projects: async () => (await api('projects.ts')).listProjects(),
  create: async (input) => (await api('projects.ts')).createProject(input),
  editor: async (input, project, by) => (await api('editor.ts')).localEditor(input, project, by),
  model: async (project, id, rev) => (await api('editor.ts')).localModel(project, id, rev),
  files: async () => (await api('local.ts')).localFiles(),
  notes: (project, legacy) => notesStore(project, legacy),
  workshop: async (req, res, at) => (await api('avatar/studio.mjs')).serveStudio(req, res, at),
}
export const thisComputer = (() => here) satisfies HomeOf as (req?: IncomingMessage) => Home
