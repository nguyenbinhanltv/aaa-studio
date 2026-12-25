// The interface's words in two languages (docs/planning/languages.md, apps/studio/lang/index.ts). Reads the code's syntax
// tree; needs no build and no browser.
//   node tools/test/words.mjs            every check; exit 1 when one fails
//   node tools/test/words.mjs --write    then keep today's lower counts of Vietnamese left in the code (never higher ones)
//   node tools/test/words.mjs --list <folder>   the Vietnamese texts still in the code there
// Checks:
//   - every t() and tn() is given literal texts, and vi.json has each of them with the same {values};
//   - vi.json has no entry that nothing uses, and the same English in two blocks says the same Vietnamese;
//   - an English text holds no Vietnamese letter;
//   - a count in a Vietnamese text is grouped by a narrow space (1 650 ms), as int() writes it: a dot reads as a decimal;
//   - decimals have a point there too (2.5 cm), as num() and measure() write them and as they are typed;
//   - a percent has no space before its sign, in either language (60%);
//   - a frame of a clip, a video or the picture is "frame" in Vietnamese too, as the transport says it (.agents/skills/studio-ui/references/terms.md);
//   - the Vietnamese texts left outside vi.json, counted per folder, never grow (tools/test/words.json): a new text goes
//     through t(). A line ending in `words: name` (a name) or `words: both` (both languages stand there)
//     is not counted, nor is a page's text marked data-l="vi", data-vi or lang="vi" (projects/studio-demo/landing/).
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'

const VI = 'apps/studio/lang/vi.json'
const LEFT = 'tools/test/words.json'
const MARKED = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i
// Words that Vietnamese writes with no mark at all: some only when they are the whole text, some anywhere in it.
const PLAIN = /^(Kho foley|Cam|Cao|Khoanh|Ngang|Quay|Rung|Tia|Vui|Xanh)$/
const PLAIN_IN = /(?<![\w./#-])(ghi socket|khi|khung|mang|nghe|rung camera|sau|soi|theo|trong|tua|vung|xem|xoay|xong)(?![\w./-])/i
// Where a frame may be "khung": the hold of a fight's move, a dossier's accent and hero frames, a frame round a picture, names.
const KHUNG = /về khung|giữ khung|khung đang giữ|khung cần về|khung nào đang giữ|khung (nhấn|chính|xương|va chạm|vẽ|phòng|nhìn)|cỡ khung|một khung ở góc|khung của bước|hợp đồng khung hình/gi
const LETTER = { test: (text) => MARKED.test(text) || PLAIN.test(text) || PLAIN_IN.test(text) }
const args = process.argv.slice(2)
const problems = []
const fail = (text) => problems.push(text)

// What a person sees: the Studio, its pages, the installed projects' interface and content. Pipelines print to a terminal; the
// docs site has no t(): it says its few words in both languages where it uses them (tests/docs-site.mjs).
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'apps', 'packages', 'projects', 'index.html', 'editor.html'], { encoding: 'utf8', maxBuffer: 1e8 })
  .split('\n')
  .filter((f) => /\.(ts|html)$/.test(f) && !/^apps\/docs\/|\/(tests?|pipelines|node_modules)\/|\.d\.ts$/.test(f))
const folder = (f) => {
  const p = f.split('/')
  if (p.length === 1) return '.'
  return p.slice(0, Math.min(p.length - 1, p[0] === 'projects' ? 4 : 3)).join('/')
}

const used = new Map() // the entry's name in vi.json → where it is used first
const left = {}
let both = 0 // say(): a project's texts, both languages in the code
const listed = []
const valuesOf = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join()
for (const f of files) {
  const text = readFileSync(f, 'utf8')
  const lines = text.split(/\r?\n/)
  const count = (at, what) => {
    if (!LETTER.test(what) || /words: (name|both)\s*(-->|\*\/)?\s*$/.test(lines[at])) return
    left[folder(f)] = (left[folder(f)] ?? 0) + 1
    listed.push(`${f}:${at + 1}  ${what.replace(/\s+/g, ' ').trim().slice(0, 140)}`)
  }
  if (f.endsWith('.html')) {
    lines.forEach((line, i) => /data-l="vi"|data-vi=|lang="vi"/.test(line) || count(i, line))
    continue
  }
  if (/^\/\/ words: list\r?$/m.test(text)) continue // names in both languages, one list
  const source = ts.createSourceFile(f, text, ts.ScriptTarget.Latest, true)
  const where = (node) => source.getLineAndCharacterOfPosition(node.getStart()).line
  const speaks = /from\s*["'][./\w]*\/lang(\/index)?["']/.test(text) || (f.startsWith('apps/studio/lang/') && /from\s*["']\.\/index["']/.test(text)) // t is the Studio's, not a callback's argument
  const literal = (node) => (node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : null)
  const says = /from\s*["'][./\w]*\/project-api\/words["']/.test(text)
  const parts = (n) => (literal(n) !== null ? [literal(n)] : n && ts.isTemplateExpression(n) ? [n.head.text, ...n.templateSpans.map((s) => s.literal.text)] : null)
  const walk = (node) => {
    // A project's own words, both languages in one call. A name it keeps in English is a name it has in Vietnamese.
    if (says && ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'say') {
      const place = `${f}:${where(node) + 1}`
      const [en, vi] = node.arguments.map(parts)
      if (!en || !vi) fail(`${place}: say() needs both texts written out`)
      else {
        both++
        if (en.length !== vi.length) fail(`${place}: say() has other values in its two texts`)
        const kept = new Set(vi.join(' ').split(/[^\p{L}]+/u))
        const odd = en.join(' ').split(/[^\p{L}]+/u).filter((w) => MARKED.test(w) && !kept.has(w))
        if (odd.length) fail(`${place}: the English text has Vietnamese words: ${odd.join(' ')}`)
      }
      for (const a of node.arguments) if (ts.isTemplateExpression(a)) a.templateSpans.forEach((s) => walk(s.expression))
      return
    }
    if (speaks && ts.isCallExpression(node) && ts.isIdentifier(node.expression) && /^tn?$/.test(node.expression.text) && !shadowed(node, node.expression.text)) {
      const place = `${f}:${where(node) + 1}`
      const many = node.expression.text === 'tn'
      const texts = (many ? [node.arguments[0], node.arguments[1]] : [node.arguments[0]]).map(literal)
      if (texts.includes(null)) fail(`${place}: ${node.expression.text}() needs its text written out`)
      else {
        const meaning = many ? null : literal(node.arguments[1])
        for (const english of texts) if (LETTER.test(english)) fail(`${place}: the English text has Vietnamese letters: ${english}`)
        const key = texts.at(-1) + (meaning === null ? '' : ' @' + meaning)
        if (!used.has(key)) used.set(key, place)
      }
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) count(where(node), node.text)
    else if (ts.isTemplateExpression(node)) count(where(node), [node.head, ...node.templateSpans.map((s) => s.literal)].map((x) => x.text).join('…'))
    ts.forEachChild(node, walk)
  }
  walk(source)
}
/** A parameter or a variable of the same name closer than the import: (t) => …, for (const t of …). */
function shadowed(node, name) {
  for (let n = node.parent; n; n = n.parent) {
    if (n.parameters?.some((p) => p.name.getText() === name)) return true
    const list = ts.isForOfStatement(n) || ts.isForStatement(n) || ts.isForInStatement(n) ? [n.initializer] : ts.isBlock(n) ? n.statements.filter(ts.isVariableStatement).map((s) => s.declarationList) : []
    if (list.some((l) => l && ts.isVariableDeclarationList(l) && l.declarations.some((d) => d.name.getText() === name))) return true
  }
  return false
}

const blocks = JSON.parse(readFileSync(VI, 'utf8'))
const entries = new Map()
for (const [block, words] of Object.entries(blocks))
  for (const [english, vietnamese] of Object.entries(words)) {
    if (entries.has(english) && entries.get(english) !== vietnamese) fail(`${VI}: "${english}" has two translations; give one of them a meaning ("${english} @…")`)
    entries.set(english, vietnamese)
    if (!vietnamese.trim()) fail(`${VI} ${block}: "${english}" is empty`)
    if (/(?<![\d,.])\d+,\d+(?![\d,])/.test(vietnamese)) fail(`${VI} ${block}: "${vietnamese}" has a decimal comma; use a point`)
    for (const text of [english, vietnamese]) if (/[\d}][ \u00a0\u202f]%/.test(text)) fail(`${VI} ${block}: "${text}" has a space before %`)
    if (/(?<![\w.,])[1-9]\d{0,2}(?:\.\d{3})+(?![\d.,]*\d|\s?s\b)/.test(vietnamese)) fail(`${VI} ${block}: "${vietnamese}" groups a count with a dot; use U+202F`)
    if (/\bframes?\b/i.test(english) && /khung/i.test(vietnamese.replace(KHUNG, ''))) fail(`${VI} ${block}: "${vietnamese}" says khung for a frame; write frame`)
    if (!used.has(english)) fail(`${VI} ${block}: nothing uses "${english}"`)
    if (valuesOf(english) !== valuesOf(vietnamese)) fail(`${VI} ${block}: "${english}" and its translation hold other values`)
  }
for (const [english, place] of used) if (!entries.has(english)) fail(`${place}: ${VI} has no "${english}"`)

const known = JSON.parse(readFileSync(LEFT, 'utf8'))
for (const [at, n] of Object.entries(left)) if (n > (known.left[at] ?? 0)) fail(`${at}: ${n} Vietnamese texts in the code, ${known.left[at] ?? 0} allowed; write the English in t() and the Vietnamese in ${VI} (node tools/test/words.mjs --list ${at})`)

if (args[0] === '--list') console.log(listed.filter((l) => !args[1] || folder(l.split(':')[0]) === args[1]).join('\n'))
const total = Object.values(left).reduce((a, b) => a + b, 0)
if (args.includes('--write')) {
  const next = Object.fromEntries(Object.entries(left).filter(([at]) => (known.left[at] ?? 0) > 0 || known.fresh).map(([at, n]) => [at, known.fresh ? n : Math.min(n, known.left[at])]).sort(([a], [b]) => (a < b ? -1 : 1)))
  writeFileSync(LEFT, JSON.stringify({ _about: known._about, left: next }, null, 2) + '\n')
}
for (const p of problems) console.error(p)
console.log(`${used.size + both} texts in two languages, ${total} still only in Vietnamese, ${problems.length} problems`)
process.exitCode = problems.length ? 1 : 0
