// Are the documents still true? Checks README.md, AGENTS.md, docs/**/*.md and every tracked .md under
// .agents/skills, pipelines, projects and LICENSES (a skill's own paths may be written from
// its folder, so `references/x.md` in .agents/skills/<name>/ counts when it is there):
//   - every path in backticks or in a command exists (placeholders such as <name> or * are skipped);
//   - every file named without its folder exists somewhere in the project;
//   (in the avatar skills, a character folder's work/ paths and CAPITAL placeholders are skipped);
//   - every relative link points at a file;
//   - every ?switch in backticks is read somewhere in Studio;
//   - every `npm run x` is a script in package.json;
//   - the clip and triangle counts in a table of models match the files, in whichever document it stands;
//   - in the numbered steps of the docs site (<Steps>), every name in bold is a text of the Studio in that page's language:
//     a reader looks for it on the screen, word for word.
// Paths into folders outside git (work/, assets/, dist/, exports/) are checked only where that folder
// is there, so a fresh clone passes. work/ also holds what the gate writes (logs, builds, test output),
// so it counts as there only with the pipeline data in it: work/hiyuki-katana.
// A physical copy of the Studio without projects/ or public/ (tests/projects-matrix.mjs) skips the facts
// only an absent package can prove: its paths and links, file names and ?switches nothing left in the tree reads.
// Outside a git checkout the tracked .md files are the ones on disk. In the git checkout nothing is skipped, but for one
// block of docs/README.md: the list of a package's own documents, between <!-- <id> --> and <!-- /<id> -->, where
// projects/<id> is not there. Those pages leave with the package; any other page that names one of them is still wrong.
//   node tools/test/docs.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const at = (p) => join(root, p)
const read = (p) => readFileSync(at(p), 'utf8')

const walk = (dir) => !existsSync(at(dir)) ? [] : readdirSync(at(dir), { withFileTypes: true }).filter(e => !['node_modules', '.astro'].includes(e.name) && !e.isSymbolicLink()).flatMap((e) => (e.isDirectory() ? walk(dir + '/' + e.name) : [dir + '/' + e.name]))
// Tracked files only: untracked skills someone keeps beside the repo are theirs, not the project's.
const own = ['.agents/skills', 'pipelines', 'projects', 'LICENSES']
let top = ''
try { top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch {}
// In this repository's own git checkout every tracked path must be there. Outside one (a physical copy of the Studio,
// tests/projects-matrix.mjs) a package that was left out is not an error.
const isRepo = !!top && resolve(top) === resolve(root)
const tracked = (isRepo
  ? execFileSync('git', ['ls-files', '--', ...own], { cwd: root, encoding: 'utf8' }).split('\n')
  : own.flatMap(walk)).filter((f) => f.endsWith('.md'))
// Paths into a project or asset folder this checkout does not have.
const uninstalled = (p) => {
  const head = /^projects\/[^/]+/.exec(p)?.[0] ?? /^(projects|public)(?=\/|$)/.exec(p)?.[0] ?? null
  return !isRepo && head !== null && !existsSync(at(head))
}
let skipped = 0
// The written pages of the docs site; what it copies out of docs/ is .md and read there. Its links are addresses, which
// tests/docs-site.mjs follows.
const site = walk('apps/docs/src/content').filter((f) => f.endsWith('.mdx'))
const docs = ['README.md','AGENTS.md',...walk('docs').filter(f => f.endsWith('.md')), ...tracked, ...site]
// A copy is partial when a project the docs describe is not in it: then names that only that package
// defines (a file name, a ?switch) cannot be proven here.
const partial = !isRepo && docs.some((d) => [...read(d).matchAll(/\bprojects\/[a-z0-9][\w-]*(?=\/)/g)].some((m) => uninstalled(m[0])))
const skillDir = (doc) => doc.match(/^\.agents\/skills\/[^/]+/)?.[0]
const exists = (doc, path) => existsSync(at(path)) || (skillDir(doc) !== undefined && existsSync(at(skillDir(doc) + '/' + path)))
// The avatar skills (the ones packages/avatar/PROVENANCE.json lists) run inside a character folder: their
// work/ paths and the placeholders in capitals (CHARACTER, CONFIG.json) are that folder's, not the repo's.
const avatarSkills = new Set(JSON.parse(read('packages/avatar/PROVENANCE.json')).files.map((f) => skillDir(f.repo)).filter(Boolean))
const inCharacter = (doc, path) => avatarSkills.has(skillDir(doc)) && (path.startsWith('work/') || /^[A-Z][A-Z_-]*\.\w+$/.test(path))
const source = [...walk('apps/studio'), ...walk('packages'), ...walk('projects')].filter((f) => f.endsWith('.ts')).map(read).join('\n')
const scripts = JSON.parse(read('package.json')).scripts
const UNTRACKED = { work: 'work/hiyuki-katana', assets: 'assets', dist: 'dist', exports: 'exports' }
// Written by a command the document gives, so absent until someone runs it.
const OUTPUTS = /^(work\/(logs|dist-mine|qx-out|mocap|\.perf-lock|sanctuary\.glb|g7-base)|tools\/blender\/out|projects\/studio-demo\/pipelines\/blender\/out)/

const names = new Set(['apps/studio', 'apps/api', 'apps/mcp', 'apps/worker', 'packages', 'pipelines', 'projects', 'tests', 'tools', 'public', '.agents'].flatMap(walk).map((f) => f.split('/').pop()))

// What the Studio writes on the screen, by language: its dictionary, the list of projects (index.html), and what stands in
// the code or in a project's file as it is, the same in both. `{name}` in a text of the dictionary is any word,
// and a page may stop before it: "Put on frame" for "Put on frame {n} of {clip}".
const words = { en: new Set(), vi: new Set() }, forms = { en: [], vi: [] }
const learn = (lang, text) => {
  words[lang].add(text.trim())
  const stem = text.split('{')[0].trim()
  if (stem.length > 5) words[lang].add(stem)
  if (/\{\w+\}/.test(text) && text.replace(/\{\w+\}/g, '').trim().length > 5) forms[lang].push(new RegExp(`^${text.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '.+')}$`))
}
for (const part of Object.values(JSON.parse(read('apps/studio/lang/vi.json')))) for (const [en, vi] of Object.entries(part)) { learn('en', en); learn('vi', vi) }
const front = read('index.html')
for (const [, lang, text] of front.matchAll(/data-l="(en|vi)"[^>]*>([^<]+)</g)) learn(lang, text)
const written = source + front + walk('projects').filter((f) => /^projects\/[^/]+\/project\.json$/.test(f)).map(read).join('\n')
const onScreen = (lang, name) => ['', '…', '.'].some((end) => words[lang].has(name + end)) || forms[lang].some((form) => form.test(name))
  || ["'", '"', '`'].some((q) => written.includes(q + name + q)) || written.includes(`>${name}<`)

// The lines of docs/README.md that list the documents of a package this checkout does not have.
const elsewhere = (doc, text) => doc !== 'docs/README.md' ? text : text.replace(/^<!-- ([a-z][a-z0-9-]*) -->\r?\n[\s\S]*?^<!-- \/\1 -->\r?$/gm, (block, id) => existsSync(at('projects/' + id)) ? block : block.replace(/[^\n]/g, ''))

const problems = []
let checked = 0
const expect = (ok, doc, line, what) => { checked++; if (!ok) problems.push(`${doc}:${line}  ${what}`) }

function glb(path) {
  const buf = readFileSync(at(path))
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'))
  const triangles = (json.meshes ?? []).flatMap((m) => m.primitives).reduce((n, p) => n + (p.indices === undefined ? 0 : json.accessors[p.indices].count / 3), 0)
  return { clips: json.animations?.length ?? 0, triangles }
}

for (const doc of docs) {
  let fenced = false, steps = false
  elsewhere(doc, read(doc)).split(/\r?\n/).forEach((text, i) => {
    const line = i + 1
    if (text.startsWith('```') || text.trim().startsWith('```')) { fenced = !fenced; return }
    if (doc.endsWith('.mdx') && /<\/?Steps>/.test(text)) steps = text.includes('<Steps>')
    if (steps && !fenced) for (const [, name] of text.matchAll(/\*\*([^*]+)\*\*/g)) {
      const ok = onScreen(doc.includes('/docs/vi/') ? 'vi' : 'en', name.replace(/[.:]$/, ''))
      if (!ok && partial) skipped++
      else expect(ok, doc, line, `the Studio has no text "${name}"`)
    }
    const code = fenced ? [text] : [...text.matchAll(/`([^`]+)`/g)].map((m) => m[1])
    for (const part of code) {
      for (const run of part.matchAll(/npm run ([\w:-]+)/g)) expect(run[1] in scripts, doc, line, `no npm script "${run[1]}"`)
      for (const word of part.split(/[\s"'=]+/)) {
        const path = word.replace(/^\$PWD\//, '').replace(/[),;:.]+$/, '').replace(/\/$/, '')
        if (inCharacter(doc, path)) continue
        if (!fenced && doc.startsWith('apps/docs/') && /^[\w-]+\.(json|glb)$/.test(path)) continue // a page for users names what a command writes and what a reader's own project holds
        if (!fenced && /^[\w-]+\.(ts|mjs|py|css|sh|glb|json|html)$/.test(path) && !exists(doc, path) && partial && !names.has(path)) { skipped++; continue }
        if (!fenced && /^[\w-]+\.(ts|mjs|py|css|sh|glb|json|html)$/.test(path) && !exists(doc, path)) expect(names.has(path) || doc === 'docs/overview/current-state.md', doc, line, `no file named ${path}`)
        if (!/^(apps|packages|pipelines|projects|src|tools|tests|work|public|assets|scripts|exports|docs|dist|\.agents)\/[\w./-]+$/.test(path)) continue
        if (path === 'public/assets') continue // how a catalogue names a package's own public folder; what stands under it is checked
        if (word.includes('<') || OUTPUTS.test(path) || /^(projects|public\/assets)\/harbour\//.test(path)) continue // harbour: the package the docs site makes up as its example
        if (uninstalled(path)) { skipped++; continue }
        const outside = Object.keys(UNTRACKED).find((d) => path.startsWith(d + '/'))
        if (outside && !existsSync(at(UNTRACKED[outside]))) continue
        expect(exists(doc, path), doc, line, `missing ${path}`)
      }
      for (const flag of fenced ? [] : part.matchAll(/[?&]([a-zA-Z]+)/g)) {
        if (!part.startsWith('?') && !part.startsWith('http')) continue
        const key = flag[1]
        const used = new RegExp(`(has|get)\\(\\s*["']${key}["']|["']${key}["']\\]?\\.some|\\[\\?&\\]\\(?[\\w=|]*\\b${key}\\b|\\[[^\\]]*["']${key}["'][^\\]]*\\]\\.some`).test(source)
        if (!used && partial) { skipped++; continue }
        expect(used, doc, line, `no ?${key} in Studio, packages or projects`)
      }
    }
    for (const link of fenced ? [] : text.matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
      if (/^[a-z]+:/.test(link[1]) || (doc.endsWith('.mdx') && link[1].startsWith('/'))) continue
      if (uninstalled(resolve(dirname(at(doc)), link[1]).slice(root.length + 1).replaceAll('\\', '/'))) { skipped++; continue }
      expect(existsSync(resolve(dirname(at(doc)), link[1])), doc, line, `broken link ${link[1]}`)
    }
    const row = text.match(/^\| `(public\/assets\/[^`]+\.glb)` \| (\d+) \| ([\d,]+) \|/)
    if (row && existsSync(at(row[1]))) {
      const real = glb(row[1])
      expect(real.clips === +row[2], doc, line, `${row[1]} has ${real.clips} clips, not ${row[2]}`)
      expect(real.triangles === +row[3].replace(/,/g, ''), doc, line, `${row[1]} has ${real.triangles.toLocaleString('en-US')} triangles, not ${row[3]}`)
    }
  })
}
if (problems.length) console.log(problems.join('\n'))
console.log(`${docs.length} documents, ${checked} facts checked, ${problems.length} wrong` + (skipped ? `, ${skipped} about packages not in this checkout skipped` : ''))
process.exitCode = problems.length ? 1 : 0
