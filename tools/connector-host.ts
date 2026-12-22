// The one documented surface of the local backend that an optional connector (integrations/<id>/) may use, so a
// connector never imports apps/api itself (tools/test/project-boundary.mjs, rule project-to-app):
//   Validation    the helpers apps/api/release.ts hands a connector's validate() (type only; apps/api/packages.ts)
//   pilotBackend  the store operations a connector's pilot runs on a test store, passed to it as an argument
// and the command that runs that pilot (docs/operations/local.md):
//   node tools/connector-host.ts <id>            integrations/<id>/demo.ts demo(pilotBackend): a new test store, two
//                                                revisions, a job, review, release, backup and restore; prints the run
//   node tools/connector-host.ts <id> --verify   integrations/<id>/verify.ts verify(pilotBackend): the same, then the
//                                                connector's own check of the restored store
// The connector is code checked into this repository; <id> must name a folder of integrations/ (never AAA_HOME data).
import { existsSync } from 'node:fs'
import { Store, home, hash } from '../apps/api/db.ts'
import { init } from '../apps/api/server.ts'
import { loadRevision } from '../apps/api/catalog.ts'
import { decide, prepare, publish } from '../apps/api/release.ts'
import { snapshot, restore, verifyStore } from '../apps/api/backup.ts'
import { submit, claim, attempt } from '../apps/api/jobs.ts'

export type { Validation } from '../apps/api/packages.ts'

export const pilotBackend = { Store, home, hash, init, loadRevision, decide, prepare, publish, snapshot, restore, verifyStore, submit, claim, attempt }
export type PilotBackend = typeof pilotBackend

if (import.meta.main) {
  const [id, mode] = process.argv.slice(2)
  const step = mode === '--verify' ? 'verify' : 'demo'
  const file = new URL(`../integrations/${id}/${step}.ts`, import.meta.url)
  if (!id || !/^[a-z0-9][a-z0-9-]*$/.test(id) || (mode !== undefined && mode !== '--verify') || !existsSync(file)) {
    console.error(`usage: node tools/connector-host.ts <id> [--verify]   (integrations/<id>/${step}.ts must exist)`)
    process.exit(2)
  }
  const run = (await import(file.href))[step] as (api: PilotBackend) => Promise<unknown>
  await run(pilotBackend)
}
