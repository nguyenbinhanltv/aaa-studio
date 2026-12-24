// A program of this folder that the user's Mac runs once a day: at ten, at sign-in, or when it wakes after that. The job has a
// copy of the program with everything it needs in one file, so it does not depend on this folder or its branch.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'

/** label: its name for macOS; file: the program; dir: where the copy of it and its log.txt go; env: what it is started with. */
export function dailyJob({ label, file, dir, env = {}, args = [] }) {
  const plist = join(homedir(), 'Library', 'LaunchAgents', label + '.plist'), agent = join(dir, file.split(/[\\/]/).at(-1))
  const launchctl = (...a) => execFileSync('launchctl', a, { stdio: 'pipe' }), here = () => `gui/${process.getuid()}/${label}`
  const loaded = () => {
    try {
      return Boolean(launchctl('print', here()))
    } catch {
      return false
    }
  }
  /** Where PATH has a program; for Node the address that survives an update, not the version's own folder. */
  const inPath = (name, same) =>
    process.env.PATH.split(delimiter).map((d) => join(d, name)).find((f) => existsSync(f) && (!same || realpathSync(f) === realpathSync(same)))
  function uninstall() {
    if (loaded()) launchctl('bootout', here())
    rmSync(plist, { force: true })
    rmSync(agent, { force: true })
  }
  async function install() {
    if (process.platform !== 'darwin') throw Error('the daily job is for macOS; elsewhere let the system run this file once a day')
    const { build } = await import('esbuild') // here only: the copy that runs every day does without
    const kubectl = inPath('kubectl') ?? (() => { throw Error('no kubectl in PATH') })()
    const node = inPath('node', process.execPath) ?? process.execPath
    mkdirSync(dir, { recursive: true, mode: 0o700 })
    await build({ entryPoints: [file], bundle: true, platform: 'node', format: 'esm', target: 'node24', outfile: agent + '.new.mjs', external: ['esbuild'], logLevel: 'warning' })
    uninstall()
    renameSync(agent + '.new.mjs', agent)
    const xml = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    const all = { PATH: [dirname(node), dirname(kubectl), '/usr/bin', '/bin'].join(':'), ...env, ...(process.env.KUBECONFIG && { KUBECONFIG: process.env.KUBECONFIG }) }
    mkdirSync(dirname(plist), { recursive: true })
    writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key><array>${[node, agent, '--daily', ...args].map((s) => `<string>${xml(s)}</string>`).join('')}</array>
  <key>EnvironmentVariables</key><dict>${Object.entries(all).map(([k, v]) => `<key>${k}</key><string>${xml(v)}</string>`).join('')}</dict>
  <key>RunAtLoad</key><true/>
  <key>StartCalendarInterval</key><dict><key>Hour</key><integer>10</integer><key>Minute</key><integer>0</integer></dict>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>${xml(join(dir, 'log.txt'))}</string>
  <key>StandardErrorPath</key><string>${xml(join(dir, 'log.txt'))}</string>
</dict></plist>
`)
    launchctl('bootstrap', `gui/${process.getuid()}`, plist)
  }
  return { install, uninstall }
}

const OLD = 3 // days without a new copy before this machine says so
/** As the job runs it: a machine that just woke has no network yet, so it tries again; it speaks up when copies stay away.
 *  `last`: the name of the newest copy, which is its time. */
export async function daily(run, last, dir, say) {
  for (let left = 5; ; left--) {
    try {
      await run()
      break
    } catch (e) {
      say('FAILED: ' + e.message.trim().split('\n').at(-1))
      if (left === 1) break
      await new Promise((r) => setTimeout(r, Number(process.env.AAA_RETRY_MS ?? 120000)))
    }
  }
  const newest = await last()
  const days = newest ? Math.floor((Date.now() - Date.parse(newest.replace(/T(\d\d)-(\d\d)-/, 'T$1:$2:'))) / 86400000) : Infinity
  if (days < OLD) return
  const text = newest ? `No new copy of the hosted Studio for ${days} days.` : 'No copy of the hosted Studio has arrived yet.'
  say(text)
  if (process.platform === 'darwin') execFileSync('osascript', ['-e', `display notification "${text} See log.txt in ${dir.split('/').at(-1)}." with title "AAA Studio backup"`])
}
