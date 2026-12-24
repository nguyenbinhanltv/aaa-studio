#!/usr/bin/env node
// The studio-ui skill's static check (Studio v3 F2, v2's L8). Run from anywhere:
//   node .agents/skills/studio-ui/scripts/check-ui.mjs          a count per rule, the first places; exit 1 if any is not 0
//   node .agents/skills/studio-ui/scripts/check-ui.mjs --json   the same as JSON
// Rules, on the Studio's own interface code (apps/studio, less the parts named in SKIP):
//   hex             a hex colour in a stylesheet's declarations outside apps/studio/styles/tokens.css (use a token)
//   colour          a colour written any other way there: rgb(), hsl(), oklch() and the like, white, black (use a token, or
//                   color-mix() of tokens; each theme gives the token its own value)
//   hexCode         a colour written in TypeScript (a hex string, 0xrrggbb, rgb(), oklch() and the like): read the token
//                   with tokenColour() of apps/studio/ui/token-colour.ts. Colours that are content are let through by file
//                   (CONTENT below, each with its reason) or by line
//   token           a --st-* name, or a name given to tokenColour(), in TypeScript that tokens.css does not declare
//   backdropFilter  backdrop-filter in CSS, or backdropFilter in code (the theme is solid surfaces)
//   layer           a stylesheet whose rules are not all in `@layer studio` (outside it they win over the utilities)
//   smallFont       a font-size under 12 px (px, or rem/em under 0.75) in CSS
//   shouty          text-transform: uppercase or a positive letter-spacing in CSS (Vietnamese marks collide)
//   setInterval     a setInterval() call (poll with every() of apps/studio/ui/store.ts, or react to a signal)
//   prompt, confirm a native prompt() or confirm() (use the kit's dialog, apps/studio/ui/dialog.ts)
//   terms           a string literal that is a word the glossary says not to use (references/terms.md, column
//                   "Không dùng": the whole literal), or that holds one of the old game's English labels or a word
//                   with another name in the Studio (its tables "Chữ của game cũ" and "Từ không dùng trong câu":
//                   anywhere in the literal)
// A line ending in the comment `check-ui: ok <why>` is let through; say why.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '../../../..')
const SRC = path.join(ROOT, 'apps/studio')
/** Not the Studio's own interface: the old game's page and HUD keep their English for ?qa and only show in the Phòng tập;
 *  words.ts is the table that translates those old labels; style.css is that page's own sheet (it sat at the root of
 *  the old src/ until the move into apps/studio, and dresses #hud, #panel and the loading screen; roster.css, the old
 *  fighter's gauges, went with her on 2026-12-21). The old VRM workshop (vrm/) was removed in round A9. */
const SKIP = ['arenas/legacy-game-arena/', 'words.ts', 'style.css']
const TOKENS = 'styles/tokens.css'
/** TypeScript whose colours are content, not interface: a scene's lights and materials, an effect, a picture that is saved
 *  or sent. A theme never changes them, so they are no tokens. A file here that has no such colour any more fails. */
const CONTENT = {
  'avatar/stage.ts': 'materials of the workshop stand: its floor, the grey placeholder models and cards',
  'avatar/steps/marks.ts': 'the ink of the marks: saved with each mark (data-color) and drawn into the picture the agent gets',
  'avatar/steps/sample.ts': 'the sample character of the mock: pictures and textures',
  'project/neutral.ts': 'the neutral stage of a project that brings none: lights and ground',
  'stagekit/palette.ts': 'the stage: tests/studio-stagekit.mjs checks it equals the --st-stage-* tokens',
  'vfx/adapters/': 'effects: lights and a sample material',
  'vfx/frozen.ts': 'effects: the approved looks of the frozen rooms',
  'vfx/library.ts': 'effects: the lights the thumbnails are drawn under',
  'vfx/paintpad.ts': 'data: a direction or a height written as the colour of a texel',
  'vfx/rooms/': 'effects: each room\'s lights, materials and sample textures',
}

const files = []
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name)
    if (e.isDirectory()) walk(p)
    else if (/\.(css|ts)$/.test(e.name)) files.push(p)
  }
}
walk(SRC)
const rel = (p) => path.relative(SRC, p).split(path.sep).join('/')
const mine = files.filter((p) => !SKIP.some((s) => rel(p).startsWith(s)))

// The glossary: backticked words of the "Không dùng" column (whole literal) and of the two tables that hold anywhere.
const terms = fs.readFileSync(path.join(HERE, '../references/terms.md'), 'utf8')
const exact = new Map(), anywhere = new Map()
let table = ''
for (const line of terms.split('\n')) {
  const head = /^##+\s+(.*)/.exec(line)
  if (head) table = head[1]
  if (!line.startsWith('|') || /^\|\s*-/.test(line)) continue
  const cells = line.split('|').slice(1, -1).map((c) => c.trim())
  if (/Chữ của game cũ|Từ không dùng trong câu/.test(table)) {
    for (const [, w] of cells[0].matchAll(/`([^`]+)`/g)) anywhere.set(w, cells[1] ?? '')
  } else if (cells.length >= 2) {
    const use = cells[0].replace(/`/g, '')
    for (const [, w] of cells[1].matchAll(/`([^`]+)`/g)) exact.set(w, use)
  }
}

const declared = new Set([...fs.readFileSync(path.join(SRC, TOKENS), 'utf8').matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]))
/** The strings and templates of a line, and what is a colour in one. */
const LITERAL = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g
const COLOUR = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/
/** Read before the page's scripts, or what the layers are made of: these name no layer or their own. */
const UNLAYERED = [TOKENS, 'styles/theme.css', 'styles/tailwind.css', 'boot-screen.css']
const contentUsed = new Set()
const found = { hex: [], colour: [], hexCode: [], token: [], layer: [], backdropFilter: [], smallFont: [], shouty: [], setInterval: [], prompt: [], confirm: [], terms: [] }
const ok = (line) => /check-ui: ok\b/.test(line)
const term = (s, at) => {
  if (exact.has(s)) found.terms.push(`${at}: "${s}" → ${exact.get(s)}`)
  for (const [w, use] of anywhere) if (s.includes(w)) found.terms.push(`${at}: "${s.slice(0, 50)}" has "${w}" → ${use}`)
}
for (const [block, words] of Object.entries(JSON.parse(fs.readFileSync(path.join(SRC, 'lang/vi.json'), 'utf8')))) for (const said of Object.values(words)) term(said, `lang/vi.json ${block}`)
for (const p of mine) {
  const r = rel(p)
  const text = fs.readFileSync(p, 'utf8')
  const lines = text.split(/\r?\n/)
  if (p.endsWith('.css')) {
    // Comments out, keeping line numbers.
    const css = text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).split(/\r?\n/)
    let depth = 0
    css.forEach((l, i) => {
      if (ok(lines[i])) return
      // At the top: @import, @source, @reference and @layer lines, then one `@layer studio {` with every rule in it.
      if (!depth && l.trim() && !UNLAYERED.includes(r) && !/^(@(import|source|reference)\b|@layer [\w, ]+;|\})/.test(l.trim())) {
        if (!/^@layer studio \{$/.test(l.trim())) found.layer.push(`${r}:${i + 1}: ${l.trim()}`)
      }
      const inside = depth > 0 || l.includes('{')
      depth += (l.match(/\{/g) || []).length - (l.match(/\}/g) || []).length
      const decl = inside ? l.replace(/^[^{]*\{/, '') : ''
      if (r !== TOKENS && /#[0-9a-fA-F]{3,8}\b/.test(decl)) found.hex.push(`${r}:${i + 1}: ${l.trim()}`)
      // `in oklch` of color-mix() has no bracket after it; a var(--white-x) name is not the word on its own.
      if (r !== TOKENS && /(?<![\w-])(?:(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|(?:white|black)(?![\w-]))/.test(decl.replace(/^\s*white-space\b/, ''))) found.colour.push(`${r}:${i + 1}: ${l.trim()}`)
      if (/backdrop-filter/.test(decl)) found.backdropFilter.push(`${r}:${i + 1}: ${l.trim()}`)
      const f = /font-size:\s*([0-9.]+)(px|rem|em)\b/.exec(decl)
      if (f && ((f[2] === 'px' && +f[1] < 12) || (f[2] !== 'px' && +f[1] < 0.75))) found.smallFont.push(`${r}:${i + 1}: ${l.trim()}`)
      const ls = /letter-spacing:\s*(-?[0-9.]+)/.exec(decl)
      if (/text-transform:\s*uppercase/.test(decl) || (ls && +ls[1] > 0)) found.shouty.push(`${r}:${i + 1}: ${l.trim()}`)
    })
    continue
  }
  // Code: comments out (line by line is enough for these patterns), then calls and literals.
  lines.forEach((l, i) => {
    if (ok(l)) return
    const code = l.replace(/\/\*.*?\*\//g, '').replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '')
    const literals = code.match(LITERAL) ?? []
    if (/\b0x[0-9a-fA-F]{6}\b/.test(code) || literals.some((s) => COLOUR.test(s))) {
      const file = Object.keys(CONTENT).find((c) => r.startsWith(c))
      if (file) contentUsed.add(file)
      else found.hexCode.push(`${r}:${i + 1}: ${l.trim()}`)
    }
    for (const s of literals) for (const [name] of s.matchAll(/(?<![\w-])--st-[\w-]*\w(?![\w-]|\$)/g)) if (!declared.has(name)) found.token.push(`${r}:${i + 1}: ${name}`)
    for (const [, name] of code.matchAll(/\btokenColour\(["'](--[\w-]+)["']/g)) if (!declared.has(name)) found.token.push(`${r}:${i + 1}: ${name}`)
    for (const name of ['setInterval', 'prompt', 'confirm'])
      if (new RegExp(`(?<![.\\w$])(?:window\\.)?${name}\\s*\\(`).test(code)) found[name].push(`${r}:${i + 1}: ${l.trim()}`)
    if (/backdropFilter/.test(code)) found.backdropFilter.push(`${r}:${i + 1}: ${l.trim()}`)
    // t("Cancel") is the English of a text; its Vietnamese stands in lang/vi.json, read below.
    const Q = `(?:"(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*')`
    const vietnamese = code.replace(new RegExp(`\\bt\\(\\s*${Q}(?:,\\s*${Q})?`, 'g'), 't(').replace(new RegExp(`\\btn\\(\\s*${Q},\\s*${Q}`, 'g'), 'tn(')
    for (const m of vietnamese.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`\\$]|\\.)*)`/g)) term((m[1] ?? m[2] ?? m[3] ?? '').trim(), `${r}:${i + 1}`)
  })
}
for (const c of Object.keys(CONTENT)) if (!contentUsed.has(c)) found.hexCode.push(`${c} has no colour any more: take it off CONTENT in check-ui.mjs`)
const counts = Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v.length]))
const total = Object.values(counts).reduce((a, b) => a + b, 0)
if (process.argv.includes('--json')) console.log(JSON.stringify({ files: mine.length, skipped: SKIP, glossary: { exact: exact.size, anywhere: anywhere.size }, counts, found }, null, 2))
else {
  console.log(`check-ui: ${mine.length} files in apps/studio (skipped: ${SKIP.join(', ')}); glossary ${exact.size} words not to use, ${anywhere.size} old labels`)
  for (const [k, v] of Object.entries(found)) {
    console.log(`  ${k}: ${v.length}`)
    for (const x of v.slice(0, 8)) console.log(`    ${x}`)
  }
  console.log(total ? `check-ui: ${total} to fix` : 'check-ui: 0')
}
process.exit(total ? 1 : 0)
