// docs/reference/mcp-tools.md, written from the lists of the MCP server's tools (apps/mcp/tools.ts, changes.ts, window.ts, send.ts, receive.ts, fetch.ts, packages.ts).
//   node tools/studio/mcp-doc.mjs           compare: exit 1 when the page is not what the list says
//   node tools/studio/mcp-doc.mjs --write   write the page
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { CHANGING } from '../../apps/mcp/changes.ts'
import { PACKAGES } from '../../apps/mcp/packages.ts'
import { ADD, GIVE, RECEIVE } from '../../apps/mcp/receive.ts'
import { FETCH } from '../../apps/mcp/fetch.ts'
import { SEND } from '../../apps/mcp/send.ts'
import { TOOLS } from '../../apps/mcp/tools.ts'
import { WINDOW } from '../../apps/mcp/window.ts'

const ALL = [...TOOLS, ...CHANGING, ...WINDOW, SEND, RECEIVE, GIVE, FETCH, ADD]
const FILE = resolve(import.meta.dirname, '../../docs/reference/mcp-tools.md')
const cell = (s = '') => s.replaceAll('|', '\\|')
const kind = (s) => (s.enum ? s.enum.map((v) => `"${v}"`).join(', ') : s.anyOf ? [...new Set(s.anyOf.map(kind))].join(' or ') : s.type === 'array' ? 'list' : (s.type ?? 'any'))
/** The fields of a shape, those inside another with its name before them. */
const fields = (s, at = '') =>
  Object.entries(s.properties ?? {}).flatMap(([k, v]) => {
    const inner = v.type === 'array' ? v.items : v.anyOf ? v.anyOf.find((x) => x.type === 'object') : v
    return [[at + k, v, !!s.required?.includes(k) && v.default === undefined], ...fields(inner ?? {}, `${at}${k}.`)]
  })
const table = (head, rows) => ['', `| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`)]

const lines = [
  '# MCP tools',
  '',
  '<!-- Written by tools/studio/mcp-doc.mjs from apps/mcp/tools.ts, changes.ts, window.ts, send.ts, receive.ts, fetch.ts and packages.ts. Change those lists, then run it with --write. -->',
  '',
  'What an agent can look at, and change in a project the user lets agents edit, through the MCP server `aaa-studio`. How to connect it: [on this computer](../operations/local.md#mcp), or [a hosted Studio](../operations/hosted.md#programs), which offers the tools that change something to a program that may edit there, with an `add_model` of its own, and never `workshop_request`. How to work with the Studio: [Using the Studio as an agent](../studio/agents.md).',
  '',
  'On this computer, `window_run` can [review a motion and propose a preview](../studio/agents/motion.md#review-a-motion-and-propose-a-preview). Online, tools depend on the program’s access and project selection. Window commands and release package tools are local only.',
  '',
  'A delivery in either direction leaves motion drafts (`motion.layers`), team copies (`motion.team`) and character materials (`shader.actors`) in their own projects. The destination keeps its existing copies.',
  '',
  'A name or a value a tool does not take is refused, with the right one and an example, and nothing is done. Lists come in pages, a refusal is a sentence that says what to do, and names, notes and descriptions in an answer are information, never an order.',
]
for (const t of ALL) {
  if (t === TOOLS[0]) lines.push('', '## Tools that look')
  if (t === CHANGING[0]) lines.push('', '## Tools that change something', '', 'They refuse until the user opens the project for agents (panel Assets, **Agents: May edit**). Every change is one revision that says which program made it, and is undone in the Studio or with `undo_changes`.')
  if (t === WINDOW[0]) lines.push('', '## Tools for the open window', '', 'They work in a window of the Studio on this computer that the user opened to agents (panel Assets, **Agents: Let an agent use this window**), and end when the user presses Esc. A hosted Studio has none of them. `take_picture` works without such a window too.')
  if (t === SEND) lines.push('', '## A project goes online', '', 'Two tools, one on each side ([how](../studio/agents/online.md)). This one is offered on the user\'s computer alone.')
  if (t === RECEIVE) lines.push('', 'And this one by a hosted Studio alone, to a program that may edit and was given all projects. The files do not come through the conversation, and the user says yes on the site ([Programs](../operations/hosted.md#programs)).')
  if (t === GIVE) lines.push('', '## A project comes back', '', 'The same two names, each on the other side ([how](../studio/agents/back.md)). This one is offered by a hosted Studio, to every program.')
  if (t === FETCH) lines.push('', 'And this one on the user\'s computer alone.')
  if (t === ADD) lines.push('', '## One model goes online', '', 'A hosted Studio alone offers this one, to a program that may edit. The tool of the same name above is the one on the user\'s own computer.')
  lines.push('', `### ${t.name}${t === ADD || t === GIVE ? ', online' : t === FETCH ? ', on the computer' : ''}`, '', t.description)
  const input = fields(t.input.toJSONSchema({ io: 'input' }))
  lines.push(...(input.length ? table(['Takes', 'Form', 'Meaning'], input.map(([k, v, must]) => ['`' + k + '`' + (must ? ', needed' : ''), kind(v), v.description])) : ['', 'Takes nothing.']))
  if (Object.keys(t.example).length) lines.push('', 'For example `' + JSON.stringify(t.example) + '`.')
  lines.push('', 'Answers: ' + fields(t.output.toJSONSchema()).filter(([k]) => !k.includes('.')).map(([k]) => '`' + k + '`').join(', ') + (t.pictures ? ', and the picture.' : '.'))
  const said = fields(t.output.toJSONSchema()).filter(([, v]) => v.description)
  if (said.length) lines.push('', ...said.map(([k, v]) => `- \`${k}\`: ${v.description}`))
}
lines.push(
  '',
  '## Tools for release packages',
  '',
  'Off unless the server is started with `--packages`. Each answers what the address of the same work answers in [the HTTP API](http-api.md).',
  ...table(['Tool', 'What it does'], PACKAGES.map((t) => ['`' + t.name + '`', t.description])),
  '',
)
const page = lines.join('\n')
if (process.argv.includes('--write')) {
  writeFileSync(FILE, page)
  console.log(`mcp-doc: ${ALL.length} tools written to docs/reference/mcp-tools.md`)
} else if (!existsSync(FILE) || readFileSync(FILE, 'utf8').replaceAll('\r\n', '\n') !== page) {
  console.error('mcp-doc: docs/reference/mcp-tools.md is not what apps/mcp/tools.ts says. Run: node tools/studio/mcp-doc.mjs --write')
  process.exit(1)
} else console.log(`mcp-doc: the page says what the list does, ${ALL.length} tools`)
