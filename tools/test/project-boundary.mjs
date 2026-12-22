// Which way do dependencies point? Studio and shared packages must work with any project, so nothing shared may
// name one, and a project reaches the Studio only through packages/project-api and its own projects/<id>/studio/.
// Imports count even when they vanish from a bundle (type-only), and so do resource paths written as plain strings.
//   node tools/test/project-boundary.mjs              list every violation; exit 1 on any, or on a stale exception
//   node tools/test/project-boundary.mjs --report     counts per rule and class, then the violations
//   node tools/test/project-boundary.mjs --json       the whole result as JSON (tests/projects-matrix.mjs reads it)
//   node tools/test/project-boundary.mjs --root <dir> check another tree (a physical copy, a fixture)
//   node tools/test/project-boundary.mjs --self-test  seeded cases in tests/fixtures/boundary/: each must be caught
//
// Zones. studio: apps/studio, index.html, editor.html. backend: apps/api, apps/mcp, apps/worker. package: packages/<p>.
// build: vite.config.ts, tools/vite-*.ts, tools/project-*.ts. tool: the rest of tools/ (tools/test is not scanned).
// project: projects/<id>/<layer>, layer studio (the one integration point), runtime, content, catalog, pipelines,
// tests, root. integration: integrations/<id> (an optional connector for project <id>).
//
// Rules (docs/development/testing.md#project-boundaries):
//   studio-to-project   Studio, backend, build or a shared tool imports or names a file of a specific project
//   package-to-project  a shared package imports a project;  package-to-app: a shared package imports apps/
//   project-to-studio   a project or connector imports apps/studio;  project-to-app: imports apps/api, mcp, worker
//   content-to-studio   projects/<id>/content -> projects/<id>/studio;  runtime-to-studio: runtime -> studio
//   cross-project       project A (or connector A) -> project B
//   to-skills           code imports .agents/skills, or Studio, packages and projects read a path in it; a build
//                       plugin may run skill scripts only when a declared capability switches it on
//   shared-literal      a string (not a comment) in Studio, backend, build, packages or shared tools names an installed
//                       project: its id or name, its public asset files, its characters, weapons or effects
//   optional-extension  the build or the Studio depends on vendor/<x> or integrations/<x> unless a project declares the
//                       capability that needs it (apps/api/registry.ts CAPABILITIES)
//   studio-dom          a project uses a class or id that the Studio's CSS or shell HTML owns and the project does not
//   game-dom            the Studio looks up a DOM id or class that only a project creates
//   optional-api        packages/project-api requires a combat member, or a fixture project in tests/fixtures/projects
//                       (no combat, HUD, avatar, audio or VFX) does not type-check against packages/project-api
//   manifest            a project.json the registry refuses, or an integration that registers a capability its
//                       project.json does not declare
//
// Classes. Every hit is runtime, type-only or fixture (apps/*/tests, *.test.ts) by where it is found; an entry of
// tools/test/boundary-exceptions.json can reclassify one hit as compatibility-migration or registration, with a reason,
// an owner and a removal plan. runtime and type-only fail; the others are counted. Comments that name a project are
// counted as doc. Code inside a project that names its own content is project-owned and is not a hit at all.
// An exception that matches nothing is stale and fails, so the list cannot outlive the code it excused.
import ts from 'typescript'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, posix, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const SCAN = ['apps', 'packages', 'projects', 'integrations', 'tools', 'vite.config.ts', 'index.html', 'editor.html']
const SKIP_DIR = new Set(['node_modules', 'dist', 'out', 'work', '.git', '__pycache__'])
const CODE = /\.(?:[cm]?[jt]sx?)$/
const FAILING = new Set(['runtime', 'type-only'])
export const RULES = [
  'studio-to-project', 'package-to-project', 'package-to-app', 'project-to-studio', 'project-to-app',
  'content-to-studio', 'runtime-to-studio', 'cross-project', 'to-skills', 'shared-literal', 'optional-extension',
  'studio-dom', 'game-dom', 'optional-api', 'manifest',
]
// Members of the shared contract that only a fighting game can supply. A project without combat must be able to leave
// them out, so in packages/project-api they must be optional (`name?:`) or live in an optional capability.
// An interface that is itself part of a combat capability (PracticeFighter, FighterEntry, CombatAudio) may require them.
const COMBAT_OWNER = /^(Practice|Fighter|Fight|Combat|Hud|Sword|Weapon|Strike|Boss|Enemy|Parry|Combo)/
const COMBAT = /^(hero|enemy|enemies|dummy|boss|fighter|fighters|strike|sword|weapon|combat|combatAudio|hud|parry|combo|damage|hits?|cueOwner|cueGroup|bank|mixer)$/i

const toPosix = (p) => p.replaceAll('\\', '/')

function listFiles(root) {
  let top = ''
  try {
    top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
  } catch {}
  if (top && resolve(top) === resolve(root)) {
    return execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '--', ...SCAN], { cwd: root, encoding: 'utf8' })
      .split(/\r?\n/)
      .filter((f) => f && !f.startsWith('tools/test/') && !f.split('/').some((s) => SKIP_DIR.has(s)) && existsSync(join(root, f)))
  }
  const out = []
  const walk = (rel) => {
    const abs = join(root, rel)
    if (!existsSync(abs)) return
    if (statSync(abs).isFile()) return void out.push(rel)
    for (const e of readdirSync(abs, { withFileTypes: true })) {
      if (SKIP_DIR.has(e.name) || e.isSymbolicLink()) continue
      const next = rel + '/' + e.name
      if (next === 'tools/test') continue
      e.isDirectory() ? walk(next) : out.push(next)
    }
  }
  SCAN.forEach(walk)
  return out
}

/** Where a repository path belongs. Also used for targets (vendor, skills, virtual modules). */
export function zoneOf(f) {
  let m
  if (f.startsWith('virtual:')) return { zone: 'virtual' }
  if (f.startsWith('apps/studio/') || f === 'index.html' || f === 'editor.html') return { zone: 'studio' }
  if ((m = /^apps\/(api|mcp|worker)\//.exec(f)))
    return { zone: /(^|\/)tests?\/|\.test\.[cm]?[jt]s$/.test(f) ? 'fixture' : 'backend', app: m[1] }
  if ((m = /^apps\/([^/]+)\//.exec(f))) return { zone: 'backend', app: m[1] }
  if ((m = /^packages\/([^/]+)\//.exec(f))) return { zone: 'package', name: m[1] }
  if (f.startsWith('projects/')) {
    const parts = f.split('/')
    if (!parts[1]) return { zone: 'projects' } // the folder itself: discovery, not a dependency on one project
    return { zone: 'project', id: parts[1], layer: parts.length > 3 ? parts[2] : 'root' }
  }
  if ((m = /^integrations\/([^/]+)\//.exec(f))) return { zone: 'integration', id: m[1] }
  if ((m = /^vendor\/([^/]+)/.exec(f))) return { zone: 'vendor', name: m[1] }
  if (f.startsWith('.agents/skills/')) return { zone: 'skills' }
  if (f === 'vite.config.ts' || /^tools\/(vite-|project-)[^/]+\.ts$/.test(f)) return { zone: 'build' }
  if (f.startsWith('tools/')) return { zone: 'tool' }
  return { zone: 'other' }
}
const SHARED = new Set(['studio', 'backend', 'package', 'build', 'tool'])
// The layers of a project that run inside the Studio's page. pipelines/, tests/ and tools/ are the project's own
// authoring scripts and lab pages: they may use the agents' skills and have their own DOM.
const IN_PAGE = new Set(['studio', 'runtime', 'content', 'root'])
const inPage = (z) => z.zone === 'integration' || (z.zone === 'project' && IN_PAGE.has(z.layer))

// ---------------------------------------------------------------- what installed projects call themselves
function projectsIn(root) {
  const dir = join(root, 'projects')
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(dir, e.name, 'project.json')))
    .map((e) => {
      let meta = {}
      try {
        meta = JSON.parse(readFileSync(join(dir, e.name, 'project.json'), 'utf8'))
      } catch {}
      return { id: e.name, meta, base: 'projects/' + e.name }
    })
}

/** Words that identify one project: shared code must not contain them as strings. */
export function vocabulary(root, project) {
  const words = new Set([project.id])
  if (typeof project.meta.name === 'string' && project.meta.name.length >= 4) words.add(project.meta.name)
  const sources = join(root, project.base, 'catalog/sources.json')
  if (existsSync(sources)) {
    try {
      const s = JSON.parse(readFileSync(sources, 'utf8'))
      for (const p of s.public ?? []) words.add(posix.basename(p))
      for (const page of s.pages ?? []) for (const m of page.matchAll(/[?&]item=([\w-]+)/g)) words.add(m[1])
    } catch {}
  }
  // Characters, weapons and effects: each file or folder name, and a prefix shared by several (hiyuki-*).
  const stems = []
  for (const sub of ['content/characters', 'content/weapons', 'content/effects', 'content/vfx']) {
    const d = join(root, project.base, sub)
    if (existsSync(d)) for (const n of readdirSync(d)) stems.push(n.replace(/\.[^.]+$/, '').toLowerCase())
  }
  const groups = new Map()
  for (const s of stems) groups.set(s.split('-')[0], [...(groups.get(s.split('-')[0]) ?? []), s])
  for (const group of groups.values()) {
    if (group.length > 1) {
      const parts = group.map((s) => s.split('-'))
      const common = []
      for (let i = 0; parts.every((p) => p[i] !== undefined && p[i] === parts[0][i]); i++) common.push(parts[0][i])
      if (common.join('-').length >= 5) words.add(common.join('-'))
    }
    for (const s of group) if (s.length >= 5) words.add(s)
  }
  return [...words].filter(Boolean)
}
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// A word of several parts (studio-demo, ta-hoi-yen, "Studio Demo") is distinctive: it only needs to stand apart from
// letters and digits. A single word (hiyuki, tacet, Havoc, or a project called alpha) may be ordinary language ("kênh
// alpha", "mtoon-alpha-v1"), so it counts only as a whole string or between code-like separators (/ . _ : = ? & ' "),
// never inside a sentence or a hyphenated name. A project whose id or name is one ordinary word (alpha) is named by it
// only as a project: after projects/, project= or project: ("vec4 alpha" in a shader is not about project alpha).
const wordRegex = (words, names = []) => {
  if (!words.length) return null
  const plain = new Set(names.filter((n) => !/[-\s]/.test(n)).map((n) => n.toLowerCase()))
  const sorted = [...words].sort((a, b) => b.length - a.length).map(escape)
  const compound = sorted.filter((w) => /[-\s]/.test(w))
  const single = sorted.filter((w) => !/[-\s]/.test(w) && !plain.has(w.toLowerCase()))
  const parts = []
  if (plain.size) parts.push('(?<=projects?[/=:]\\s?)(?:' + [...plain].map(escape).join('|') + ')(?![\\p{L}\\p{N}-])')
  if (compound.length) parts.push('(?<![\\p{L}\\p{N}])(?:' + compound.join('|') + ')(?![\\p{L}\\p{N}])')
  if (single.length) parts.push('(?<![\\p{L}\\p{N}\\s-])(?:' + single.join('|') + ')(?![\\p{L}\\p{N}\\s-])')
  return new RegExp(parts.join('|'), 'iu')
}

// ---------------------------------------------------------------- DOM names
function cssNames(text) {
  let t = text.replace(/\/\*[\s\S]*?\*\//g, '')
  for (let prev = ''; prev !== t; ) [prev, t] = [t, t.replace(/\{[^{}]*\}/g, ';')]
  const ids = new Set([...t.matchAll(/#(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]))
  const classes = new Set([...t.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]))
  return { ids, classes }
}
function htmlNames(text) {
  const ids = new Set([...text.matchAll(/\sid\s*=\s*["']([^"'${}]+)["']/g)].map((m) => m[1].trim()))
  const classes = new Set([...text.matchAll(/\sclass\s*=\s*["']([^"'${}]+)["']/g)].flatMap((m) => m[1].trim().split(/\s+/)))
  return { ids, classes }
}
function selectorNames(sel) {
  return {
    ids: [...sel.matchAll(/#(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]),
    classes: [...sel.replace(/\[[^\]]*\]/g, '').matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)].map((m) => m[1]),
  }
}
const LOOKUP = /^(getElementById|byId|\$|querySelector|querySelectorAll|closest|matches|press)$/
const CLASS_CALL = /^(add|remove|toggle|contains|replace)$/
const distinctive = (id) => id.length >= 5 && /[A-Z0-9-]/.test(id.slice(1))

// ---------------------------------------------------------------- the scan
export async function check(root = REPO, { repo = REPO } = {}) {
  root = resolve(root)
  const files = listFiles(root)
  const fileSet = new Set(files)
  const projects = projectsIn(root)
  const hits = []
  const docs = {}
  const seen = new Set()
  const add = (rule, file, line, detail, klass, key = detail) => {
    if (seen.has(rule + file + line + key)) return
    seen.add(rule + file + line + key)
    hits.push({ rule, file, line, detail, class: klass })
  }
  const vocab = new Map(projects.map((p) => [p.id, vocabulary(root, p)]))
  const allWords = wordRegex([...new Set([...vocab.values()].flat())], projects.flatMap((p) => [p.id, typeof p.meta.name === 'string' ? p.meta.name : '']).filter(Boolean))
  const extensions = new Set([
    ...(existsSync(join(root, 'vendor')) ? readdirSync(join(root, 'vendor'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => 'vendor/' + e.name) : []),
    ...(existsSync(join(root, 'integrations')) ? readdirSync(join(root, 'integrations'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => 'integrations/' + e.name) : []),
  ])
  let registry = null
  for (const r of [root, repo]) {
    const p = join(r, 'apps/api/registry.ts')
    if (existsSync(p)) {
      registry = await import(pathToFileURL(p).href)
      break
    }
  }
  const capabilities = registry ? Object.keys(registry.CAPABILITIES) : []

  // DOM ownership
  const studioDom = { ids: new Set(), classes: new Set() }
  const gameDom = new Map() // project id -> {ids, classes}
  const gameOf = (id) => gameDom.get(id) ?? gameDom.set(id, { ids: new Set(), classes: new Set() }).get(id)
  const merge = (into, from) => {
    from.ids.forEach((x) => into.ids.add(x))
    from.classes.forEach((x) => into.classes.add(x))
  }
  const read = (f) => readFileSync(join(root, f), 'utf8')
  for (const f of files) {
    const z = zoneOf(f)
    if (f.endsWith('.css')) {
      if (z.zone === 'studio') merge(studioDom, cssNames(read(f)))
      if (z.zone === 'project') merge(gameOf(z.id), cssNames(read(f)))
    } else if (f.endsWith('.html')) {
      if (z.zone === 'studio') merge(studioDom, htmlNames(read(f)))
    } else if (CODE.test(f) && (z.zone === 'studio' || z.zone === 'project')) {
      // ids and classes a file creates: el.id = "x", setAttribute("id", "x"), markup in a string.
      const text = read(f)
      const made = htmlNames(text)
      for (const m of text.matchAll(/\.id\s*=\s*["']([\w-]+)["']|setAttribute\(\s*["']id["']\s*,\s*["']([\w-]+)["']/g)) made.ids.add(m[1] ?? m[2])
      for (const m of text.matchAll(/className\s*=\s*["']([\w\s-]+)["']/g)) m[1].split(/\s+/).forEach((c) => c && made.classes.add(c))
      if (z.zone === 'studio') merge(studioDom, made)
      else {
        // Markup a project writes is its own only for ids; its classes may be uses of someone else's style sheet.
        made.ids.forEach((x) => gameOf(z.id).ids.add(x))
      }
    }
  }

  // Build plugins: which are switched on by a declared capability (vite.config.ts).
  const plugins = new Map() // module file -> {name, line, condition, gated}
  if (fileSet.has('vite.config.ts')) {
    const sf = ts.createSourceFile('vite.config.ts', read('vite.config.ts'), ts.ScriptTarget.Latest, true)
    const imported = new Map()
    for (const st of sf.statements)
      if (ts.isImportDeclaration(st) && st.importClause?.namedBindings && ts.isNamedImports(st.importClause.namedBindings))
        for (const e of st.importClause.namedBindings.elements) imported.set(e.name.text, st.moduleSpecifier.text)
    const visit = (n) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && imported.has(n.expression.text)) {
        const spec = imported.get(n.expression.text)
        const mod = [spec, spec + '.ts'].map((s) => posix.normalize(s.replace(/^\.\//, ''))).find((s) => fileSet.has(s))
        let condition = ''
        for (let p = n.parent, c = n; p && !ts.isSourceFile(p); c = p, p = p.parent) {
          if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && p.right === c) condition = p.left.getText(sf) + (condition ? ' && ' + condition : '')
          else if (ts.isConditionalExpression(p) && p.whenTrue === c) condition = p.condition.getText(sf)
          else if (ts.isIfStatement(p) && p.thenStatement === c) condition = p.expression.getText(sf)
          if (ts.isArrayLiteralExpression(p) || ts.isVariableDeclaration(p)) break
        }
        // Switched on by a condition around the call, or told by an argument (vfxVendor(registry.uses('vfx-library'))).
        const args = n.arguments.map((a) => a.getText(sf)).join(', ')
        const names = (s) => /capabilit/i.test(s) || capabilities.some((c) => s.includes(`'${c}'`) || s.includes(`"${c}"`))
        if (!condition && names(args)) condition = n.expression.text + '(' + args + ')'
        const gated = !!condition && names(condition)
        if (mod) plugins.set(mod, { name: n.expression.text, line: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1, condition, gated })
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }

  // ---- references
  const resolveSpec = (from, spec) => {
    spec = spec.split('?')[0].split('#')[0]
    if (!spec || /^(data:|https?:|blob:|node:)/.test(spec)) return null
    if (spec.startsWith('virtual:')) return spec
    if (spec.startsWith('.')) return posix.normalize(posix.join(posix.dirname(from), spec))
    if (spec.startsWith('/')) return spec.slice(1)
    return null // a bare package name
  }
  const PATH = /(?:^|[\s"'`(=:,])((?:\.\.?\/)*(?:projects\/[a-z0-9][\w-]*|\.agents\/skills|vendor\/[\w.-]+|integrations\/[\w-]+)(?:\/[^\s"'`)]*)?)/g
  const pathTargets = (from, text) =>
    [...text.matchAll(PATH)].map((m) => (m[1].startsWith('.') ? posix.normalize(posix.join(posix.dirname(from), m[1])) : m[1]))

  function edge(f, z, line, kind, target, spec) {
    const t = zoneOf(target)
    const klass = z.zone === 'fixture' ? 'fixture' : kind === 'type' ? 'type-only' : 'runtime'
    const detail = (kind === 'path' ? 'names ' : kind === 'type' ? 'imports type ' : 'imports ') + (spec === target ? target : spec + ' (' + target + ')')
    const isImport = kind !== 'path'
    // Into a project
    if (t.zone === 'project') {
      if (SHARED.has(z.zone) || z.zone === 'fixture') {
        if (z.zone === 'package') add('package-to-project', f, line, detail, klass)
        else add('studio-to-project', f, line, detail, klass)
      } else if (z.zone === 'project') {
        if (t.id !== z.id) add('cross-project', f, line, detail, klass)
        else if (t.layer === 'studio' && z.layer === 'content') add('content-to-studio', f, line, detail, klass)
        else if (t.layer === 'studio' && z.layer === 'runtime') add('runtime-to-studio', f, line, detail, klass)
      } else if (z.zone === 'integration' && t.id !== z.id) add('cross-project', f, line, detail, klass)
    }
    // Into an app
    if ((t.zone === 'studio' && target.startsWith('apps/')) || t.zone === 'backend' || (t.zone === 'fixture' && target.startsWith('apps/'))) {
      if (z.zone === 'package' && isImport) add('package-to-app', f, line, detail, klass)
      if ((z.zone === 'project' || z.zone === 'integration') && isImport)
        add(t.zone === 'studio' ? 'project-to-studio' : 'project-to-app', f, line, detail, klass)
    }
    // Into the agents' skills
    if (t.zone === 'skills' && z.zone !== 'tool' && z.zone !== 'fixture') {
      const plugin = plugins.get(f)
      if (z.zone === 'project' && !inPage(z)) {
        // a project's own authoring script
      } else if (isImport || ['studio', 'package', 'project', 'integration', 'backend'].includes(z.zone)) add('to-skills', f, line, detail, klass)
      else if (z.zone === 'build' && !plugin?.gated)
        add('to-skills', f, line, detail + (plugin ? `; ${plugin.name}() is switched on by ${plugin.condition || 'nothing (always)'}, not by a declared capability` : '; no capability switches this module on'), klass)
    }
    // Into an optional extension: vendor/<x>, integrations/<x>
    const ext = [...extensions].find((e) => target === e || target.startsWith(e + '/'))
    if (ext && ['studio', 'package'].includes(z.zone)) add('optional-extension', f, line, detail + ': the Studio must build without ' + ext, klass)
  }

  for (const f of files) {
    const z = zoneOf(f)
    if (!['studio', 'backend', 'fixture', 'package', 'project', 'integration', 'build', 'tool'].includes(z.zone)) continue
    if (!CODE.test(f) && !/\.(html|css)$/.test(f)) continue
    const text = read(f)
    const lineAt = (i) => text.slice(0, i).split('\n').length
    if (/\.(html|css)$/.test(f)) {
      for (const m of text.matchAll(/(?:src=|href=|@import\s+|url\()\s*["']?([^'")\s]+)/g)) {
        const t = resolveSpec(f, m[1])
        if (t) edge(f, z, lineAt(m.index), 'html', t, m[1])
      }
      if (f.endsWith('.html') && z.zone === 'project' && inPage(z)) {
        const own = gameDom.get(z.id) ?? { ids: new Set(), classes: new Set() }
        for (const m of text.matchAll(/\s(id|class)\s*=\s*["']([^"']+)["']/g))
          for (const name of m[2].trim().split(/\s+/)) {
            const studioOwns = m[1] === 'id' ? studioDom.ids.has(name) : studioDom.classes.has(name)
            const projectStyles = m[1] === 'id' ? false : own.classes.has(name)
            if (studioOwns && !projectStyles) add('studio-dom', f, lineAt(m.index), `${m[1]}="${name}" is the Studio's (${m[1] === 'id' ? '#' : '.'}${name} in apps/studio)`, 'runtime')
          }
      }
      continue
    }
    const sf = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, true)
    const lineOf = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1
    let literalHits = 0
    const own = z.zone === 'project' ? gameDom.get(z.id) ?? { ids: new Set(), classes: new Set() } : null
    const domUse = (n, kind, name, how) => {
      const key = kind + ':' + name
      if (z.zone === 'project' && inPage(z)) {
        const studioOwns = kind === 'id' ? studioDom.ids.has(name) : studioDom.classes.has(name)
        const projectOwns = kind === 'id' ? own.ids.has(name) : own.classes.has(name)
        if (studioOwns && !projectOwns) add('studio-dom', f, lineOf(n), `${how} ${kind === 'id' ? '#' : '.'}${name}, which the Studio owns`, 'runtime', key)
      } else if (z.zone === 'studio') {
        const studioOwns = kind === 'id' ? studioDom.ids.has(name) : studioDom.classes.has(name)
        const owner = [...gameDom].find(([, d]) => (kind === 'id' ? d.ids : d.classes).has(name))
        if (!studioOwns && owner) add('game-dom', f, lineOf(n), `${how} ${kind === 'id' ? '#' : '.'}${name}, created only by projects/${owner[0]}`, 'runtime', key)
      }
    }
    const visit = (n) => {
      let spec = null
      let kind = 'runtime'
      if (ts.isImportDeclaration(n)) {
        spec = n.moduleSpecifier
        const c = n.importClause
        if (c && (c.isTypeOnly || (!c.name && c.namedBindings && ts.isNamedImports(c.namedBindings) && c.namedBindings.elements.length && c.namedBindings.elements.every((e) => e.isTypeOnly)))) kind = 'type'
      } else if (ts.isExportDeclaration(n) && n.moduleSpecifier) {
        spec = n.moduleSpecifier
        if (n.isTypeOnly) kind = 'type'
      } else if (ts.isImportTypeNode(n) && ts.isLiteralTypeNode(n.argument)) {
        spec = n.argument.literal
        kind = 'type'
      } else if (ts.isCallExpression(n) && (n.expression.kind === ts.SyntaxKind.ImportKeyword || ['require', 'import.meta.glob'].includes(n.expression.getText(sf)))) {
        spec = n.arguments[0]
        kind = n.expression.kind === ts.SyntaxKind.ImportKeyword ? 'lazy' : 'runtime'
      } else if (ts.isNewExpression(n) && ['Worker', 'SharedWorker', 'URL'].includes(n.expression.getText(sf))) {
        spec = n.arguments?.[0]
      }
      const specNodes = new Set()
      if (spec) {
        for (const v of ts.isArrayLiteralExpression(spec) ? spec.elements : [spec]) {
          const s = ts.isStringLiteralLike(v) ? v.text : ts.isTemplateExpression(v) ? v.head.text : null
          if (s === null) continue
          specNodes.add(v)
          const t = resolveSpec(f, s)
          if (t) edge(f, z, lineOf(n), kind, t, s)
        }
      }
      // DOM lookups
      if (ts.isCallExpression(n) && n.arguments.length) {
        const callee = ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : ts.isIdentifier(n.expression) ? n.expression.text : ''
        const a = n.arguments[0]
        const s = ts.isStringLiteralLike(a) ? a.text : null
        if (s !== null && LOOKUP.test(callee)) {
          if (/^(getElementById|byId|\$|press)$/.test(callee)) domUse(n, 'id', s, callee + '()')
          else {
            const names = selectorNames(s)
            names.ids.forEach((x) => domUse(n, 'id', x, callee + '()'))
            names.classes.forEach((x) => domUse(n, 'class', x, callee + '()'))
          }
        }
        if (CLASS_CALL.test(callee) && ts.isPropertyAccessExpression(n.expression) && /classList$/.test(n.expression.expression.getText(sf)))
          for (const arg of n.arguments) if (ts.isStringLiteralLike(arg)) domUse(n, 'class', arg.text, 'classList.' + callee + '()')
      }
      // Strings
      if ((ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) && !specNodes.has(n) && !(n.parent && specNodes.has(n.parent))) {
        const s = n.text
        const inImport = n.parent && (ts.isImportDeclaration(n.parent) || ts.isExportDeclaration(n.parent) || ts.isExternalModuleReference(n.parent) || ts.isLiteralTypeNode(n.parent))
        if (!inImport) {
          const targets = pathTargets(f, s)
          for (const t of targets) edge(f, z, lineOf(n), 'path', t, t)
          // A path into a project is already a studio-to-project hit; the same string is not counted twice.
          if (SHARED.has(z.zone) && allWords && !targets.some((t) => zoneOf(t).zone === 'project')) {
            const m = allWords.exec(s)
            if (m) {
              const owner = [...vocab].find(([, w]) => w.some((x) => x.toLowerCase() === m[0].toLowerCase()))?.[0]
              literalHits++
              add('shared-literal', f, lineOf(n), `"${s.length > 70 ? s.slice(0, 67) + '...' : s}" names ${owner}: ${m[0]}`, 'runtime')
            }
          }
          if (z.zone === 'project') for (const name of htmlNames(' ' + s).classes) domUse(n, 'class', name, 'markup class=')
          if (z.zone === 'studio' && [...gameDom.values()].some((d) => d.ids.has(s)) && distinctive(s) && !studioDom.ids.has(s)) domUse(n, 'id', s, 'the string')
        }
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
    if (SHARED.has(z.zone) && allWords) {
      const all = text.match(new RegExp(allWords.source, 'giu'))?.length ?? 0
      if (all > literalHits) docs[f] = all - literalHits
    }
  }

  // ---- build plugins for optional extensions
  for (const [mod, p] of plugins) {
    const text = read(mod)
    const uses = [...extensions].filter((e) => text.includes("'" + e) || text.includes('"' + e) || text.includes('`' + e))
    for (const e of uses)
      if (!p.gated)
        add('optional-extension', 'vite.config.ts', p.line, `${p.name}() (${mod}) needs ${e} and is switched on by ${p.condition || 'nothing (always)'}, not by a declared capability`, 'runtime')
  }

  // ---- the shared contract: members only combat can supply
  for (const f of files.filter((f) => f.startsWith('packages/project-api/') && /\.ts$/.test(f))) {
    const sf = ts.createSourceFile(f, read(f), ts.ScriptTarget.Latest, true)
    const visit = (n) => {
      if ((ts.isInterfaceDeclaration(n) || ts.isTypeLiteralNode(n)) && n.members) {
        const owner = ts.isInterfaceDeclaration(n) ? n.name.text : ts.isTypeAliasDeclaration(n.parent) ? n.parent.name.text : 'type'
        if (!COMBAT_OWNER.test(owner)) for (const m of n.members)
          if (m.name && !m.questionToken && COMBAT.test(m.name.getText(sf)))
            add('optional-api', f, sf.getLineAndCharacterOfPosition(m.getStart(sf)).line + 1, `${owner}.${m.name.getText(sf)} is required: a project without combat cannot supply it`, 'runtime')
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }

  // ---- manifests: what the registry refuses, and capabilities an integration registers without declaring them
  const fixtureRoot = join(root, 'tests/fixtures/projects')
  const fixtures = existsSync(fixtureRoot)
    ? readdirSync(fixtureRoot, { withFileTypes: true }).filter((e) => e.isDirectory() && ['project.json', 'studio/index.ts'].some((x) => existsSync(join(fixtureRoot, e.name, x)))).map((e) => ({ id: e.name, base: 'tests/fixtures/projects/' + e.name }))
    : []
  for (const p of [...projects.map((p) => ({ id: p.id, base: p.base })), ...fixtures]) {
    const abs = join(root, p.base)
    let meta = {}
    if (existsSync(join(abs, 'project.json'))) try {
      meta = JSON.parse(readFileSync(join(abs, 'project.json'), 'utf8'))
    } catch (e) {
      add('manifest', p.base + '/project.json', 1, 'does not parse: ' + e.message, 'runtime')
      continue
    }
    if (registry && existsSync(join(abs, 'project.json'))) {
      const r = registry.parseManifest(p.id, meta, (rel) => existsSync(join(abs, rel)))
      if ('problem' in r && r.problem.status === 'invalid') add('manifest', p.base + '/project.json', 1, 'the registry refuses it: ' + r.problem.reason, 'runtime')
    }
    const declared = new Set(Array.isArray(meta.capabilities) ? meta.capabilities : [])
    const entry = join(abs, 'studio/index.ts')
    if (!existsSync(entry)) continue
    const isf = ts.createSourceFile(entry, readFileSync(entry, 'utf8'), ts.ScriptTarget.Latest, true)
    const visit = (n) => {
      if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'integration' && n.initializer && ts.isObjectLiteralExpression(n.initializer))
        for (const prop of n.initializer.properties) {
          const key = prop.name && (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) ? prop.name.text : null
          if (key && capabilities.includes(key) && !declared.has(key))
            add('manifest', p.base + '/studio/index.ts', isf.getLineAndCharacterOfPosition(prop.getStart(isf)).line + 1, `the integration registers "${key}" but project.json "capabilities" does not declare it`, 'runtime')
        }
      if ((ts.isStringLiteralLike(n)) && /^virtual:vfx-(vendor|materials)$/.test(n.text) && !declared.has('vfx-library'))
        add('manifest', p.base + '/studio/index.ts', isf.getLineAndCharacterOfPosition(n.getStart(isf)).line + 1, `uses ${n.text} but project.json "capabilities" does not declare "vfx-library"`, 'runtime')
      ts.forEachChild(n, visit)
    }
    visit(isf)
  }

  // ---- fixture projects type-check against the real packages/project-api, as if installed
  for (const p of fixtures) for (const d of typecheckFixture(root, p)) add('optional-api', d.file, d.line, d.message, 'runtime')

  // ---- exceptions
  const exceptionFile = join(root, 'tools/test/boundary-exceptions.json')
  const exceptions = existsSync(exceptionFile) ? JSON.parse(readFileSync(exceptionFile, 'utf8')).exceptions ?? [] : []
  const used = new Set()
  for (const h of hits) {
    const i = exceptions.findIndex((e) => e.rule === h.rule && e.file === h.file && h.detail.includes(e.match))
    if (i >= 0) {
      used.add(i)
      h.class = exceptions[i].class
      h.exception = exceptions[i].reason
    }
  }
  const stale = exceptions.filter((_, i) => !used.has(i))
  const violations = hits.filter((h) => FAILING.has(h.class))
  return { root, projects: projects.map((p) => p.id), fixtures: fixtures.map((p) => p.id), files: files.length, hits, violations, docs, stale }
}

/** Type-check tests/fixtures/projects/<id> as projects/<id> of `root`: its relative imports reach the real packages. */
export function typecheckFixture(root, p) {
  const base = toPosix(join(root, p.base))
  const mount = toPosix(join(root, 'projects', p.id))
  if (existsSync(mount)) return [] // installed for real: the repository's own tsc covers it
  const map = (file) => (toPosix(file).startsWith(mount + '/') ? base + toPosix(file).slice(mount.length) : file)
  const entries = []
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const abs = join(d, e.name)
      if (e.isDirectory()) walk(abs)
      else if (/\.ts$/.test(e.name)) entries.push(mount + toPosix(abs).slice(base.length))
    }
  }
  walk(base)
  if (!entries.length) return []
  const config = ts.readConfigFile(join(root, 'tsconfig.json'), ts.sys.readFile).config ?? {}
  const options = ts.convertCompilerOptionsFromJson(config.compilerOptions ?? {}, root).options
  const host = ts.createCompilerHost(options)
  const readFile = host.readFile.bind(host)
  const fileExists = host.fileExists.bind(host)
  host.readFile = (f) => readFile(map(f))
  host.fileExists = (f) => fileExists(map(f))
  const getSourceFile = host.getSourceFile.bind(host)
  host.getSourceFile = (f, ...rest) => {
    const text = host.readFile(f)
    return text === undefined ? getSourceFile(f, ...rest) : ts.createSourceFile(f, text, rest[0] ?? ts.ScriptTarget.Latest, true)
  }
  host.directoryExists = (d) => ts.sys.directoryExists(map(d)) || toPosix(d) === mount
  const program = ts.createProgram(entries, { ...options, noEmit: true }, host)
  return ts
    .getPreEmitDiagnostics(program)
    .filter((d) => d.file && toPosix(d.file.fileName).startsWith(mount + '/'))
    .map((d) => ({
      file: p.base + toPosix(d.file.fileName).slice(mount.length),
      line: d.file.getLineAndCharacterOfPosition(d.start ?? 0).line + 1,
      message: 'a project without combat does not type-check: ' + ts.flattenDiagnosticMessageText(d.messageText, ' ').slice(0, 300),
    }))
}

// ---------------------------------------------------------------- output
function counts(result) {
  const table = {}
  for (const h of result.hits) (table[h.rule] ??= {})[h.class] = ((table[h.rule] ??= {})[h.class] ?? 0) + 1
  return table
}
function print(result, report) {
  const table = counts(result)
  const doc = Object.values(result.docs).reduce((a, b) => a + b, 0)
  if (report) {
    const classes = ['runtime', 'type-only', 'fixture', 'compatibility-migration', 'registration']
    const label = { 'compatibility-migration': 'compat' }
    console.log(`Boundary report for ${result.root}: ${result.files} files, projects [${result.projects.join(', ')}], fixtures [${result.fixtures.join(', ')}]`)
    console.log('rule'.padEnd(20) + classes.map((c) => (label[c] ?? c).padStart(13)).join(''))
    for (const rule of RULES) console.log(rule.padEnd(20) + classes.map((c) => String(table[rule]?.[c] ?? 0).padStart(13)).join(''))
    console.log(`doc (comments naming a project in shared code): ${doc} in ${Object.keys(result.docs).length} files`)
  }
  for (const rule of RULES)
    for (const h of result.violations.filter((h) => h.rule === rule)) console.error(`${rule.padEnd(19)} ${h.file}:${h.line}  ${h.detail}${h.class === 'type-only' ? '  [type-only]' : ''}`)
  for (const e of result.stale) console.error(`stale exception: ${e.rule} ${e.file} "${e.match}" matches nothing; remove it from tools/test/boundary-exceptions.json`)
  const allowed = result.hits.length - result.violations.length
  console.log(`Cross-boundary references: ${result.violations.length} (${RULES.filter((r) => result.violations.some((h) => h.rule === r)).map((r) => r + ' ' + result.violations.filter((h) => h.rule === r).length).join(', ') || 'none'}); ${allowed} allowed by class or exception; ${result.stale.length} stale exceptions`)
}

// Seeded cases: each tests/fixtures/boundary/<case>/ is a small tree with expect.json:
//   { "expect": [{ "rule": "...", "match": "..." }], "only": true }  every expected hit is found as a violation; with
//   "only", no violation of any other rule appears (a clean case expects [] and catches false alarms).
async function selfTest() {
  const dir = join(REPO, 'tests/fixtures/boundary')
  let failed = 0
  for (const name of readdirSync(dir).sort()) {
    const root = join(dir, name)
    if (!existsSync(join(root, 'expect.json'))) continue
    const want = JSON.parse(readFileSync(join(root, 'expect.json'), 'utf8'))
    const r = await check(root, { repo: REPO })
    const problems = []
    for (const e of want.expect) if (!r.violations.some((h) => h.rule === e.rule && h.detail.includes(e.match ?? ''))) problems.push(`not caught: ${e.rule} "${e.match ?? ''}"`)
    if (want.only) for (const h of r.violations) if (!want.expect.some((e) => e.rule === h.rule)) problems.push(`false alarm: ${h.rule} ${h.file}:${h.line} ${h.detail}`)
    console.log(`${problems.length ? 'FAIL' : 'ok  '} ${name}: ${want.note ?? ''}`)
    for (const p of problems) console.log('       ' + p)
    if (problems.length) {
      failed++
      for (const h of r.violations) console.log(`       seen ${h.rule} ${h.file}:${h.line} ${h.detail}`)
    }
  }
  console.log(failed ? `${failed} seeded cases failed` : 'every seeded case caught')
  return failed
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  if (args.includes('--self-test')) process.exitCode = (await selfTest()) ? 1 : 0
  else {
    const at = args.indexOf('--root')
    const result = await check(at >= 0 ? resolve(args[at + 1]) : REPO)
    if (args.includes('--json')) console.log(JSON.stringify({ ...result, counts: counts(result) }, null, 1))
    else print(result, args.includes('--report'))
    process.exitCode = result.violations.length || result.stale.length ? 1 : 0
  }
}
