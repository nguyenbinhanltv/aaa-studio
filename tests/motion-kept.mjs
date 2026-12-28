// What the Studio keeps of a set of moves for a character, and what it says of one (docs/planning/motion-library.md, "Movesets, and playing
// them"), in Node: no browser, no build. The files of the page are bundled in memory by esbuild, once in each language.
//   node tests/motion-kept.mjs            a few seconds
// Proves, on the one-handed sword (apps/studio/motions/given.ts): the set is one row of the document and one step of the history, and one Undo
// leaves the document as it was, byte for byte; its moves stand after it in its order, and none is moved or taken out by itself; a move
// that was kept alone too is in the list once, and is there by itself again when the set is gone; the way to stand outlives the set, and
// a chain is none; sets and moves kept alone are moved past each other, a set as a whole; a set that nobody here knows stays in the
// document and is not in the list. And (words.ts): every rule of the gate and of the blade, and every way a set can be refused, has a
// sentence in both languages, a refusal with its place in the data. What is laid on a clip (project/laid.ts) is listed in the order it was
// laid in, whatever ids it gets.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { build } from 'esbuild'

const same = assert.deepEqual, say = (...a) => console.log('[motion-kept]', ...a)
const out = await build({
  stdin: {
    contents: `
      export * from './apps/studio/motions/given'
      import './apps/studio/motions/poses'
      export { told, refusal } from './apps/studio/motions/words'
      export { history } from './apps/studio/ui/history'
      export { projectKey } from './apps/studio/project/storage'
      export { laid, newId } from './apps/studio/project/laid'
      export { BLADE } from './packages/animation/gate/blade'
      export { LIMITS } from './packages/animation/gate/rules'
      export { knownOf, movesetOf } from './packages/animation/moveset'
      export { SWORD_SET } from './packages/animation/shelf/sword-set'`,
    resolveDir: '.',
    loader: 'ts',
  },
  bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error', loader: { '.css': 'empty' },
  define: { 'import.meta.env.STUDIO_PACKAGES': '[]', 'import.meta.env': '{}' },
})
const kept = new Map()
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) }
globalThis.location = new URL('http://localhost/editor.html?project=forest')
const words = Object.assign({}, ...Object.values(JSON.parse(readFileSync('apps/studio/lang/vi.json', 'utf8'))))
/** The files of the page as they are in that language. */
async function page(lang) {
  kept.set('aaa_studio_lang_v1', lang)
  globalThis.studioWords = lang === 'vi' ? words : undefined
  return import(`data:text/javascript;base64,${Buffer.from(`${out.outputFiles[0].text}\n// ${lang}`).toString('base64')}`)
}
const en = await page('en')
const { armsOf, BASES, canMove, entryOf, foundBy, give, history, motionsOf, move, movesOf, POSES, projectKey, setArms, SETS, standIn, standsIn, SWORD_SET, SWORDPLAY, takeOff } = en

{
  const KEY = projectKey('motionGiven'), HER = 'avatar:c_1', SET = SWORD_SET.id, step = (label) => ({ label })
  const said = () => kept.get(KEY) ?? '', doc = () => JSON.parse(said() || '{}'), row = (id) => [...POSES, ...SETS, ...SWORDPLAY, ...BASES].find((r) => r.id === id)
  const own = () => motionsOf(HER).filter((r) => r.shelf !== 'base'), ids = () => own().map((r) => r.id), fresh = () => kept.delete(KEY)
  const MOVES = movesOf(SWORD_SET), [stance, slash, backhand] = MOVES
  same([MOVES.length, stance, MOVES.every((id) => entryOf(id))], [10, SWORD_SET.stance, true])

  // One row, one step.
  give(HER, POSES[0], step('a pose'))
  setArms(HER, 3, step('arms'))
  const before = said()
  give(HER, row(SET), step('the set'))
  same([Object.keys(doc()).filter((k) => !(k in JSON.parse(before))), doc()[`${HER} ${SET}`]], [[`${HER} ${SET}`], { item: HER, set: SET, order: 1000 }], 'one row for the whole set')
  same([ids(), own().map((r) => r.set)], [[POSES[0].id, SET, ...MOVES], [undefined, undefined, ...MOVES.map(() => SET)]], 'after the poses the set, then its moves in its order')
  same([movesOf(SWORD_SET).map((id) => canMove(HER, id, 1) || canMove(HER, id, -1)).includes(true), canMove(HER, SET, 1), canMove(HER, SET, -1)], [false, false, false], 'no move of it goes by itself')
  const whole = said()
  same([move(HER, slash, -1, step('up')), said()], [false, whole], 'and nothing is written when it is asked for')
  history.undo()
  same([said(), armsOf(HER)], [before, 3], 'one Undo, and the document is as it was, byte for byte')
  history.redo()
  same(ids().length, 12)
  takeOff(HER, SET, step('out'))
  same(said(), before, 'taken out as a whole')

  // A move kept alone, then the set with it.
  fresh()
  give(HER, row(slash), step('slash'))
  give(HER, row(backhand), step('backhand'))
  const alone = doc()
  give(HER, row(SET), step('the set'))
  same([ids(), own().filter((r) => r.id === slash).map((r) => r.set)], [[SET, ...MOVES], [SET]], 'in the list once, with its set')
  same(Object.fromEntries(Object.entries(doc()).filter(([k]) => !k.endsWith(SET))), alone, 'what was said of it by itself is still there')
  takeOff(HER, SET, step('out'))
  same([ids(), doc()], [[slash, backhand], alone], 'by itself again, where it was')

  // The way to stand.
  fresh()
  give(HER, row(SET), step('the set'))
  standIn(HER, own().find((r) => r.id === stance), step('stand'))
  same([standsIn(HER)[0], ids(), doc()[`${HER} ${stance}`].as], [stance, [SET, ...MOVES], 'stand'], 'its stance as the way to stand stays where it is in the list')
  takeOff(HER, SET, step('out'))
  same([standsIn(HER)[0], ids()], [stance, [stance]], 'and outlives the set')
  // Used and given up again while the set is there: nothing of it is left. One that was kept alone too, or stands by itself by now, stays.
  const usual = BASES.find((r) => r.id === 'stand-1'), stand = (id) => standIn(HER, own().find((r) => r.id === id) ?? usual, step('stand'))
  fresh()
  give(HER, row(SET), step('the set'))
  const only = said()
  stand(stance)
  stand(slash)
  stand(usual.id)
  same(said(), only, 'a move that somebody stood in for a while is not kept by that')
  history.undo()
  same([standsIn(HER)[0], ids()], [slash, [SET, ...MOVES]], 'Undo: the character stands in it again')
  takeOff(HER, SET, step('out'))
  stand(usual.id)
  same(ids(), [slash], 'one that outlived the set stays in the list')
  fresh()
  give(HER, row(stance), step('the stance'))
  give(HER, row(SET), step('the set'))
  const both = said()
  stand(stance)
  stand(usual.id)
  same(said(), both, 'one that was kept alone too is as it was')
  kept.set(KEY, JSON.stringify({ [`${HER} ${SET}`]: { item: HER, set: SET, order: 1000, as: 'stand' } }))
  same(standsIn(HER), ['stand-1'], 'nobody stands in a chain')

  // Moves alone and a set go past each other. No second set is there yet: a made-up one beside the real one says that a set goes with its moves.
  fresh()
  const heavy = MOVES.find((id) => id.includes('heavy'))
  give(HER, POSES[0], step('a pose'))
  give(HER, row(heavy), step('heavy'))
  en.stock({ poses: POSES.map((r) => r.entry), sword: SWORDPLAY.map((r) => r.entry), sets: [{ ...SWORD_SET, id: 'two-cuts-1', moves: { slash: SWORD_SET.moves.slash, backhand: SWORD_SET.moves.backhand } }] }, [])
  give(HER, en.SETS[0], step('a smaller set'))
  same(ids(), [POSES[0].id, heavy, 'two-cuts-1', stance, slash, backhand])
  same([canMove(HER, heavy, -1), canMove(HER, heavy, 1), canMove(HER, 'two-cuts-1', -1), canMove(HER, 'two-cuts-1', 1), canMove(HER, POSES[0].id, 1)], [false, true, true, false, false], 'neither goes past the poses')
  move(HER, 'two-cuts-1', -1, step('up'))
  same(ids(), [POSES[0].id, 'two-cuts-1', stance, slash, backhand, heavy], 'the set goes with all its moves')
  move(HER, heavy, -1, step('up'))
  same([ids(), Object.keys(doc()).length], [[POSES[0].id, heavy, 'two-cuts-1', stance, slash, backhand], 3], 'and a move alone past the whole set; nothing is written for its moves')

  // A set that this Studio does not know.
  const unknown = { [`${HER} halberd-1`]: { item: HER, set: 'halberd-1', order: 1000, later: { a: 1 } }, [`${HER} odd`]: { item: HER, set: 'odd', motion: 'wave-1', order: 1 } }
  kept.set(KEY, JSON.stringify(unknown))
  same(ids(), [], 'not in the list')
  give(HER, POSES[0], step('a pose'))
  same([doc()[`${HER} halberd-1`], doc()[`${HER} odd`]], Object.values(unknown), 'and not lost when something else is written')
  say('list: the set is one row and one Undo, its moves stand after it, a move kept alone comes back when it goes')
}

// What is laid on the clips, under ids made by chance: one of digits alone would be a number to an object, which lists it first.
{
  const { getRandomValues } = crypto, drawn = [0x4f9a01bc, 0x12345678, 0x2b5e1f00], store = en.laid('soundPlacements', (p) => p)
  crypto.getRandomValues = (to) => (to.set([drawn.shift()]), to)
  try {
    for (const clip of ['first', 'second']) store.keep([[en.newId(), { item: 'avatar:c_1', clip }]])
  } finally {
    crypto.getRandomValues = getRandomValues
  }
  same([...store.all()], [['4f9a01bc', { item: 'avatar:c_1', clip: 'first' }], ['2b5e1f00', { item: 'avatar:c_1', clip: 'second' }]], 'in the order they were laid in')
  say('laid: listed in the order it was laid in')
}

{
  const set = foundBy(SETS[0]).join(' | ')
  assert.ok(/One-handed sword/.test(set) && /Kiếm một tay/.test(set), 'found in both languages: ' + set)
}

// Sentences.
const vi = await page('vi')
const VIETNAMESE = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i
{
  const rules = [...Object.keys(en.LIMITS).filter((rule) => rule !== 'source'), ...Object.keys(en.BLADE)]
  /** What each page says of a rule that is broken, and of one that could not be read. */
  const both = (rule) => [en, vi].map((page) => {
    const { wrong } = page.told([{ rule, worst: 50, limit: 1, ok: false, side: 'left' }]), { unread } = page.told([{ rule, worst: null, limit: 1, ok: false }])
    same([wrong.length, unread.length], [1, 1], rule)
    return [...wrong, ...unread]
  })
  const heard = new Set()
  for (const rule of rules) {
    const [english, vietnamese] = both(rule)
    for (const [i, line] of english.entries()) {
      assert.ok(line.length > 10 && !/[{}]|undefined|NaN/.test(line) && !VIETNAMESE.test(line), `${rule}: ${line}`)
      assert.ok(VIETNAMESE.test(vietnamese[i]) && !/[{}]|undefined|NaN/.test(vietnamese[i]), `${rule}: ${vietnamese[i]}`)
      heard.add(line)
      heard.add(vietnamese[i])
    }
  }
  same(heard.size, rules.length * 4, 'two rules say the same')
  same(en.told([{ rule: 'front', worst: 51.2, limit: 45, ok: false }, { rule: 'self', worst: 2, limit: 0, ok: false }]).wrong.map((x) => x.replace(/\s/g, ' ')), ['the blade goes 2.0 cm into the body', 'the sword points 52° away from the front'], 'first what is furthest over its limit, of the body and of the blade alike')
}
{
  // Each way a set can be refused, by one that is broken so.
  const known = (id) => ((entry) => entry && en.knownOf(entry.is))(entryOf(id) ?? BASES.find((r) => r.id === id)?.entry)
  const broken = { form: (s) => delete s.name, motion: (s) => (s.stance = 'nothing-1'), move: (s) => (s.begins.attack = 'nothing'), loop: (s) => (s.stance = 'sword-slash-1'), legs: (s) => (s.walk.legs = 'side-left-1'), times: (s) => (s.moves.slash.leaves = 9) }
  const heard = new Set()
  for (const [code, breaks] of Object.entries(broken)) {
    const set = structuredClone(SWORD_SET)
    breaks(set)
    const no = en.movesetOf(set, known)
    same(no.refused, code, `${code}: ${JSON.stringify(no)}`)
    const lines = [en, vi].map((page) => page.refusal(no))
    assert.ok(lines.every((line) => line.includes(no.at) && !/[{}]|undefined/.test(line)), `${code} says where: ${lines}`)
    same(lines.map((line) => VIETNAMESE.test(line)), [false, true], code)
    for (const line of lines) heard.add(line.replace(no.at, ''))
  }
  same(heard.size, 12, 'two refusals say the same')
  say('words: every rule of the body and of the blade, and six refusals of a set, in two languages')
}
say('ok')
