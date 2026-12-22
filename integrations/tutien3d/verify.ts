// The pilot (demo.ts), then the game's own check of the restored store: node tools/connector-host.ts tutien3d --verify
import { join } from 'node:path'
import type { PilotBackend } from '../../tools/connector-host.ts'
import { demo, gameTask } from './demo.ts'

export async function verify(api: PilotBackend) {
  const dir = await demo(api)
  gameTask('local-check', join(dir, 'restore', 'projects', 'tutien3d'), dir)
  console.log('Verified', dir)
}
if (import.meta.main) {
  console.error('The pilot runs through the backend: node tools/connector-host.ts tutien3d --verify')
  process.exit(2)
}
