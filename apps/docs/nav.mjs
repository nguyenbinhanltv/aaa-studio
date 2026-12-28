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
  'reference/agents/sides': 'Which picture shows a fault, up to four sides in one, and the same spot again after a repair.',
  'reference/agents/looks': 'A picture in clay or as triangles, with parts of the model put away, or without perspective.',
  'reference/agents/motion': 'Find a hand bent back or an arm inside the body in every clip, and check a clip you changed.',
  'reference/agents/poses': 'Write a pose or a motion that the library does not have, look at it, and give it to a character.',
  'reference/agents/film': 'Make an MP4 of a clip, with its effects and its sound.',
  'reference/agents/sounds': 'Put a sound of the library on a frame of a clip, move it and take it out.',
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
const agent = ['look-up', 'pictures', 'sides', 'looks', 'film', 'motion', 'poses', 'effects', 'sounds', 'settings', 'notes', 'window', 'models', 'online', 'online-refusals', 'back', 'server', 'refusals']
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
    { slug: 'reference/studio/screen', about: 'The regions of the screen, the eight workspaces, how an item is chosen and how a value is set.', title: 'The screen', parts: ['The screen', 'The eight workspaces', 'Selecting an item', 'Set a value'] },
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
    { slug: 'reference/studio/motion-library', about: 'The cards of the motions, trying one on a character, and the list a character keeps.', title: 'Motion library', parts: ['Motion library'] },
    { slug: 'reference/studio/training-room', about: 'Fighters, opponents, control, hit-stop, frame runs and the QA bundle.', title: 'Training room', parts: ['Training room'] },
    { slug: 'reference/studio/performance-and-data', about: 'Performance tables, long tasks, where data is saved, and the console commands.', title: 'Performance, tasks and data', parts: ['Performance and data tables', 'Long tasks and jobs', 'Where data is saved', 'Console commands'] },
  ],
}

//   API         packages/project-api, for whoever writes a project's own code: made from its types by project-api.mjs
export const API = {
  label: 'Project API',
  vi: 'API của dự án',
  // `also`: what the types alone do not say.
  pages: [
    { slug: 'reference/project-api', title: 'Project API', files: ['index.ts', 'scene.ts'], about: 'What the code of a project and the Studio say to each other: the integration, the services and the stage.', also: 'A project hands the Studio one `Integration` from `studio/index.ts`. [Your first project](/docs/start/first-project) has the smallest one that works. Everything after `ProjectStage` is optional: the Studio shows a workspace only when the part it needs is there.' },
    { slug: 'reference/project-api/characters', title: 'Characters', files: ['characters.ts'], about: 'Project API: the items of the tree, VRM characters, rigs, motions, what they hold, and a showcase.' },
    { slug: 'reference/project-api/practice', title: 'Training room and fighters', files: ['practice.ts'], about: 'Project API: fighters and their moves, opponents, a boss, hit-stop, and who has the controls.' },
    { slug: 'reference/project-api/effects', title: 'Effects', files: ['effects.ts', 'stage-source.ts'], about: 'Project API: moves with effects, their layers and shader values, effect sources and test rooms.' },
    { slug: 'reference/project-api/audio', title: 'Audio', files: ['audio.ts'], about: 'Project API: the sounds of a project, how one is made and played, and who uses it.' },
    { slug: 'reference/project-api/environment', title: 'Backdrops', files: ['environment.ts'], about: 'Project API: the test backdrops a project brings beside the shared stage.' },
    { slug: 'reference/project-api/controls', title: 'Controls', files: ['controls.ts'], about: 'Project API: buttons, switches, choices and sliders of a project, and where the Studio puts them.' },
    { slug: 'reference/project-api/helpers', title: 'Words and elements', files: ['words.ts', 'elements.ts'], about: 'Project API: labels in two languages, numbers, and a short way to make an element.' },
  ],
  without: ['join.ts'], // how the Studio and the server join two sides of a working document: no project calls it
  // The longer name first: each is replaced wherever it stands. `names` stay as they are.
  words: { 'Xưởng nhân vật': 'Character workshop', 'Thư viện SFX': 'SFX library', 'Thư viện VFX': 'VFX library', 'Kỹ năng VFX': 'Skill VFX', 'Kỹ năng': 'Skill', 'Nhân vật': 'Character', 'Phòng tập': 'Training room', 'HUD trận đấu': 'Fight HUD', 'Trận đấu': 'Fight', 'Âm thanh': 'Sound', 'Âm lượng': 'Volume', 'Kiểm thử': 'Testing', 'Tài nguyên': 'Assets', Cảnh: 'Scene', Chuôi: 'Hilt', Sáng: 'Light', Tối: 'Dark' },
  names: ['Hồng Nguyệt', 'Nguyệt Môn'],
}

const side = (g, items) => ({ label: g.label, translations: { vi: g.vi }, items })
export const sidebar = [
  ...NAV.map((g) => side(g, g.items.map((slug) => ({ slug })))),
  {
    ...side({ label: 'Reference', vi: 'Tham chiếu' }, [
      { ...side(GUIDE, GUIDE.pages.map((p) => ({ slug: p.slug }))), collapsed: true },
      { ...side(API, API.pages.map((p) => ({ slug: p.slug }))), collapsed: true },
      ...REFERENCE.map((g) => ({ ...side(g, g.pages.map(([, slug]) => ({ slug }))), collapsed: true })),
    ]),
  },
]
