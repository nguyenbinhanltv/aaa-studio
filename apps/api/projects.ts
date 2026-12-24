import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { Fault, objectOf, type Tx } from './db.ts'
import { guardPath, home, peek, withStore } from './local.ts'
import { port } from './client.ts'
import { register } from './catalog.ts'
import { localProjectsAt } from './registry.ts'

/** The projects made in the Studio, in the order they were made. */
export const madeHere = async (s: Tx) =>
  (await s.all('select project as id, name from editor_projects order by rowid')).map((r) => ({ id: String(r.id), name: String(r.name) }))

// Only projects explicitly created in this editor are discoverable. Game profiles and
// folders copied into AAA_HOME do not grant access through the local browser bridge.
// `models` is how many models the saved workspace holds, for the project page's card; 0 before the first save.
export async function listProjects() {
  const root = home()
  if (!localProjectsAt(guardPath(join(root, 'studio.sqlite'))).length) return []
  return peek(root, listed)
}
/** The same of a store that is open. */
export async function listed(s: Tx) {
  const rows = []
  for (const p of await madeHere(s)) {
    const saved = await s.get(
      `select f.hash from assets a join version_files f on f.project=a.project and f.asset=a.asset and f.rev=a.head
         where a.project=? and a.asset='studio-editor' and f.name='workspace.json'`,
      p.id,
    )
    rows.push({ ...p, models: await countModels(s, p.id, saved?.hash) })
  }
  return rows
}

async function countModels(s: Tx, project: string, hash: unknown) {
  if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) return 0
  try {
    return (JSON.parse((await s.files.get(objectOf(project, hash))).toString()).models?.length as number) || 0
  } catch {
    return 0 // the list must open even when a file of one project is damaged
  }
}

export const projectKeyFile = (root: string) => guardPath(join(root, 'sessions', 'create.key'))
export const projectInput = z.object({ name: z.string().trim().min(1).max(80) }).strict()
export const newProjectId = () => 'local-' + randomUUID()
/** `id`: of one whose files are here before it is (delivery.ts). */
export async function insertProject(s: Tx, input: unknown, id = newProjectId()) {
  const { name } = projectInput.parse(input)
  return s.tx(async (t) => {
    await register(t, id)
    await t.run('insert into editor_projects(project,name) values(?,?)', id, name)
    return { id, name }
  })
}
export async function createProject(input: unknown) {
  const data = projectInput.parse(input)
  try {
    return await withStore((s) => insertProject(s, data))
  } catch (error) {
    if (!(error instanceof Fault) || error.message !== 'WRITER_BUSY') throw error
  }
  const key = readFileSync(projectKeyFile(home()), 'utf8')
  const response = await fetch('http://127.0.0.1:' + port() + '/studio-api/v1/editor-projects', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    body: JSON.stringify(data),
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  })
  if (!response.ok) throw Error('PROJECT_CREATE_FAILED')
  return z
    .object({ id: z.string().regex(/^local-[a-f0-9-]{36}$/), name: z.string() })
    .parse(await response.json())
}
