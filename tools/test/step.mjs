// One step of the test gate (tools/test/suite.sh): run a command, time it, and stop its whole process tree when it
// runs past its time limit, so a hung test cannot hold a test slot or leave browsers behind.
//   node tools/test/step.mjs [--timeout <s>] [--record <file>] -- <command> [args...]
// --timeout: seconds of run time (0 or none: no limit). The time waited for a test slot is not counted: queued.sh
// takes the slot before it starts this script. On time out the step exits 124 and says so on stderr.
// --record: a JSON file written at the end: {"ms": run time, "code": exit code, "timedOut": true|false}.
// Output goes straight through. Ctrl+C or a kill of this script stops the tree too.
import { spawn, spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const argv = process.argv.slice(2)
const dash = argv.indexOf('--')
if (dash < 0 || dash === argv.length - 1) {
  console.error('usage: node tools/test/step.mjs [--timeout <s>] [--record <file>] -- <command> [args...]')
  process.exit(2)
}
const opts = argv.slice(0, dash)
const [cmd, ...args] = argv.slice(dash + 1)
const opt = (name) => {
  const i = opts.indexOf(name)
  return i < 0 ? undefined : opts[i + 1]
}
const timeoutS = Number(opt('--timeout') ?? 0)
const record = opt('--record')
const win = process.platform === 'win32'

// Windows runs npx and other .cmd files only through the shell, so the command line is joined and quoted for cmd.exe.
const quote = (a) => (/^[\w./:=@%+,-]+$/.test(a) ? a : '"' + a.replace(/"/g, '\\"') + '"')
const child = win
  ? spawn([cmd, ...args].map(quote).join(' '), { stdio: 'inherit', shell: true, windowsHide: true })
  : spawn(cmd, args, { stdio: 'inherit', detached: true })
const start = performance.now()
let timedOut = false
let done = false

function killTree() {
  if (done || child.pid === undefined) return
  if (win) spawnSync('taskkill', ['/T', '/F', '/PID', String(child.pid)], { stdio: 'ignore', windowsHide: true })
  else {
    // The step's process group, and every descendant by parent: Playwright starts Chrome in a group of its own.
    const rows = (spawnSync('ps', ['-Ao', 'pid=,ppid='], { encoding: 'utf8' }).stdout ?? '').trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number))
    const tree = [child.pid]
    for (const pid of tree) for (const [p, parent] of rows) if (parent === pid) tree.push(p)
    for (const pid of [-child.pid, ...tree]) {
      try {
        process.kill(pid, 'SIGKILL')
      } catch {}
    }
  }
}

const timer =
  timeoutS > 0
    ? setTimeout(() => {
        timedOut = true
        console.error(`step.mjs: timed out after ${timeoutS} s, stopping the process tree: ${cmd} ${args.join(' ')}`)
        killTree()
      }, timeoutS * 1000)
    : null

for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => {
    killTree()
    process.exit(130)
  })
}

function finish(code) {
  if (done) return
  done = true
  if (timer) clearTimeout(timer)
  const ms = Math.round(performance.now() - start)
  const exit = timedOut ? 124 : code
  if (record) writeFileSync(record, JSON.stringify({ ms, code: exit, timedOut }))
  process.exit(exit)
}
child.on('error', (e) => {
  console.error(`step.mjs: could not start ${cmd}: ${e.message}`)
  finish(127)
})
child.on('exit', (code, signal) => finish(code ?? (signal ? 128 : 1)))
