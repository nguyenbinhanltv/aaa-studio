import { DatabaseSync } from 'node:sqlite'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { guardPath, home, Store } from './db.ts'
import { register } from './catalog.ts'

// Only projects explicitly created in this editor are discoverable. Game profiles and
// folders copied into AAA_HOME do not grant access through the local browser bridge.
export function listProjects() {
  const file = guardPath(join(home(), 'studio.sqlite'))
  if (!existsSync(file)) return []
  const db = new DatabaseSync(file, {readOnly: true})
  try {
    if (!db.prepare("select 1 from sqlite_master where type='table' and name='editor_projects'").get()) return []
    return db.prepare('select project as id, name from editor_projects order by rowid').all()
  } finally {
    db.close()
  }
}

export function createProject(input: unknown) {
  const { name } = z.object({ name: z.string().trim().min(1).max(80) }).strict().parse(input)
  const id = 'local-' + randomUUID()
  const s = new Store()
  try {
    return s.tx(() => {
      register(s, id, { projectId: id, sdk: 1, profile: 'generic' }, { projectId: id, schema: 1 })
      s.run('insert into editor_projects(project,name) values(?,?)', id, name)
      return { id, name }
    })
  } finally {
    s.close()
  }
}
