// The side bar, and which documents of docs/ are pages of the site.
//   NAV         the written pages: src/content/docs/<slug>.mdx, in Vietnamese src/content/docs/vi/<slug>.mdx
//   REFERENCE   the pages sync.mjs copies out of docs/, in English only: [document, slug]. What is not named here is not
//               on the site; a link to it goes to GitHub.
//   GUIDE       docs/studio/guide.md has one page for each part of the Studio. Every "## " of it is named here once.
export const NAV = [
  { label: 'Start', vi: 'Bắt đầu', items: ['index', 'start/quickstart', 'start/first-project', 'start/interface', 'start/connect-agent', 'start/troubleshooting', 'start/glossary'] },
  { label: 'Modules', vi: 'Các phần của Studio', items: ['modules/overview', 'modules/character', 'modules/character-workshop', 'modules/animation', 'modules/skill-vfx', 'modules/vfx-library', 'modules/sfx-library', 'modules/training-room', 'modules/notes-and-versions'] },
  { label: 'Asset pipeline', vi: 'Quy trình tài nguyên', items: ['pipeline/overview', 'pipeline/blender-setup', 'pipeline/blender-character', 'pipeline/blender-animation', 'pipeline/blender-vfx', 'pipeline/optimize', 'pipeline/audio-foley', 'pipeline/audio-voice', 'pipeline/audio-elevenlabs', 'pipeline/verify'] },
  { label: 'JSON contracts', vi: 'Hợp đồng JSON', items: ['contracts/overview', 'contracts/project', 'contracts/sources', 'contracts/assets', 'contracts/budgets', 'contracts/contents', 'contracts/workspace', 'contracts/release-bundle', 'contracts/asset-manifest', 'contracts/qa-bundle'] },
]

// What llms-small.txt holds: enough to set the Studio up, connect an agent and write a project's files, in under 100 KB.
export const SMALL = ['index', 'start/quickstart', 'start/first-project', 'start/connect-agent', 'start/troubleshooting', 'modules/overview', 'pipeline/overview', 'pipeline/verify', 'contracts/overview', 'contracts/project', 'contracts/sources', 'contracts/assets', 'contracts/budgets', 'contracts/contents']

const group = ['projects', 'packages', 'document', 'catalogue', 'models', 'characters', 'effects', 'notes', 'changes', 'making', 'requests', 'windows', 'workshop', 'jobs', 'checks', 'server', 'refusals']
// A page that begins with "Start with …" says less about itself than these.
export const ABOUT = {
  'reference/http-api': 'Every address a program can call: the servers, the keys, what an agent may do, and a script that works.',
  'reference/mcp-tools': 'The tools of the MCP server: what each takes, what it answers, and which ones change something.',
  'reference/agents': 'For an agent that works with the Studio: which page for which work, the words, and what is never its to do.',
  'reference/ask-an-agent': 'For the person who asks: connect Claude Code or Codex once, then say what you want.',
  'reference/agents/look-up': 'Find characters, clips, frames, effects and sounds, and give the user a link.',
  'reference/agents/pictures': 'Take a picture of an item at a frame, and ask the page what no tool answers.',
  'reference/agents/effects': 'Put an effect of the library on an item, and change its colours, size and speed.',
  'reference/agents/settings': 'Sound levels, names, presets and the note of a project.',
  'reference/agents/notes': 'Read the notes the user left on frames, answer them, and write one.',
  'reference/agents/window': 'Work in the window the user has open, and stop when they say so.',
  'reference/agents/models': 'Add a model from a file, and make a project.',
  'reference/agents/online': 'Send a project from this computer to the account of the user online.',
  'reference/agents/online-refusals': 'What to do when sending or bringing back a project does not work.',
  'reference/agents/back': 'Bring a project from online back to this computer.',
  'reference/agents/server': 'The same tools on a hosted Studio: what differs there.',
  'reference/agents/refusals': 'Refusals that need more than the sentence they give.',
}
const agent = ['look-up', 'pictures', 'effects', 'settings', 'notes', 'window', 'models', 'online', 'online-refusals', 'back', 'server', 'refusals']
export const REFERENCE = [
  { label: 'HTTP API', vi: 'HTTP API', pages: [['docs/reference/http-api.md', 'reference/http-api'], ...group.map((g) => [`docs/reference/http-api/${g}.md`, `reference/http-api/${g}`])] },
  { label: 'Agents and MCP', vi: 'Agent và MCP', pages: [['docs/studio/ask-an-agent.md', 'reference/ask-an-agent'], ['docs/studio/agents.md', 'reference/agents'], ['docs/reference/mcp-tools.md', 'reference/mcp-tools'], ...agent.map((a) => [`docs/studio/agents/${a}.md`, `reference/agents/${a}`])] },
]

export const GUIDE = {
  document: 'docs/studio/guide.md',
  label: 'Every control',
  vi: 'Từng nút của Studio',
  pages: [
    { slug: 'reference/studio/projects', about: 'Projects, their assets and rights, saving, backups, and what a project lets an agent do.', title: 'Projects and assets', parts: ['Opening a project'] },
    { slug: 'reference/studio/screen', about: 'The regions of the screen, the seven workspaces and how an item is chosen.', title: 'The screen', parts: ['The screen', 'The seven workspaces', 'Selecting an item'] },
    { slug: 'reference/studio/shortcuts', about: 'Every key of the Studio, by workspace.', title: 'Keyboard shortcuts', parts: ['Keyboard shortcuts'] },
    { slug: 'reference/studio/commands-and-links', about: 'The command palette on Ctrl+K, and links that open the Studio at one frame.', title: 'Commands and links', parts: ['Search and commands', 'Deep links'] },
    { slug: 'reference/studio/stage-and-timeline', about: 'The camera, the transport row, the scene and the sound volume.', title: 'Stage and timeline', parts: ['Camera and timeline', 'Scene, volume and stage'] },
    { slug: 'reference/studio/undo-and-notes', about: 'What undo takes back and where, notes on a frame, and asking an agent from one.', title: 'Undo and notes', parts: ['Undo and redo', 'Notes', 'Asking an agent'] },
    { slug: 'reference/studio/characters', about: 'The character sheet: model, rig modes, materials, levels of detail and versions.', title: 'Workspace Characters', parts: ['Workspace Characters'] },
    { slug: 'reference/studio/character-workshop', about: 'The eight steps from one picture to a finished VRM, each with its controls.', title: 'Character workshop', parts: ['Character workshop'] },
    { slug: 'reference/studio/animation', about: 'Clip lists, the timeline, playback, comparing with a video, and measuring.', title: 'Workspace Animation', parts: ['Workspace Animation'] },
    { slug: 'reference/studio/skill-vfx', about: 'Effect sources, layers, uniforms, presets, dossiers and test rooms.', title: 'Workspace Skill VFX', parts: ['Workspace Skill VFX'] },
    { slug: 'reference/studio/vfx-library', about: 'The cards of the reference effects, their filters, and placing one on a character.', title: 'VFX library', parts: ['VFX library'] },
    { slug: 'reference/studio/sfx-library', about: 'The list of sounds, their measurements and their levels.', title: 'SFX library', parts: ['SFX library'] },
    { slug: 'reference/studio/training-room', about: 'Fighters, opponents, control, hit-stop, frame runs and the QA bundle.', title: 'Training room', parts: ['Training room'] },
    { slug: 'reference/studio/performance-and-data', about: 'Performance tables, long tasks, where data is saved, and the console commands.', title: 'Performance, tasks and data', parts: ['Performance and data tables', 'Long tasks and jobs', 'Where data is saved', 'Console commands'] },
  ],
}

const side = (g, items) => ({ label: g.label, translations: { vi: g.vi }, items })
export const sidebar = [
  ...NAV.map((g) => side(g, g.items.map((slug) => ({ slug })))),
  {
    ...side({ label: 'Reference', vi: 'Tham chiếu' }, [
      { ...side(GUIDE, GUIDE.pages.map((p) => ({ slug: p.slug }))), collapsed: true },
      ...REFERENCE.map((g) => ({ ...side(g, g.pages.map(([, slug]) => ({ slug }))), collapsed: true })),
    ]),
  },
]
