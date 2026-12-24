// The project's skills live in .agents/skills, where Codex finds them. Claude Code looks only in .claude/skills, so each
// skill has a small file there with the same name and description that says where the real one is. Files rather than
// links: a clone on Windows needs nothing switched on. A package for other people's computers (plugins/) carries a whole copy
// of the skill it is made of, since it is installed without this repository.
//   node tools/studio/skill-pointers.mjs           check: exit 1 naming what is out of date (a step of the gate)
//   node tools/studio/skill-pointers.mjs --write   write the pointers again after a skill was added, renamed or described anew
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

process.chdir(fileURLToPath(new URL('../../', import.meta.url)))
const FROM = '.agents/skills', TO = '.claude/skills', MARK = '<!-- Made by tools/studio/skill-pointers.mjs'
const COPIES = { 'use-aaa-studio': 'plugins/aaa-studio-online/skills' }
const write = process.argv.includes('--write')
const wrong = []
const lf = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
const put = (folder, text) => {
  const file = folder + '/SKILL.md'
  if (existsSync(file) && lf(file) === text) return
  if (!write) return void wrong.push(`${file}: ${existsSync(file) ? 'out of date' : 'missing'}`)
  mkdirSync(folder, { recursive: true })
  writeFileSync(file, text)
}
const names = readdirSync(FROM, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)

for (const name of names) {
  const source = `${FROM}/${name}/SKILL.md`
  const head = existsSync(source) && /^---\n([\s\S]*?)\n---\n/.exec(lf(source))?.[1]
  const said = head && /^name: (\S+)$/m.exec(head)?.[1]
  const line = head && /^description: (.+)$/m.exec(head)?.[0]
  if (said !== name || !line) {
    wrong.push(`${source}: needs "name: ${name}" and a one-line description at its head`)
    continue
  }
  const text = line.slice('description: '.length)
  if (/[\u3040-\u30ff\u3400-\u9fff]/.test(text)) wrong.push(`${source}: the description is what an agent chooses by, so it is in English`)
  if (text.length > 1024) wrong.push(`${source}: the description has ${text.length} characters, at most 1024`)
  const pointer = `---\nname: ${name}\n${line}\n---\n\n${MARK}: edit ${source}, then run it with --write. -->\n\nRead \`${source}\` (from the repository root) and follow it. The relative paths in it start at \`${FROM}/${name}/\`.\n`
  put(`${TO}/${name}`, pointer)
  if (COPIES[name]) put(`${COPIES[name]}/${name}`, lf(source))
}
// A pointer whose skill is gone. Skills someone keeps here for themselves carry no mark and are left alone.
for (const e of existsSync(TO) ? readdirSync(TO, { withFileTypes: true }) : []) {
  const file = `${TO}/${e.name}/SKILL.md`
  if (names.includes(e.name) || !existsSync(file) || !lf(file).includes(MARK)) continue
  if (write) rmSync(`${TO}/${e.name}`, { recursive: true })
  else wrong.push(`${file}: its skill is gone`)
}
for (const w of wrong) console.error('skills: ' + w)
console.log(`skills: ${names.length} in ${FROM}, ${wrong.length} to fix${wrong.length && !write ? ' (node tools/studio/skill-pointers.mjs --write)' : ''}`)
process.exit(wrong.length ? 1 : 0)
