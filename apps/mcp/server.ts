// The MCP server itself (started by index.mjs): the tools of tools.ts and changes.ts and the documents, over stdin and stdout. The
// library answers clients of the 2026-07-28 specification and older ones alike.
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { loadSkills } from '@modelcontextprotocol/server/ext/skills/node'
import { serveStdio } from '@modelcontextprotocol/server/stdio'
import { local, stop } from './api.ts'
import { DATA, build } from './build.ts'
import { CHANGING } from './changes.ts'
import { PACKAGES } from './packages.ts'
import { TOOLS } from './tools.ts'
import { WINDOW } from './window.ts'

// Read by every agent before its first call; Claude Code keeps 2 KB of it.
export const INSTRUCTIONS = `AAA Studio is an editor for game characters, motion, effects and sound. These tools look at the projects on this computer and make small changes in the ones the user has opened for agents.

Begin with studio_start. Then find (by a word of a name) or list_contents, describe_item for clips and frames, list_notes with "waiting" for what the user wrote and nobody answered. Use the ids they give; do not guess one.

To change something: set_sound_levels, rename_model, edit_project_note, save_skill_preset, save_shader_preset, place_effect, adjust_effect, add_model, add_note, answer_note, make_project. Change only what the user asked for. With "try" you see what a change would do; undo_changes takes one back. If a tool says the user lets agents only look, tell the user how to allow it and stop; do not look for another way.

To see something: take_picture. When the user opened a window of the Studio to you, window_open shows them a place and window_run runs a command there; only they open one, and when they stop you, stop.

How to do things in the Studio is on one page: read_page "docs/studio/agents.md".

${DATA}

Sharing, publishing, approving, deleting for good, resetting a project, paid services and allowing agents to change a project are the user's own. Say what you would do and let the user do it.`

const { values: opt } = parseArgs({ options: { project: { type: 'string', default: process.env.AAA_PROJECT }, packages: { type: 'boolean', default: false } } })

// The project's skills, for a program that takes them this way. That part of the library may still change, and the two
// programs we configure read the skills from the repository, so without it the tools are served all the same.
const skills = await loadSkills(fileURLToPath(new URL('../../.agents/skills', import.meta.url))).catch((e) => void console.error('aaa-studio: no skills:', e))

const tools = opt.packages ? [...TOOLS, ...CHANGING, ...WINDOW, ...PACKAGES] : [...TOOLS, ...CHANGING, ...WINDOW]
serveStdio(() => {
  const server = build(local(opt.project), tools, { instructions: INSTRUCTIONS, ...(skills && { extensions: [skills] }) })
  server.server.onclose = stop
  return server
})
console.error('aaa-studio: ready')
