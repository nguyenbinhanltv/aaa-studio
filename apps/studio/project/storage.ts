// What the Studio keeps in this browser for the open project (docs/architecture/overview.md): every key of project
// content goes through projectKey(), so another game's Studio never reads this one's notes, presets, baselines or
// recent commands. App-wide preferences stay global and are not listed here: the layout (vesper_studio_layout_v2), the
// keys (vesper_studio_keys_v1), the perf HUD, the audio mix and mute (vesper_audio_mix_v1), the display
// (vesper_display_v1), when each project was last opened (aaa_projects_opened_v1, opened.ts), the VRM language and the VFX rooms' stage tone (vesper_room_stage_v1).
// Xưởng nhân vật (docs/planning/charakuru.md): the characters, requests, settings and motions are the
// project's, on the server (/studio-api/v1/projects/<project>/avatars, AAA_HOME/projects/<project>/avatars); what the
// workshop keeps in the browser goes under projectKey('avatar').
//   activeProject()       the id of the project this page opened (one per page: opening another reloads)
//   projectKey(name)      the localStorage key of `name` in that project, "<project>:<name>"
//   projectDatabase(name) the IndexedDB name of `name` in that project
//   adoptDatabase(...)    hands an old database without project to studio-demo, once
// Data saved without a project came from the only project there was, studio-demo: it is copied there once
// (a key already set under studio-demo wins), and the old keys are left as they were for a build that still reads them.

/** localStorage content, by the name it had before projects (the key studio-demo keeps is "studio-demo:" + it). */
const CONTENT = {
  notes: 'vesper_studio_notes_v1',
  tree: 'vesper_studio_tree_v1',
  itemPictures: 'vesper_studio_item_pictures_v1',
  roomPictures: 'vesper_studio_room_pictures_v1',
  library: 'vesper_studio_library_v1',
  motions: 'vesper_studio_motions_v1',
  refVideo: 'studio-ref-v1',
  actorLooks: 'aaa_studio_actor_looks_v1',
  shaderPresets: 'studio_shader_presets_v1',
  skillPresets: 'studio_skill_presets_v1',
  prismPresets: 'vesper_prism_presets_v1',
  effectTweaks: 'vesper_studio_effect_tweaks_v1',
  effectPlacements: 'vesper_studio_effect_placements_v1',
  soundPlacements: 'vesper_studio_sound_placements_v1',
  motionMeant: 'vesper_studio_motion_meant_v1',
  motionGiven: 'vesper_studio_motion_given_v1',
  motionLayers: 'aaa_studio_motion_layers_v1',
  motionChecks: 'vesper_studio_motion_checks_v1',
  stage: 'vesper_studio_stage_v1',
  stageTheme: 'vesper_studio_stage_theme_v1',
  dossier: 'vesper_studio_dossier',
  palette: 'vesper_studio_palette_v1',
  practice: 'vesper_studio_practice_v1',
  avatar: 'vesper_avatar_v1',
  partGuides: 'aaa_part_guides_v1',
  // U4.5 (session.ts): what this browser's presets started from, and the view a page went away with unsaved.
  synced: 'vesper_studio_synced_v1',
  left: 'vesper_studio_left_v1',
} as const
/** IndexedDB content: golden baselines per item and move (apps/studio/compare.ts, tools/studio/golden.mjs), and the kept
 *  versions of clips (apps/studio/versions/store.ts). */
const DATABASES = { baselines: 'studio-baselines', versions: 'studio-versions' } as const

// The active project cannot change within a page (the launcher names one once, manageOnPage). Only the original package can adopt unscoped data.
const installed: import('../../../packages/project-api').Project[] = import.meta.env.STUDIO_PACKAGES
const DEMO = installed.find(p=>p.legacy)?.id
const query = new URLSearchParams(location.search).get('project')
const packagePage = installed.find(p => location.pathname === p.entry || location.pathname+'index.html' === p.entry)
// No silent default: a page that names no project opens none (the launcher's empty state, apps/studio/boot.ts). The one
// kept default mirrors the router (vite.config.ts): ?qa or ?teamQA without a project is the legacy package's test page.
const legacyQa = !query && /[?&](qa|teamQA)(=|&|$)/.test(location.search) ? DEMO : undefined
let active = packagePage?.id ?? query ?? legacyQa ?? ''
export const activeProject = () => active
/** The launcher (apps/studio/home.ts), which opens no project, manages one in place: it names it before the panel loads. */
export function manageOnPage(id: string) {
  if (active && active !== id) throw Error('this page already holds project ' + active)
  active = id
}
export const projectTool = (tool: 'notes'|'vfx'|'assets'|'qa') => '/__studio/projects/' + encodeURIComponent(active) + '/' + tool
export const projectKey = (name: keyof typeof CONTENT) => `${active}:${CONTENT[name]}`
export const projectDatabase = (name: keyof typeof DATABASES) => `${active}:${DATABASES[name]}`

/** What this browser keeps changed under a tool that shows it: a project was opened, or another window or an agent saved it. */
const watching = new Set<(name: keyof typeof CONTENT) => void>()
let others = false
export function onKept(fn: (name: keyof typeof CONTENT) => void): () => void {
  // The windows of one browser keep the same: what another one writes, this one finds there already, and is told by the browser.
  if (!others) addEventListener('storage', ({ key }) => {
    const name = (Object.keys(CONTENT) as (keyof typeof CONTENT)[]).find((n) => projectKey(n) === key)
    if (name) tellKept(name)
  })
  others = true
  watching.add(fn)
  return () => void watching.delete(fn)
}
export const tellKept = (name: keyof typeof CONTENT) => {
  for (const fn of [...watching]) fn(name)
}

const ADOPTED = `${DEMO}:adopted_v1`

/** The marker of what was adopted already: "local" for the localStorage keys, a database's old name for that one. */
function adopted(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(ADOPTED) ?? '[]')
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}
function markAdopted(what: string) {
  localStorage.setItem(ADOPTED, JSON.stringify([...new Set([...adopted(), what])]))
}

/** Copy the old localStorage keys into studio-demo, once; runs before any module reads a project key. */
function adoptLocal() {
  if (active !== DEMO) return
  try {
    if (adopted().includes('local')) return
    for (const old of Object.values(CONTENT)) {
      const value = localStorage.getItem(old)
      const key = `${DEMO}:${old}`
      if (value !== null && localStorage.getItem(key) === null) localStorage.setItem(key, value)
    }
    markAdopted('local')
  } catch {
    // No storage, or it is full: nothing was marked, so the next page tries again; the old keys are untouched.
  }
}
adoptLocal()

function openOld(name: string): Promise<IDBDatabase | null> {
  return new Promise((ok) => {
    const r = indexedDB.open(name)
    // It did not exist: do not leave an empty one behind.
    r.onupgradeneeded = () => r.transaction?.abort()
    r.onsuccess = () => ok(r.result)
    r.onerror = () => ok(null)
    r.onblocked = () => ok(null)
  })
}
const done = (t: IDBTransaction) =>
  new Promise<void>((ok, fail) => {
    t.oncomplete = () => ok()
    t.onerror = () => fail(t.error)
    t.onabort = () => fail(t.error)
  })
const ask = <T>(r: IDBRequest<T>) =>
  new Promise<T>((ok, fail) => {
    r.onsuccess = () => ok(r.result)
    r.onerror = () => fail(r.error)
  })

/** Copy the records of store `store` of the old database `name` (no project) into `into`, studio-demo's, once.
 *  A record studio-demo has under the same key wins. Failing leaves nothing marked, to try again on the next page. */
export async function adoptDatabase(name: keyof typeof DATABASES, store: string, into: IDBDatabase) {
  const old = DATABASES[name]
  if (active !== DEMO || adopted().includes(old)) return
  const from = await openOld(old)
  try {
    if (from?.objectStoreNames.contains(store)) {
      const records = await ask(from.transaction(store).objectStore(store).getAll())
      const t = into.transaction(store, 'readwrite')
      const target = t.objectStore(store)
      const keyPath = target.keyPath as string
      for (const record of records)
        target.get(record[keyPath]).onsuccess = (e) => {
          if ((e.target as IDBRequest).result === undefined) target.put(record)
        }
      await done(t)
    }
    markAdopted(old)
  } finally {
    from?.close()
  }
}
