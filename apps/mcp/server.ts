// The MCP server itself (started by index.mjs): the tools of tools.ts, changes.ts, send.ts and window.ts and the documents, over stdin and stdout. The
// library answers clients of the 2026-07-28 specification and older ones alike.
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { local, stop } from './api.ts'
import { stopStudio } from './studio.ts'
import { CHANGE, DATA, FIND, HOW, build } from './build.ts'
import { CHANGING } from './changes.ts'
import { PACKAGES } from './packages.ts'
import { FETCH } from './fetch.ts'
import { SEND } from './send.ts'
import { TOOLS } from './tools.ts'
import { WINDOW } from './window.ts'

// Read by every agent before its first call. Codex keeps the first 512 characters in front, so those stand alone: what this
// is, when to use it, where to begin, and which Studio it is. Claude Code loads the tools by search, and searches when these
// words fit what the user says; it cuts at 4,096 characters.
export const INSTRUCTIONS = `AAA Studio is the user's editor for game characters, motion, visual effects and sound, on this computer. Use these tools when the user says "AAA Studio", or asks about a character, clip, move, effect, sound or note in it: to find and look, take a picture, place an effect, give a motion, set how loud a sound is, answer a note, undo. Do not search the disk for it. Begin with studio_start: it says which projects are open to you, whether you may change them, what waits, and what the user's window shows.

${FIND}

${CHANGE}

take_picture shows how something looks: look before you say so. take_video makes a film of a clip. check_motion finds arms gone wrong in a character's clips: call it when you made or changed one. When the user opened a window of the Studio to you, window_open shows them a place and window_run runs a command there; only they open one, and when they stop you, stop.

send_project says what of a project would go online; with a ticket it sends the project to the user's account. receive_project brings one back. Only when they ask, and only they say yes, in the browser; the Studio has no button for it.

${HOW}

${DATA}

Sharing, publishing, approving, deleting for good, resetting a project, paid services and allowing agents to change a project are the user's own. Say what you would do and where the user does it. A friend is let in with a link from AAA Studio online, panel Assets, Sharing; the Studio on this computer has no such link.`

const { values: opt } = parseArgs({ options: { project: { type: 'string', default: process.env.AAA_PROJECT }, packages: { type: 'boolean', default: false } } })

// The project's skills, for a program that takes them this way. That part of the library may still change, and the two
// programs we configure read the skills from the repository, so without it the tools are served all the same.
const skills = await loadSkills(fileURLToPath(new URL('../../.agents/skills', import.meta.url))).catch((e) => void console.error('aaa-studio: no skills:', e))

const tools = [...TOOLS, ...CHANGING, SEND, FETCH, ...WINDOW, ...(opt.packages ? PACKAGES : [])]
serveStdio(() => {
  const server = build(local(opt.project), tools, { instructions: INSTRUCTIONS, ...(skills && { extensions: [skills] }) })
  server.server.onclose = () => (stop(), stopStudio())
  return server
})
console.error('aaa-studio: ready')
