#!/usr/bin/env node
// The Studio's hooks (docs/development/studio-hooks.md) against the tests that hold on to them. Node only, no build.
//   node tools/test/studio-hooks.mjs              exit 1 when a rule below fails
//   node tools/test/studio-hooks.mjs --self-test  the same rules on planted faults
// Rules, on tests/ and projects/*/tests/:
//   documented  every data-* attribute a test looks for or reads (a [data-x] selector, dataset.x, getAttribute("data-x"))
//               is in the page as `data-x`; so is every value of the closed lists below (data-hook, data-dialog, data-tick)
//   exact       every value of a closed list the page has is in the source, and every one in the source is in the page
//   classes     no test looks for one of the Studio's classes: they are styling and change freely. Add
//               `data: { hook: "<name>" }` to the element (a `name` to a dialog) and a row to the page
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const PAGE = 'docs/development/studio-hooks.md'
/** Attributes that are not the Studio's: a test puts them on the page itself, or its fixture does. */
const OWN = new Set(['data-focus-probe', 'data-tabid', 'data-test-fail', 'data-fixture', 'data-started', 'data-sweep'])
/** Classes of parts that are gone. A test may say they stay gone; none may be in the source. */
const RETIRED = ['st-ck-dev', 'st-ck-panel', 'st-coming', 'st-drawers', 'st-kitmark', 'st-vrm', 'st-vrm-slot', 'vx-stage']
/** The prefixes of the Studio's classes, and its bare state and row classes when they stand in a selector. */
const CLASS = /\.((?:st|sh|ui|av|avl|bt|ch|hyk|insp|lab|pe|pf|project|qa|rig|sfx|sk|skill|vx)-[a-z0-9-]*[a-z0-9])(?![\w-])(?!\.(?:ts|mjs|js|css|json|md)\b)/g
const BARE = /(?:^|[\s\])>+~,])\.(on|chips)(?![\w-])/g

const kebab = (s) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())
/** The strings of a source, comment lines left out. */
const literals = (text) =>
  text.split(/\r?\n/).flatMap((line, i) => (/^\s*(\/\/|\*|\/\*)/.test(line) ? [] : (line.match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*(?:`|$)/g) ?? []).map((s) => [i + 1, s.slice(1)])))

/** What a test file uses: attribute names, values of the closed lists, classes. */
function used(text) {
  const names = [], values = [], classes = []
  text.split(/\r?\n/).forEach((line, i) => {
    if (/^\s*(\/\/|\*)/.test(line)) return
    for (const [, n] of line.matchAll(/\.dataset\??\.([a-zA-Z]\w*)/g)) names.push([i + 1, 'data-' + kebab(n)])
    for (const [, n] of line.matchAll(/\[(data-[a-z][a-z0-9-]*)(?=[\]=^$*~|])/g)) names.push([i + 1, n])
    for (const [, n] of line.matchAll(/ttribute\(['"](data-[a-z][a-z0-9-]*)['"]/g)) names.push([i + 1, n])
    for (const [, c] of line.matchAll(/classList\??\.contains\(['"]((?:st|sh|ui|av|avl|bt|ch|hyk|insp|lab|pe|pf|project|qa|rig|sfx|sk|skill|vx)-[a-z0-9-]+)['"]\)/g)) classes.push([i + 1, c])
    for (const [, n, v] of line.matchAll(/\[(data-(?:hook|dialog|tick))=\\?["']?([a-z][a-z0-9-]*)/g)) values.push([i + 1, n, v])
  })
  for (const [at, s] of literals(text)) {
    for (const [, c] of s.matchAll(CLASS)) classes.push([at, c])
    for (const [, c] of s.matchAll(BARE)) classes.push([at, c])
  }
  return { names, values, classes }
}
/** The values of the closed lists the Studio puts on its elements. */
function given(text) {
  const out = { 'data-hook': [], 'data-dialog': [], 'data-tick': [] }
  for (const [, v] of text.matchAll(/(?:(?<![\w.])hook: |\.dataset\.hook = |"data-hook": )"([a-z][a-z0-9-]*)"/g)) out['data-hook'].push(v)
  for (const [, body] of text.matchAll(/\bdialog\(\{((?:(?!\n {0,6}\}\)).)*?)\bclassName:/gs)) for (const [, v] of body.matchAll(/\bname: ["']([a-z][a-z0-9-]*)["']/g)) out['data-dialog'].push(v)
  // A dialog with no class of its own: its name after its title, or after the line under the title.
  for (const [, v] of text.matchAll(/\bdialog\(\{\s*(?:kind: "\w+",\s*)?title: (?:t\("[^"]*"(?:, (?:"[^"]*"|\{[^}]*\}))?\)|\w+),\s*(?:description: t\("[^"]*"(?:, \{[^}]*\})?\),\s*)?name: "([a-z][a-z0-9-]*)"/g)) out['data-dialog'].push(v)
  // The window of a request for an agent (apps/studio/agent/window.ts), with the question before it is thrown away.
  for (const [, body] of text.matchAll(/\brequestWindow\(\{(.*?)\n {0,6}\}\)/gs)) for (const [, v] of body.matchAll(/\bname: "([a-z][a-z0-9-]*)"/g)) out['data-dialog'].push(v)
  for (const [, v] of text.matchAll(/dataset\.dialog = "([a-z][a-z0-9-]*)"/g)) out['data-dialog'].push(v)
  if (/data: \{ tick: /.test(text)) for (const [, v] of text.matchAll(/\bmark\("([a-z]+)", /g)) out['data-tick'].push(v)
  return out
}
/** The page's own lists: `data-x` anywhere, and the values in the first column of the table under each list's heading. */
function documented(page, installed = () => true) {
  const names = new Set([...page.matchAll(/data-[a-z](?:[a-z0-9-]*[a-z0-9])?/g)].map((m) => m[0]))
  const values = {}
  for (const list of ['data-hook', 'data-dialog', 'data-tick']) {
    const at = page.search(new RegExp(`^##+ .*\`${list}\``, 'm'))
    const part = at < 0 ? '' : page.slice(at + 3).split(/^##/m)[0]
    values[list] = new Set(part.split(/\r?\n/).filter((l) => l.startsWith('| `') && installed(/[`*]projects\/([\w-]+)\//.exec(l)?.[1])).flatMap((l) => [...l.split('|')[1].matchAll(/`([^`]+)`/g)].map((m) => m[1])))
  }
  return { names, values }
}

function check({ page, tests, source, projects = [] }) {
  const faults = []
  const doc = documented(page)
  const have = { 'data-hook': new Set(), 'data-dialog': new Set(), 'data-tick': new Set() }
  for (const [file, text] of source) {
    const g = given(text)
    for (const list in have)
      for (const v of g[list]) {
        have[list].add(v)
        if (!doc.values[list].has(v)) faults.push(`${file}: ${list}="${v}" is not in the ${list} table of ${PAGE}`)
      }
    for (const c of RETIRED) if (new RegExp(`(?<![\\w-])${c}(?![\\w-])`).test(text)) faults.push(`${file}: the class ${c} is back; take it off RETIRED`)
  }
  // A row that names a project (*projects/<id>/*) is that project's: nothing to look for where it is not installed.
  const here = documented(page, (id) => !id || projects.includes(id))
  for (const list in have) for (const v of here.values[list]) if (!have[list].has(v)) faults.push(`${PAGE}: ${list}="${v}" is on no element of the Studio`)
  for (const [file, text] of tests) {
    const u = used(text)
    for (const [at, n] of u.names) if (!OWN.has(n) && !doc.names.has(n)) faults.push(`${file}:${at}: ${n} is not in ${PAGE}`)
    for (const [at, list, v] of u.values) if (!doc.values[list].has(v) && ![...doc.values[list]].some((x) => x.startsWith(v) && text.includes(`${list}^=`))) faults.push(`${file}:${at}: ${list}="${v}" is not in ${PAGE}`)
    for (const [at, c] of u.classes) if (!RETIRED.includes(c)) faults.push(`${file}:${at}: looks for the class .${c}; use a hook (${PAGE}, "Named parts")`)
  }
  return { faults: [...new Set(faults)], hooks: have['data-hook'].size, names: new Set(tests.flatMap(([, t]) => used(t).names.map((x) => x[1]))).size }
}

const SKIP = new Set(['node_modules', 'fixtures', 'dist', 'work'])
function read(dir, ends) {
  if (!fs.existsSync(path.join(ROOT, dir))) return []
  return fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const at = dir + '/' + e.name
    return e.isDirectory() ? (SKIP.has(e.name) ? [] : read(at, ends)) : ends.test(e.name) ? [[at, fs.readFileSync(path.join(ROOT, at), 'utf8')]] : []
  })
}

if (process.argv.includes('--self-test')) {
  const page = '`data-ui`\n## Named parts: `data-hook`\n| `tree` | x |\n| `gone` | x |\n| `theirs` | `projects/other/` |\n## Dialogs: `data-dialog`\n| `note` | x |\n## Marks: `data-tick`\n| `hit` | x |\n'
  const source = [['a.ts', 'h("nav", { data: { hook: "tree" } }); h("i", { data: { hook: "new" } }); dialog({ title, name: "note", className: "x" }); h("i", { data: { tick: kind } }); mark("hit", t, "x"); "st-vrm"']]
  const tests = [['t.mjs', `$('.st-tree [data-ui="a"]'); $('[data-nope]'); el.dataset.alsoNot; $('[data-hook="tree"]'); $('[data-hook="lost"]'); $('[data-ui="b"].on'); $('#studio .st-drawers'); el.classList.contains('st-group'); import './studio-ui.mjs'`]]
  const { faults } = check({ page, tests, source })
  const want = ['hook="new" is not', 'st-vrm is back', 'hook="gone" is on no', 'data-nope', 'data-also-not', 'hook="lost"', '.st-tree;', '.on;', '.st-group;']
  const missed = want.filter((w) => !faults.some((f) => f.includes(w)))
  if (missed.length || faults.length !== want.length) {
    console.error('studio-hooks self-test: missed ' + JSON.stringify(missed) + '\n' + faults.join('\n'))
    process.exit(1)
  }
  console.log(`studio-hooks self-test: ${want.length} planted faults found, nothing else`)
}
const projects = fs.existsSync(path.join(ROOT, 'projects')) ? fs.readdirSync(path.join(ROOT, 'projects')) : []
const tests = [...read('tests', /\.mjs$/), ...projects.flatMap((p) => read(`projects/${p}/tests`, /\.mjs$/))]
const source = [...read('apps/studio', /\.ts$/), ...read('packages', /\.ts$/), ...projects.flatMap((p) => read(`projects/${p}/studio`, /\.ts$/))]
const { faults, hooks, names } = check({ page: fs.readFileSync(path.join(ROOT, PAGE), 'utf8'), tests, source, projects })
for (const f of faults) console.error('  ' + f)
console.log(`studio-hooks: ${tests.length} test files use ${names} data-* attributes, ${hooks} named parts; ${faults.length} to fix`)
process.exitCode = faults.length ? 1 : 0
