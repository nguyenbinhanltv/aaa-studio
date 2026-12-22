import { DatabaseSync } from 'node:sqlite'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { guardPath, home, Store, Fault } from './db.ts'
import { port } from './client.ts'
import { register } from './catalog.ts'

// Only projects explicitly created in this editor are discoverable. Game profiles and
// folders copied into AAA_HOME do not grant access through the local browser bridge.
// `models` is how many models the saved workspace holds, for the project page's card; 0 before the first save.
export function listProjects() {
  const file = guardPath(join(home(), 'studio.sqlite'))
  if (!existsSync(file)) return []
  const db = new DatabaseSync(file, { readOnly: true })
  try {
    if (!db.prepare("select 1 from sqlite_master where type='table' and name='editor_projects'").get())
      return []
    const saved = db.prepare(
      `select f.hash from assets a join version_files f on f.project=a.project and f.asset=a.asset and f.rev=a.head
       where a.project=? and a.asset='studio-editor' and f.name='workspace.json'`,
    )
    return db
      .prepare('select project as id, name from editor_projects order by rowid')
      .all()
      .map((p) => {
        const project = String(p.id)
        return { id: project, name: String(p.name), models: countModels(project, saved.get(project)?.hash) }
      })
  } finally {
    db.close()
  }
}

function countModels(project: string, hash: unknown) {
  if (typeof hash !== 'string' || !/^[a-f0-9]{64}$/.test(hash)) return 0
  try {
    const file = guardPath(join(home(), 'projects', project, 'objects', hash))
    return (JSON.parse(readFileSync(file, 'utf8')).models?.length as number) || 0
  } catch {
    return 0 // the list must open even when a file of one project is damaged
  }
}

export const projectKeyFile = (root: string) => guardPath(join(root, 'sessions', 'create.key'))
const projectInput = z.object({ name: z.string().trim().min(1).max(80) }).strict()
export function insertProject(s: Store, input: unknown) {
  const { name } = projectInput.parse(input)
  const id = 'local-' + randomUUID()
  return s.tx(() => {
    register(s, id, { projectId: id, sdk: 1, profile: 'generic' }, { projectId: id, schema: 1 })
    s.run('insert into editor_projects(project,name) values(?,?)', id, name)
    return { id, name }
  })
}
export async function createProject(input: unknown) {
  const data = projectInput.parse(input)
  let s: Store
  try {
    s = new Store()
  } catch (error) {
    if (!(error instanceof Fault) || error.message !== 'WRITER_BUSY') throw error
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
  try {
    return insertProject(s, data)
  } finally {
    s.close()
  }
}
