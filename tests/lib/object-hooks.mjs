// Who may set a render callback, read from the source: a scene's belong to the registry (apps/studio/renderhooks.ts), a
// single object's own (three calls it for that object alone) to a list by file.
//   scan(root, folders, { allowed, except })   folders and files from the root; { found, seen }: what breaks the rule, and
//                                              the listed files that are there
import fs from 'node:fs'
import path from 'node:path'

const SKIP = new Set(['node_modules', 'dist', 'work'])
function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) yield* files(p)
    else if (/\.(ts|tsx|js|mjs)$/.test(e.name)) yield p
  }
}
/** Code occurrences (comments left out) of onBeforeRender or onAfterRender that are not one of the `allowed` objects'. */
export function offences(rel, text, allowed = []) {
  const out = []
  let block = false
  text.split(/\r?\n/).forEach((line, i) => {
    let code = line
    if (block) {
      const end = code.indexOf('*/')
      if (end < 0) return
      code = code.slice(end + 2)
      block = false
    }
    code = code.replace(/\/\*.*?\*\//g, '')
    const open = code.indexOf('/*')
    if (open >= 0) (block = true), (code = code.slice(0, open))
    code = code.replace(/(^|[^:'"`])\/\/.*$/, '$1')
    for (const m of code.matchAll(/(\b[\w$]+\s*\.\s*)?on(Before|After)Render\b/g)) {
      const target = m[1]?.replace(/\s*\.\s*$/, '')
      if (target && allowed.includes(target)) continue
      out.push(`${rel}:${i + 1}: ${line.trim().slice(0, 120)}`)
    }
  })
  return out
}
export function scan(root, folders, { allowed = {}, except = [] } = {}) {
  const found = [], seen = []
  for (const top of folders)
    for (const p of files(path.join(root, top))) {
      const rel = path.relative(root, p).split(path.sep).join('/')
      if (except.includes(rel)) continue
      if (allowed[rel]) seen.push(rel)
      found.push(...offences(rel, fs.readFileSync(p, 'utf8'), allowed[rel]))
    }
  return { found, seen }
}
