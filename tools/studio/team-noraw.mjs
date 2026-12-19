// tests/team.mjs without the one check that needs Blender's raw export.
//   DIST=work/<name> node tools/studio/team-noraw.mjs
// tests/team.mjs reads tools/blender/out/qingxiao-anim.glb (outside git, written only by Blender) to check
// that Qingxiao stands 1.72 m tall on the ground, and stops there on a machine without that file. This runs
// every other check of the same test: it writes a copy with those lines taken out to work/logs/ and runs it.
// User, 2026-12-19: where the file is absent, a gate whose only failure is tests/team.mjs counts as green
// once this passes (tools/studio/merge-batch.sh). tests/team.mjs itself is not changed, and with the file
// present nobody needs this.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

let source = readFileSync('tests/team.mjs', 'utf8')
const swap = (what, pattern, to) => {
  if (!pattern.test(source)) { console.error(`team-noraw: tests/team.mjs no longer has its ${what}; update tools/studio/team-noraw.mjs`); process.exit(2) }
  source = source.replace(pattern, to)
}
swap('raw file block', /const rawBuf = [\s\S]*?const maxY = posAcc\.max\[1\]\r?\n/, '')
swap('height check', /assert\(\r?\n\s*Math\.abs\(minY\)[\s\S]*?\r?\n\)\r?\n/, '')
swap('height report', /\s*minY: \+minY\.toFixed\(4\),\r?\n\s*height: \+maxY\.toFixed\(4\),/, '')
swap('glb-quats import', /'\.\.\/tools\/glb-quats\.mjs'/, JSON.stringify(pathToFileURL(resolve('tools/glb-quats.mjs')).href))
swap('browser launch', /chromium\.launch\(\{ channel: 'chrome' \}\)/, "chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })")
if (/minY|maxY|rawDoc/.test(source)) { console.error('team-noraw: the copy still uses the raw file'); process.exit(2) }

mkdirSync('work/logs', { recursive: true })
writeFileSync('work/logs/team-noraw.mjs', source)
process.exit(spawnSync(process.execPath, ['work/logs/team-noraw.mjs'], { stdio: 'inherit' }).status ?? 1)
