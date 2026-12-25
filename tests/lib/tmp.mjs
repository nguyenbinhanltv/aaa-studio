// macOS keeps its temporary folder under /var, a symlink to /private/var, and the local store refuses a path with a
// symlink in it (guardPath in apps/api/local.ts, UNSAFE_PATH). Import this before os.tmpdir() is read: it names the real
// folder in TMPDIR for this process and the ones it starts. Other systems keep their setting.
import './vietnamese.mjs'
import { mkdtempDisposableSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

if (process.platform === 'darwin') process.env.TMPDIR = realpathSync(tmpdir())

const made = []
/** A folder that goes when the program ends, however it ends short of a kill: process.exit() skips what "using" would do.
 *  AAA_KEEP_TMP=1 leaves the folders for a look, and says where they are. */
export function temporary(prefix) {
  if (!made.length) process.once('exit', clear)
  made.push(mkdtempDisposableSync(join(tmpdir(), prefix)))
  return made.at(-1)
}
function clear() {
  for (const { path } of made) {
    if (process.env.AAA_KEEP_TMP) console.error('kept ' + path)
    else
      try {
        rmSync(path, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
      } catch {} // something still writes into it
  }
}
