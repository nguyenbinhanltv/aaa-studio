// The parts of mount() (Studio upgrade U4.2, apps/studio/studio.ts and apps/studio/mount/).
//   node tests/studio-mount.mjs     in Node with TypeScript's parser: no build or browser
// Proves:
//   size     apps/studio/studio.ts is under 600 lines, and so is every part
//   parts    a part takes the others as arguments: nothing outside apps/studio/studio.ts imports a value of a part, but
//            the helpers in SHARED below; types are free. No part imports apps/studio/studio.ts
//   state    no part exports a `let` or an object literal that others could write to: each keeps its own state
//   lazy     the chunks that load on first use stay dynamic imports: no part (nor studio.ts) imports one as a value
// Planted offences are caught for each.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MAX = 600
const SHELL = 'apps/studio/studio.ts'
const DIR = 'apps/studio/mount/'
/** What a part may take from another by import: a function without state (the part, then the names). */
const SHARED = { 'apps/studio/mount/lab.ts': ['heldBar', 'itemParts'], 'apps/studio/mount/router.ts': ['onWorkspace'], 'apps/studio/mount/undo.ts': ['elsewhere', 'undoCommands'] }
/** Loaded when first used (their own chunks, tools/studio/load-budget.mjs). */
const LAZY = ['apps/studio/arenas/practice.ts', 'apps/studio/sfx/panel.ts', 'apps/studio/vfx/dossier.ts', 'apps/studio/vfx/library.ts', 'apps/studio/project/panel.ts', 'apps/studio/ui/kit.ts']

function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) yield* files(p)
    else if (p.endsWith('.ts')) yield p
  }
}
/** What is wrong with one file, in words. */
function offences(rel, text) {
  const out = []
  const part = rel.startsWith(DIR)
  const lines = text.split(/\r?\n/).length - 1
  if ((part || rel === SHELL) && lines >= MAX) out.push(`${rel}: ${lines} lines, under ${MAX} wanted`)
  const src = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true)
  for (const n of src.statements) {
    if (ts.isImportDeclaration(n) && n.importClause && ts.isStringLiteral(n.moduleSpecifier) && n.moduleSpecifier.text.startsWith('.')) {
      const c = n.importClause
      const names = c.namedBindings && ts.isNamedImports(c.namedBindings) ? c.namedBindings.elements.filter((e) => !e.isTypeOnly).map((e) => (e.propertyName ?? e.name).text) : ['*']
      if (c.isTypeOnly || (!names.length && !c.name)) continue
      const to = path.posix.join(path.posix.dirname(rel), n.moduleSpecifier.text) + '.ts'
      if (to.startsWith(DIR) && rel !== SHELL) {
        const own = names.filter((x) => !SHARED[to]?.includes(x))
        if (own.length) out.push(`${rel}: takes ${own.join(', ')} of ${to} by import, not as an argument`)
      }
      if (part && to === SHELL) out.push(`${rel}: imports the shell`)
      if ((part || rel === SHELL) && LAZY.includes(to)) out.push(`${rel}: loads ${to} at start-up (its own chunk, import() it)`)
    }
    if (part && ts.isVariableStatement(n) && n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
      for (const d of n.declarationList.declarations)
        if (!(n.declarationList.flags & ts.NodeFlags.Const) || (d.initializer && ts.isObjectLiteralExpression(d.initializer))) out.push(`${rel}: exports state (${d.name.getText(src)})`)
  }
  return out
}

const found = [],
  seen = []
for (const p of files(path.join(root, 'apps/studio'))) {
  const rel = path.relative(root, p).split(path.sep).join('/')
  if (rel.startsWith(DIR)) seen.push(rel)
  found.push(...offences(rel, fs.readFileSync(p, 'utf8')))
}
assert.deepEqual(found, [], 'the parts of mount() (apps/studio/mount/)')
assert.ok(seen.length > 20, `apps/studio/mount/ holds ${seen.length} parts`)
for (const f of [...LAZY, ...Object.keys(SHARED)]) assert.ok(fs.existsSync(path.join(root, f)), `${f} is listed here and gone`)

// Planted offences, one of each.
const part = DIR + 'planted.ts'
for (const [text, says, rel = part] of [
  ['x\n'.repeat(MAX), 'lines, under'],
  ['import { stageCast } from "./cast";\n', 'by import, not as an argument'],
  ['import { stageCast } from "./mount/cast";\n', 'by import, not as an argument', 'apps/studio/planted.ts'],
  ['import { mount } from "../studio";\n', 'imports the shell'],
  ['export let item = 1;\n', 'exports state (item)'],
  ['export const shared = {};\n', 'exports state (shared)'],
  ['import { practice } from "../arenas/practice";\n', 'at start-up'],
]) assert.ok(offences(rel, text).some((o) => o.includes(says)), `not caught: ${text.slice(0, 60).trim()}`)
assert.deepEqual(offences(part, 'import type { Cast } from "./cast";\nimport { onWorkspace } from "./router";\nimport type { PracticeCtx } from "../arenas/practice";\n'), [], 'a type and a shared helper are allowed')
console.log(`studio-mount: ${SHELL} ${fs.readFileSync(path.join(root, SHELL), 'utf8').split('\n').length - 1} lines, ${seen.length} parts, none imports another`)
