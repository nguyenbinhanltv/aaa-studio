#!/usr/bin/env node
// The studio-ui skill's static check (Studio v3 F2, v2's L8). Run from anywhere:
//   node .agents/skills/studio-ui/scripts/check-ui.mjs          a count per rule, the first places; exit 1 if any is not 0
//   node .agents/skills/studio-ui/scripts/check-ui.mjs --json   the same as JSON
// Rules, on the Studio's own interface code (apps/studio, less the parts named in SKIP):
//   hex             a hex colour in a stylesheet's declarations outside apps/studio/styles/tokens.css (use a token)
//   colour          a colour written any other way there: rgb(), hsl(), oklch() and the like, white, black (use a token, or
//                   color-mix() of tokens; each theme gives the token its own value)
//   backdropFilter  backdrop-filter in CSS, or backdropFilter in code (the theme is solid surfaces)
//   layer           a stylesheet whose rules are not all in `@layer studio` (outside it they win over the utilities)
//   smallFont       a font-size under 12 px (px, or rem/em under 0.75) in CSS
//   shouty          text-transform: uppercase or a positive letter-spacing in CSS (Vietnamese marks collide)
//   setInterval     a setInterval() call (poll with every() of apps/studio/ui/store.ts, or react to a signal)
//   prompt, confirm a native prompt() or confirm() (use the kit's dialog, apps/studio/ui/dialog.ts)
//   terms           a string literal that is a word the glossary says not to use (references/terms.md, column
//                   "Không dùng": the whole literal), or that holds one of the old game's English labels (its
//                   "Chữ của game cũ" table: anywhere in the literal)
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

// The glossary: backticked words of the "Không dùng" column (whole literal) and of the old game's table (anywhere).
const terms = fs.readFileSync(path.join(HERE, '../references/terms.md'), 'utf8')
const exact = new Map(), anywhere = new Map()
let table = ''
for (const line of terms.split('\n')) {
  const head = /^##+\s+(.*)/.exec(line)
  if (head) table = head[1]
  if (!line.startsWith('|') || /^\|\s*-/.test(line)) continue
  const cells = line.split('|').slice(1, -1).map((c) => c.trim())
  if (/Chữ của game cũ/.test(table)) {
    for (const [, w] of cells[0].matchAll(/`([^`]+)`/g)) anywhere.set(w, cells[1] ?? '')
  } else if (cells.length >= 2) {
    const use = cells[0].replace(/`/g, '')
    for (const [, w] of cells[1].matchAll(/`([^`]+)`/g)) exact.set(w, use)
  }
}

/** Read before the page's scripts, or what the layers are made of: these name no layer or their own. */
const UNLAYERED = [TOKENS, 'styles/theme.css', 'styles/tailwind.css', 'boot-screen.css']
const found = { hex: [], colour: [], layer: [], backdropFilter: [], smallFont: [], shouty: [], setInterval: [], prompt: [], confirm: [], terms: [] }
const ok = (line) => /check-ui: ok\b/.test(line)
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
    const code = l.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '')
    for (const name of ['setInterval', 'prompt', 'confirm'])
      if (new RegExp(`(?<![.\\w$])(?:window\\.)?${name}\\s*\\(`).test(code)) found[name].push(`${r}:${i + 1}: ${l.trim()}`)
    if (/backdropFilter/.test(code)) found.backdropFilter.push(`${r}:${i + 1}: ${l.trim()}`)
    for (const m of code.matchAll(/"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`\\$]|\\.)*)`/g)) {
      const s = (m[1] ?? m[2] ?? m[3] ?? '').trim()
      if (exact.has(s)) found.terms.push(`${r}:${i + 1}: "${s}" → ${exact.get(s)}`)
      for (const [w, use] of anywhere) if (s.includes(w)) found.terms.push(`${r}:${i + 1}: "${s.slice(0, 50)}" has "${w}" → ${use}`)
    }
  })
}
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
