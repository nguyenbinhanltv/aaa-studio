// Inventory of Studio Demo's old src/main.ts for the carve of loops G7 and G8 (docs/research/runtime-inventory.md). Reads only.
// Run from the repository root (it reads src/main.ts or `git show <commit>:src/main.ts`).
// Every line of the file belongs to exactly one row: a top-level statement of start() owns the comments and blank lines
// above it, so the rows add up to `wc -l src/main.ts`. Rows are grouped into sections by the anchors below (the first
// statement of each section, matched on its code), each with the target module from the plan's G7/G8 lists.
// Names are resolved with scopes (parameters and locals shadow the top-level names), so a section "reads" a name only
// when it uses the binding declared in another section.
//   node projects/studio-demo/pipelines/runtime-inventory/main-inventory.mjs [--at <commit>] [--statements] [--json]
//     --at         read src/main.ts as it was at that commit (git show). G8 deleted the file (its last state as G7
//                  left it: --at a1ef1d3); without --at and without the file the tool says so and exits 2
//     default      sections, the cross-section matrix, `let` bindings written outside their section, values passed
//                  by value into the modules' ctx objects
//     --statements one row per top-level statement of start() (and the module's own statements)
//     --json       everything as JSON
import ts from 'typescript'
import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const FILE = 'src/main.ts'
const atIndex = process.argv.indexOf('--at')
const at = atIndex > 0 ? process.argv[atIndex + 1] : null
if (!at && !existsSync(FILE)) {
  console.error(FILE + ' is gone since Studio v2 G8 (projects/studio-demo/studio/scene.ts and the fight/ modules took it); read an old state with --at <commit>, e.g. --at a1ef1d3')
  process.exit(2)
}
const text = at ? execFileSync('git', ['show', at + ':' + FILE], { encoding: 'utf8', maxBuffer: 1 << 26 }) : readFileSync(FILE, 'utf8')
const sf = ts.createSourceFile(FILE, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
const lineOf = (pos) => sf.getLineAndCharacterOfPosition(pos).line + 1
const total = text.split('\n').length - (text.endsWith('\n') ? 1 : 0)

// Sections, in file order: the code a section's first statement starts with, its id, name, what it owns, and where the
// plan sends it: a short destination (paths under apps/studio/arenas/legacy-game-arena/ are written from fight/, hud/,
// qa.ts) and the loop and commit. The anchors follow the file as G7 left it (1 353 lines, 2026-12-19; the table of the
// file as G6 left it, 1 884 lines, is in git at cf4f99c): a section whose first statement has moved out no longer
// appears, and its rows fall to the section above. Sections 5 and the old 17 went whole in G7 (fight/flags.ts,
// projects/studio-demo/studio/arena/warm.ts); what is left of 4, 6 and 17 to 20 is the call that builds or uses the module G7 made.
const SECTIONS = [
  [/^import /, 0, 'Imports and module constants', 'imports, `staged`, `V`, `clamp`, `turn`, `ARENA`, `FLOOR`', 'split among the new modules · G8'],
  [/^const query = new URLSearchParams/, 1, 'Page flags and stage load', '`query`, `studioPage`, `withRin`, `audioUi()`, `renderer()`, `actors()`, `stringblade()`, `world()`, `effects()`, `havoc()`, `foxBoss()`, `impactKit()`', 'projects/studio-demo/studio/scene.ts · G8.7'],
  [/^const S: FightState/, 2, 'Fight state', '`S` (the shape of `projects/studio-demo/runtime/combat/fightstate.ts`), `stopFor`', 'fight/runtime.ts · G8.6'],
  [/^const stopFor/, 2],
  [/^const director = cutsceneDirector/, 3, 'Cutscene director, scratch vectors', '`director`, `cut`, `keyLight`, `pos`, `target`, 12 scratch vectors', 'fight/fight.ts · G8.4'],
  [/^const pos = hero\.position/, 3],
  [/^const right = new V/, 3],
  [/^const \{ telegraph/, 4, 'Parry ring, camera rig, warning light, gait', '`frequencyRing()`, `recovery`, `rig` (`cameraRig()`) and its springs by name, `warnLight`, `warpTime()`, `gait`, `dash`', 'fight/runtime.ts · G8.6'],
  [/^const focus = new V/, 6, 'Camera focus, Studio control', '`focus`, `eye`, `gameView`, the `studioControl()` call (`studioCtl` and the four hooks)', 'fight/runtime.ts · G8.6'],
  [/^const boss = bossCutsceneDirector/, 7, 'Boss cutscene host', '`boss` and its host object', 'fight/fight.ts · G8.4'],
  [/^const party=team/, 8, 'Party, roster, swap, fills', '`party`, `squad`, `showRoster`, `swap()`, five panel buttons', 'fight/runtime.ts · G8.6'],
  [/^function reset\(/, 9, 'Reset, test mode', '`reset()`, `toggleTest()`, `busy`, `cutscene()`, boss selector', 'fight/runtime.ts · G8.6'],
  [/^function preview\(/, 10, 'Preview and panel buttons', '`preview()`, the test, reset and theme buttons, `colors()`', 'fight/runtime.ts · G8.6'],
  [/^let stageFlashOn/, 11, 'Stage flash, screen layer, panel click', '`stageFlashOn`, `stageScreen`, `blurAtScreen`, the panel\'s click sound', 'fight/runtime.ts · G8.6'],
  [/^function distance\(/, 12, 'Fight helpers and combat wiring', '`distance()`, `aim()`, `begin()`, `close()`, `screen()`, `combat()`, `spray()`, `across()`, `press()`, `flush()`, `bind()`, `nextAttack()`', 'fight/runtime.ts · G8.6'],
  [/^function fire\(/, 13, "The removed hero's moves", '`fire()`, `recallTick()`, `damage`, `jump()`, `summon()`, `skills()`, `step()`', 'fight module of the removed hero · G8.5'],
  [/^const uncaptured/, 14, 'Keys and pointer', '`uncaptured`, `control.on`, keydown, keyup, blur, pointer, wheel, `freeLook()`', 'fight/input.ts · G8.3'],
  [/^let arm = 4\.25/, 15, 'Camera view()', '`arm`, HUD flags, `clock`, `tall`, `view()`', 'projects/studio-demo/studio/arena/camera-rig.ts · G8.4'],
  [/^const rate = /, 16, 'Loop and tick', '`rate`, `last`, frame counters, `loop()`, `tick()`', 'fight/runtime.ts · G8.6'],
  [/^const \{ fill, opponent, mount: mountStudio \}/, 17, 'Studio host and warm-up: the calls', '`studioHost()` (`fill`, `opponent`, `mountStudio`), `warmUp()` (`studioLights`), the clock\'s first reading, the loading screen\'s removal', 'projects/studio-demo/studio/scene.ts · G8.7'],
  [/^if \(new URLSearchParams\(location\.search\)\.has\("qa"\)\)/, 18, 'QA hooks: the calls', '`exposeQa()` on `?qa` (and the return that ends the bare fight\'s start), `exposeTeamQa()` on `?teamQA`', 'projects/studio-demo/studio/scene.ts · G8.7'],
  [/^requestAnimationFrame\(loop\)/, 19, 'Start', 'the first frame, the ready flag', 'fight/runtime.ts · G8.6'],
  [/^if \(studioPage\)/, 20, 'Studio mount', '`mountStudio(studioLights)`', 'projects/studio-demo/studio/scene.ts · G8.7'],
]
const SECTION = new Map(SECTIONS.filter((s) => s[2]).map(([, id, name, owns, dest]) => [id, { id, name, owns, dest }]))
SECTION.set(21, { id: 21, name: 'start() frame and error tail', owns: '`async function start() {`, its closing brace, `start().catch`', dest: 'projects/studio-demo/studio/scene.ts · G8.7' })
// Statements whose destination differs from their section's, by the first name they declare (plan G7 and G8 lists).
const DEST = {
  begin: 'fight module of the removed hero · G8.5', close: 'fight module of the removed hero · G8.5', warpTime: 'fight module of the removed hero · G8.5', gait: 'fight module of the removed hero · G8.5',
  preview: 'fight/fight.ts · G8.4', cutscene: 'fight/fight.ts · G8.4', showRoster: 'hud/hud.ts · G8.2', squad: 'hud/hud.ts · G8.2',
  pos: 'fight/runtime.ts · G8.6', right: 'fight/runtime.ts · G8.6',
  telegraph: 'fight/runtime.ts · G8.6', warnLight: 'fight/runtime.ts · G8.6', recovery: 'fight/runtime.ts · G8.6',
  arm: 'projects/studio-demo/studio/arena/camera-rig.ts · G8.4',
  rate: 'fight/runtime.ts · G8.6', fire: 'fight module of the removed hero · G8.5', skills: 'fight/runtime.ts · G8.6', ability: 'fight/runtime.ts · G8.6',
  focus: 'projects/studio-demo/studio/arena/camera-rig.ts · G8.4', gameView: 'projects/studio-demo/studio/arena/camera-rig.ts · G8.4',
  uncaptured: 'fight/input.ts · G8.3', look: 'fight/input.ts · G8.3', hit: 'fight/runtime.ts · G8.6',
}
// The same for statements that declare no name, by their code.
const DEST_CODE = [
  [/^scene\.add\((telegraph|warnLight)\)/, 'fight/runtime.ts · G8.6'],
  [/^requestAnimationFrame\(loop\)/, 'fight/runtime.ts · G8.6'],
  [/^canvas\.dataset\.ready = /, 'fight/runtime.ts · G8.6'],
  [/^last = performance\.now\(\)/, 'fight/runtime.ts · G8.6'],
  [/^\$\("loading"\)\.remove\(\)/, 'projects/studio-demo/studio/scene.ts · G8.7'],
]

// ---- rows: every line in exactly one ----
const start = sf.statements.find((s) => ts.isFunctionDeclaration(s) && s.name?.text === 'start')
const rows = []
let section = 0
const pick = (code) => { for (const [re, id] of SECTIONS) if (re.test(code)) return id; return null }
function addRow(node, from, kind) {
  const code = node.getText(sf).split('\n')[0].trim()
  const id = kind === 'frame' ? 21 : (pick(code) ?? section)
  if (kind !== 'frame') section = id
  rows.push({ from, to: lineOf(node.end), section: id, kind, code: code.slice(0, 90), node })
}
let prev = 0
for (const s of sf.statements) {
  if (s === start) {
    // The header line, then each statement of the body, then the closing brace.
    const header = lineOf(start.body.getStart(sf))
    rows.push({ from: prev + 1, to: header, section: 21, kind: 'frame', code: 'async function start() {', node: null })
    prev = header
    for (const t of start.body.statements) { addRow(t, prev + 1, 'start'); prev = rows.at(-1).to }
    rows.push({ from: prev + 1, to: lineOf(start.end), section: 21, kind: 'frame', code: '}', node: null })
    prev = lineOf(start.end)
    continue
  }
  addRow(s, prev + 1, s.pos > start.pos ? 'frame' : 'module')
  prev = rows.at(-1).to
}
if (prev < total) rows.push({ from: prev + 1, to: total, section: 21, kind: 'frame', code: '(end of file)', node: null })
const lines = rows.reduce((n, r) => n + r.to - r.from + 1, 0)

// ---- bindings: top-level names of the module and of start(), with the section that declares them ----
const decl = new Map() // name -> { section, kind: 'let'|'const'|'function'|'import' }
function bindNames(name, out) {
  if (ts.isIdentifier(name)) out.push(name.text)
  else for (const e of name.elements) if (!ts.isOmittedExpression(e)) bindNames(e.name, out)
}
function declares(stmt) {
  const out = []
  if (ts.isVariableStatement(stmt)) {
    const kind = stmt.declarationList.flags & ts.NodeFlags.Const ? 'const' : 'let'
    for (const d of stmt.declarationList.declarations) { const n = []; bindNames(d.name, n); for (const x of n) out.push([x, kind]) }
  } else if (ts.isFunctionDeclaration(stmt) && stmt.name) out.push([stmt.name.text, 'function'])
  else if (ts.isImportDeclaration(stmt) && stmt.importClause) {
    const c = stmt.importClause
    if (c.name) out.push([c.name.text, 'import'])
    if (c.namedBindings) {
      if (ts.isNamespaceImport(c.namedBindings)) out.push([c.namedBindings.name.text, 'import'])
      else for (const e of c.namedBindings.elements) if (!e.isTypeOnly) out.push([e.name.text, 'import'])
    }
  }
  return out
}
for (const r of rows) if (r.node) for (const [n, kind] of declares(r.node)) decl.set(n, { section: r.section, kind, line: lineOf(r.node.getStart(sf)) })

// ---- references with scopes ----
function localNames(node) {
  const out = []
  const add = (n) => bindNames(n, out)
  if (ts.isFunctionLike(node)) for (const p of node.parameters) add(p.name)
  if ((ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)) && node.name && node !== start) out.push(node.name.text)
  const body = ts.isFunctionLike(node) ? node.body : node
  const stmts = body && (ts.isBlock(body) || ts.isSourceFile(body) || ts.isCaseClause(body) || ts.isDefaultClause(body)) ? body.statements : []
  for (const s of stmts) {
    if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) add(d.name)
    else if ((ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s)) && s.name) out.push(s.name.text)
  }
  if ((ts.isForStatement(node) || ts.isForOfStatement(node) || ts.isForInStatement(node)) && node.initializer && ts.isVariableDeclarationList(node.initializer))
    for (const d of node.initializer.declarations) add(d.name)
  if (ts.isCatchClause(node) && node.variableDeclaration) add(node.variableDeclaration.name)
  return out
}
const scoped = (n) => ts.isFunctionLike(n) || ts.isBlock(n) || ts.isForStatement(n) || ts.isForOfStatement(n) || ts.isForInStatement(n) || ts.isCatchClause(n) || ts.isCaseClause(n) || ts.isDefaultClause(n)
const ASSIGN = new Set([ts.SyntaxKind.EqualsToken, ts.SyntaxKind.PlusEqualsToken, ts.SyntaxKind.MinusEqualsToken, ts.SyntaxKind.AsteriskEqualsToken, ts.SyntaxKind.SlashEqualsToken, ts.SyntaxKind.BarBarEqualsToken, ts.SyntaxKind.AmpersandAmpersandEqualsToken, ts.SyntaxKind.QuestionQuestionEqualsToken])
function isWrite(id) {
  const p = id.parent
  if (ts.isBinaryExpression(p) && p.left === id && ASSIGN.has(p.operatorToken.kind)) return true
  if ((ts.isPrefixUnaryExpression(p) || ts.isPostfixUnaryExpression(p)) && (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken)) return true
  return false
}
function isReference(id) {
  const p = id.parent
  if (ts.isPropertyAccessExpression(p) && p.name === id) return false
  if ((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p) || ts.isPropertyDeclaration(p) || ts.isGetAccessor(p) || ts.isSetAccessor(p) || ts.isPropertySignature(p)) && p.name === id) return false
  if ((ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isBindingElement(p)) && (p.name === id || p.propertyName === id)) return false
  if ((ts.isFunctionDeclaration(p) || ts.isFunctionExpression(p) || ts.isClassDeclaration(p)) && p.name === id) return false
  if (ts.isImportSpecifier(p) || ts.isImportClause(p) || ts.isNamespaceImport(p)) return false
  if (ts.isTypeReferenceNode(p) || ts.isQualifiedName(p) || ts.isTypeQueryNode(p) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p)) return false
  if (ts.isTypeAliasDeclaration(p) || ts.isInterfaceDeclaration(p) || ts.isTypeParameterDeclaration(p)) return false
  return true
}
// For each row: names read and written that resolve to a top-level binding; fields of S read and written.
function uses(node) {
  const reads = new Set(), writes = new Set(), sRead = new Set(), sWrite = new Set()
  const stack = []
  const visible = (name) => !stack.some((s) => s.has(name))
  ;(function walk(n) {
    const own = scoped(n) ? new Set(localNames(n)) : null
    if (own) stack.push(own)
    if (ts.isIdentifier(n) && isReference(n) && decl.has(n.text) && visible(n.text)) {
      // A shorthand `{ a }` reads a.
      ;(isWrite(n) ? writes : reads).add(n.text)
      if (n.text === 'S' && ts.isPropertyAccessExpression(n.parent) && n.parent.expression === n) {
        const field = n.parent.name.text
        ;(isWrite(n.parent) ? sWrite : sRead).add(field)
      }
    }
    if (ts.isTypeNode(n) && !ts.isExpressionWithTypeArguments(n)) { if (own) stack.pop(); return }
    ts.forEachChild(n, walk)
    if (own) stack.pop()
  })(node)
  return { reads, writes, sRead, sWrite }
}
for (const r of rows) {
  if (!r.node) { r.u = { reads: new Set(), writes: new Set(), sRead: new Set(), sWrite: new Set() }; continue }
  r.u = uses(r.node)
  // A declaration's own initializer is not a write from outside.
  for (const [n] of declares(r.node)) r.u.writes.delete(n)
}
for (const r of rows) r.dest = (r.node && (DEST[declares(r.node)[0]?.[0]] ?? DEST_CODE.find(([re]) => re.test(r.code))?.[1])) || SECTION.get(r.section).dest

// ---- per section ----
const order = [...new Set(rows.map((r) => r.section))].sort((a, b) => a - b)
const sec = new Map(order.map((id) => [id, { ...SECTION.get(id), ranges: [], lines: 0, statements: 0, reads: new Map(), writes: new Map(), sRead: new Set(), sWrite: new Set() }]))
for (const r of rows) {
  const s = sec.get(r.section)
  const last = s.ranges.at(-1)
  if (last && last[1] === r.from - 1) last[1] = r.to
  else s.ranges.push([r.from, r.to])
  s.lines += r.to - r.from + 1
  if (r.kind === 'start') s.statements++
  for (const n of r.u.reads) { const d = decl.get(n); if (d.section !== r.section && d.kind !== 'import') (s.reads.get(d.section) ?? s.reads.set(d.section, new Set()).get(d.section)).add(n) }
  for (const n of r.u.writes) { const d = decl.get(n); if (d.section !== r.section) (s.writes.get(d.section) ?? s.writes.set(d.section, new Set()).get(d.section)).add(n) }
  for (const f of r.u.sRead) s.sRead.add(f)
  for (const f of r.u.sWrite) s.sWrite.add(f)
}

// `let` bindings written outside the section that declares them: they cannot simply move with that section.
const lets = [...decl].filter(([, d]) => d.kind === 'let').map(([name, d]) => {
  const writers = new Set(), readers = new Set()
  for (const r of rows) {
    if (r.u.writes.has(name) && r.section !== d.section) writers.add(r.section)
    if (r.u.reads.has(name) && r.section !== d.section) readers.add(r.section)
  }
  return { name, section: d.section, writers: [...writers], readers: [...readers] }
})
const crossLets = lets.filter((l) => l.writers.length)

// Values passed into a module's ctx at start-up: a `let` binding passed there is copied once and goes stale
// (docs/research/runtime-inventory.md); a function or object is passed by reference.
const CALLS = ['combat', 'skills', 'team', 'roster', 'bossCutsceneDirector', 'freeLook', 'mount', 'foxBoss', 'impactKit', 'effects', 'actors', 'stringblade', 'world']
const passed = []
;(function walk(n) {
  if (ts.isCallExpression(n)) {
    const callee = ts.isIdentifier(n.expression) ? n.expression.text : ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : ''
    if (CALLS.includes(callee)) {
      const names = new Set()
      const scan = (a) => {
        if (ts.isIdentifier(a)) names.add(a.text)
        else if (ts.isObjectLiteralExpression(a)) for (const p of a.properties) { if (ts.isShorthandPropertyAssignment(p)) names.add(p.name.text); else if (ts.isPropertyAssignment(p) && ts.isIdentifier(p.initializer)) names.add(p.initializer.text) }
      }
      n.arguments.forEach(scan)
      const byValue = [...names].filter((x) => decl.get(x)?.kind === 'let')
      const members = n.arguments.reduce((m, a) => m + (ts.isObjectLiteralExpression(a) ? a.properties.length : 0), 0)
      passed.push({ call: callee, line: lineOf(n.getStart(sf)), names: names.size, members, byValue })
    }
  }
  ts.forEachChild(n, walk)
})(sf)

// Names read by a top-level statement of start() but declared further down in another section: they work today because
// function declarations are hoisted and closures run later; split into modules, the order of construction carries them.
const forward = []
for (const r of rows) if (r.kind === 'start') for (const n of r.u.reads) { const d = decl.get(n); if (d.kind !== 'import' && d.line > lineOf(r.node.getStart(sf)) && d.section !== r.section) forward.push({ name: n, kind: d.kind, line: d.line, from: d.section, usedAt: lineOf(r.node.getStart(sf)), by: r.section }) }

// ---- output ----
const range = (rs) => rs.map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`)).join(', ')
const list = (m) => [...m].map(([id, names]) => `${id}: ${[...names].sort().join(', ')}`).join('; ') || '—'
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ file: FILE, lines: total, covered: lines, rows: rows.map(({ node, u, ...r }) => ({ ...r, reads: [...u.reads], writes: [...u.writes] })), sections: [...sec.values()].map((s) => ({ ...s, reads: Object.fromEntries([...s.reads].map(([k, v]) => [k, [...v]])), writes: Object.fromEntries([...s.writes].map(([k, v]) => [k, [...v]])), sRead: [...s.sRead], sWrite: [...s.sWrite] })), crossLets, passed, forward }, null, 1))
  process.exit(0)
}
if (process.argv.includes('--statements')) {
  console.log('| Lines | n | Sec. | Statement | Destination |\n|---|---|---|---|---|')
  for (const r of rows) console.log(`| ${r.from}–${r.to} | ${r.to - r.from + 1} | ${r.section} | \`${r.code.replace(/\|/g, '\\|').replace(/`/g, "'")}\` | ${r.dest} |`)
  console.log(`\n${rows.length} rows (${rows.filter((r) => r.kind === 'start').length} statements of start()), ${lines} lines; wc -l: ${total}`)
  process.exit(lines === total ? 0 : 1)
}
console.log(`${FILE}: ${total} lines, ${rows.length} rows (${rows.filter((r) => r.kind === 'start').length} top-level statements of start()), rows add up to ${lines}\n`)
console.log('| Id | Section | Lines | n | Statements | Owns | Destination |\n|---|---|---|---|---|---|---|')
for (const s of sec.values()) console.log(`| ${s.id} | ${s.name} | ${range(s.ranges)} | ${s.lines} | ${s.statements} | ${s.owns} | ${s.dest} |`)
console.log('\nCross-section use (a name declared in another section; imports left out):\n\n| Id | Reads from (section: names) | Writes into (section: names) | S fields read / written |\n|---|---|---|---|')
for (const s of sec.values()) console.log(`| ${s.id} | ${list(s.reads)} | ${list(s.writes)} | ${s.sRead.size} / ${s.sWrite.size} |`)
console.log('\n`let` bindings written outside their own section:\n\n| Name | Declared in | Written by | Read by |\n|---|---|---|---|')
for (const l of crossLets) console.log(`| \`${l.name}\` | ${l.section} | ${l.writers.join(', ')} | ${l.readers.join(', ') || '—'} |`)
console.log(`\n${lets.length} top-level \`let\` bindings, ${crossLets.length} written outside their section`)
console.log('\nModule ctx calls (top-level names passed, object members, `let` bindings passed by value):\n\n| Call | Line | Names | Members | By value |\n|---|---|---|---|---|')
for (const p of passed) console.log(`| \`${p.call}()\` | ${p.line} | ${p.names} | ${p.members} | ${p.byValue.map((x) => '`' + x + '`').join(', ') || '—'} |`)
console.log('\nForward references across sections (used before the line that declares them):\n\n| Name | Kind | Declared (line, section) | Used by (statement line, section) |\n|---|---|---|---|')
for (const f of forward.sort((a, b) => a.usedAt - b.usedAt)) console.log(`| \`${f.name}\` | ${f.kind} | ${f.line}, ${f.from} | ${f.usedAt}, ${f.by} |`)
console.log(`\n${forward.length} forward references, ${forward.filter((f) => f.kind !== 'function').length} of them to a \`const\` or \`let\` (in the temporal dead zone until their line runs)`)
process.exit(lines === total ? 0 : 1)
