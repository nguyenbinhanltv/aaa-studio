// macOS keeps its temporary folder under /var, a symlink to /private/var, and the local store refuses a path with a
// symlink in it (guardPath in apps/api/local.ts, UNSAFE_PATH). Import this before os.tmpdir() is read: it names the real
// folder in TMPDIR for this process and the ones it starts. Other systems keep their setting.
import './vietnamese.mjs'
import { mkdtempDisposableSync, realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

if (process.platform === 'darwin') process.env.TMPDIR = realpathSync(tmpdir())

/** A folder that goes when the program ends, however it ends: process.exit() skips what "using" would do. */
export function temporary(prefix) {
  const dir = mkdtempDisposableSync(join(tmpdir(), prefix))
  process.once('exit', () => {
    try {
      dir.remove()
    } catch {} // something still writes into it
  })
  return dir
}
