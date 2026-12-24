// macOS keeps its temporary folder under /var, a symlink to /private/var, and the local store refuses a path with a
// symlink in it (guardPath in apps/api/local.ts, UNSAFE_PATH). Import this before os.tmpdir() is read: it names the real
// folder in TMPDIR for this process and the ones it starts. Other systems keep their setting.
import './vietnamese.mjs'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

if (process.platform === 'darwin') process.env.TMPDIR = realpathSync(tmpdir())

const made = []
/** A new temporary folder, gone when this process ends, however it ends short of a kill: also after process.exit(), which
 *  skips `using` and what stands after it. AAA_KEEP_TMP=1 leaves the folders for a look, and says where they are. */
export function tempDir(prefix) {
  if (!made.length) process.once('exit', clear)
  made.push(mkdtempSync(join(tmpdir(), prefix)))
  return made.at(-1)
}
function clear() {
  for (const dir of made) {
    if (process.env.AAA_KEEP_TMP) console.error('kept ' + dir)
    else
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
      } catch (e) {
        console.error(`${dir} stays: ${e.message}`) // Windows, while a program that is ending still holds a file
      }
  }
}
