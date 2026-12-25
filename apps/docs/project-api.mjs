// The pages about packages/project-api, what a project's code and the Studio say to each other: made from the types and
// their comments, so a page cannot say something else than the code. Called by sync.mjs.
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { API } from './nav.mjs'

const root = resolve(import.meta.dirname, '../..'), folder = 'packages/project-api/'

// The code's comments call the parts of the Studio by their Vietnamese names; the page has the English ones of the screen.
const words = Object.values(JSON.parse(readFileSync(resolve(root, 'apps/studio/lang/vi.json'), 'utf8'))).flatMap(Object.entries)
const VIETNAMESE = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹáàãéèíìóòõúùý]/i
const english = (text) => {
  for (const [vi, en] of Object.entries(API.words)) {
    if (!words.some(([e, v]) => v === vi && e === en)) throw Error(`API.words in apps/docs/nav.mjs: the Studio does not say "${en}" for "${vi}"`)
    text = text.replaceAll(vi, en)
  }
  const left = text.split('\n').find((l) => VIETNAMESE.test(API.names.reduce((rest, name) => rest.replaceAll(name, ''), l)))
  if (left) throw Error(`packages/project-api has Vietnamese that API.words in apps/docs/nav.mjs does not know: ${left.trim()}`)
  return text
}

/** A comment as a paragraph: no marks, no line breaks, nothing in it that Markdown would take for its own. */
const prose = (comment) =>
  comment
    .replace(/^\/\*\*?|\*\/$/g, '')
    .replace(/^[ \t]*(?:\/\/|\*)[ \t]?/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(`[^`]*`)/)
    .map((part, i) => (i % 2 ? part : part.replace(/[<*_[\]]/g, '\\$&').replace(/\bdocs\/[\w/-]+\.md(?:#[\w-]+)?/g, (at) => `[${at.replace(/#.*/, '')}](/${at})`)))
    .join('')

const shown = (node) => ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || (node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) && (ts.isFunctionDeclaration(node) || ts.isVariableStatement(node)))

function partsOf(file) {
  const text = readFileSync(resolve(root, folder + file), 'utf8').replaceAll('\r\n', '\n')
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const comments = (node) => ts.getLeadingCommentRanges(text, node.pos) ?? []
  // What stands at the top, before an empty line or an import, is about the whole file.
  const [first] = source.statements, top = comments(first).filter((c) => text.startsWith('//', c.pos))
  const parts = source.statements.filter(shown).map((node) => {
    const name = (node.name ?? node.declarationList.declarations[0].name).getText()
    const own = comments(node).findLast((c) => text.startsWith('/**', c.pos))
    let code = node.getText()
    if (node.body) code = text.slice(node.getStart(), node.body.pos).trim() // what it does stays in the file
    else if (ts.isVariableStatement(node)) {
      const [d] = node.declarationList.declarations
      const from = d.initializer && ts.isArrowFunction(d.initializer) ? d.initializer.equalsGreaterThanToken.getStart() : undefined
      if (from) code = text.slice(node.getStart(), from).trim()
    }
    return `## ${name}\n\n${own ? prose(text.slice(own.pos, own.end)) + '\n\n' : ''}\`\`\`ts\n${code}\n\`\`\``
  })
  return { about: top.length ? prose(top.map((c) => text.slice(c.pos, c.end)).join('\n')) : '', parts }
}

export function apiPages() {
  const named = [...API.pages.flatMap((p) => p.files), ...API.without]
  const files = readdirSync(resolve(root, folder)).filter((f) => f.endsWith('.ts'))
  const differ = [...files.filter((f) => !named.includes(f)), ...named.filter((f) => !files.includes(f))]
  if (differ.length) throw Error(`packages/project-api and API in apps/docs/nav.mjs differ: ${differ.join(', ')}`)
  return API.pages.map((p) => {
    const made = p.files.map(partsOf)
    const from = p.files.map((f) => `[${folder}${f}](/${folder}${f})`).join(', ')
    const text = [...made.map((m) => m.about), `Made from the code: ${from}.`, ...(p.also ? [p.also] : []), ...made.flatMap((m) => m.parts)].filter(Boolean).join('\n\n')
    return { ...p, text: english(text), from: folder + p.files[0] }
  })
}
