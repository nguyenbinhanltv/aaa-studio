// macOS keeps its temporary folder under /var, a symlink to /private/var, and the local store refuses a path with a
// symlink in it (guardPath in apps/api/local.ts, UNSAFE_PATH). Import this before os.tmpdir() is read: it names the real
// folder in TMPDIR for this process and the ones it starts. Other systems keep their setting.
import './vietnamese.mjs'
import { realpathSync } from 'node:fs'
import { tmpdir } from 'node:os'

if (process.platform === 'darwin') process.env.TMPDIR = realpathSync(tmpdir())
