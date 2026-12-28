// What a program that only looks is told: which projects are open here, and what one contains.
import { execFileSync } from 'node:child_process'
import { ensure, type Store, type Tx } from './db.ts'
import { inspect } from './catalog.ts'
import { headOf, savedAt } from './editor.ts'
import { clipsGiven, FIGURE, given } from './giving.ts'
import { facts, finished, modelHash } from './models.ts'
import { libraryMotions, librarySets } from './motion-text.ts'
import { givenIn } from './motions.ts'
import { placeOf, type Listed } from './notes.ts'
import { projectInfo } from './packages.ts'
import { shippedContents } from './registry.ts'
import { characterRights, gltfHead, rightsOf, type Rights } from './rights.ts'
import { lengthsOf } from './shelving.ts'

/** The commit this server was started from; null for a copy without its Git history. */
let commit: string | null | undefined
function version() {
  if (commit === undefined)
    try {
      commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: import.meta.dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    } catch {
      commit = null
    }
  return commit
}
/** The first thing to ask: names and addresses only, for here it takes no key. `base`: where the API begins; `keys`: where
 *  its keys are; `groups`: the parts of the description; `sending`: the project on its way from here to a hosted Studio. */
export const index = async (s: Tx, open: string[], base: string, keys: string, groups: Record<string, string>, sending: string | null = null, fetching = false) => ({
  name: 'AAA Studio',
  version: version(),
  description: base + '/openapi.json',
  part: base + '/openapi/{group}.json',
  groups,
  keys,
  projects: await Promise.all(
    open.map(async (id) => {
      const at = `${base}/projects/${id}/`
      const { name = id, kind = 'listed', editable } = await projectInfo(id, s)
      return { id, name, kind, editable, contents: at + 'contents', history: at + 'history' }
    }),
  ),
  sending,
  ...(fetching && { fetching }),
})

export const LISTS = ['items', 'arenas', 'rooms', 'sounds', 'effects', 'motions', 'models', 'characters'] as const
type Lists = Record<(typeof LISTS)[number], { id: string }[]>
/** A saved model or a finished character. Of one that is only for here, its id and its name: nothing about the file. */
const told = async (s: Tx, p: string, id: string, name: string, rev: number, hash: string, { scope }: Rights) =>
  scope === 'private' ? { id, name } : { id, name, rev, scope, ...facts(await gltfHead(s, p, hash)) }

/** The Motion library. How a motion is written, the settings say of one at a time (changes.ts). */
const MOTIONS = () => [...libraryMotions().map(({ text: _, ...motion }) => motion), ...librarySets().map(({ hits: _, ...set }) => set)].map((m) => ({ ...m, seconds: +(m.frames / m.fps).toFixed(3) }))

export async function contents(s: Store, p: string, only?: keyof Lists, item?: string) {
  const { models, extensions } = await savedAt(s, p, await headOf(s, p)), rows = givenIn(extensions), shipped = shippedContents(p)
  // The clips of the grey figure are those every project has, and those of the motions it was given here.
  const clips = clipsGiven(rows, FIGURE, await lengthsOf(s, p, given(rows).flatMap((x) => (x.item === FIGURE && x.kind === 'file' ? [x.id] : []))))
  const all: Lists = {
    arenas: [], rooms: [], sounds: [], effects: [],
    ...shipped,
    items: (shipped?.items ?? []).map((i: { id: string; clips: object[] }) => (i.id === FIGURE && clips.length ? { ...i, clips: [...i.clips, ...clips] } : i)),
    motions: shipped ? MOTIONS() : [],
    models: await Promise.all(models.map(async (m) => told(s, p, m.id, m.label, m.rev, await modelHash(s, p, m), await rightsOf(s, p, await inspect(s, p, m.id, m.rev))))),
    characters: await Promise.all((await finished(s, p)).map(async (c) => told(s, p, c.id, c.name, c.used.version, c.used.hash, await characterRights(s, p, c.id, c.used.hash)))),
  }
  if (item) {
    const items = all.items.filter((i) => i.id === item)
    ensure(items.length, 'NOT_FOUND')
    return { project: p, items }
  }
  return { project: p, ...(only ? { [only]: all[only] } : all) }
}
/** Where a new note stands: an item of the project, a saved model or a finished character, and maybe a clip of it. */
export async function noteOn(s: Store, p: string, at: Parameters<typeof placeOf>[1]) {
  const { items = [], models = [], characters = [] } = (await contents(s, p)) as Partial<Record<keyof Lists, Listed[]>>
  const place = placeOf([...items, ...[...models.map((m) => ['model:', m] as const), ...characters.map((c) => ['avatar:', c] as const)].map(([kind, { id, name }]) => ({ id: kind + id, name }))], at)
  ensure(place, 'UNKNOWN_ITEM')
  return place
}
