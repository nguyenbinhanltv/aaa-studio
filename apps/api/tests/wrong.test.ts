import { test } from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { formOf, read } from '../form.ts'
import { failureOf } from '../faults.ts'
import { ROUTES, NAMES, isBytes } from '../routes/index.ts'
import { givenTo, withBody } from '../looking.ts'
import { closest, heard } from '../wrong.ts'

const said = (form: z.ZodType, given: unknown, example?: unknown) => {
  try {
    read(form, given, example)
  } catch (e) {
    return (e as { said: string }).said
  }
  assert.fail('taken: ' + JSON.stringify(given))
}
const Find = z.object({ words: z.string(), list: z.enum(['items', 'effects']).optional(), page: z.number().int().optional() })
const Picture = z.object({ item: z.string().optional(), camera: z.enum(['full', 'back']).optional(), ground: z.enum(['light', 'dark']).optional() })
const Changes = z.object({ changes: z.array(z.discriminatedUnion('change', [z.object({ change: z.literal('level'), sound: z.string(), level: z.number().nullable() }), z.object({ change: z.literal('note'), text: z.string() })])) })

test('a name nobody knows is refused, with the one that was meant and an example', () => {
  assert.equal(said(Find, { query: 'x' }, { words: 'fire' }), 'There is no "query": the name is "words". Example: {"words":"fire"}')
  assert.equal(said(Find, { words: 'x', colour: 'red' }), 'There is no "colour": it takes words, list and page.')
  assert.equal(said(Picture, { view: 'back', background: '#111' }), 'There is no "view": the name is "camera" (full or back). There is no "background": the name is "ground" (light or dark).')
  assert.equal(said(Changes, { changes: [{ change: 'level', id: 'a', volume: 2 }] }), 'There is no "id" in "changes.0": it takes change, sound and level. There is no "volume" in "changes.0": the name is "level". "changes.0.sound" is missing (text).')
  assert.equal(said(z.object({}), { a: 1 }), 'There is no "a": it takes nothing.')
  assert.deepEqual(['itemId', 'item_id', 'Items', 'character', 'itm'].map((n) => closest(n, ['clip', 'item'])), ['item', 'item', 'item', 'item', 'item'])
  assert.deepEqual(['dry_run', 'startFrame', 'size', 'colours', 'nonsense'].map((n) => closest(n, ['try', 'frame', 'scale', 'colors'])), ['try', 'frame', 'scale', 'colors', undefined])
})

test('a name that means the same is read as the right one, where that is certain', () => {
  const form = formOf(z.object({ words: z.string(), list: z.string().optional(), camera: z.string().optional(), frame: z.number().optional(), scale: z.number().optional() }))
  assert.deepEqual(heard(form, { query: 'ice', type: 'effects', view: 'back' }), { words: 'ice', list: 'effects', camera: 'back' })
  // Not a number of another kind, not over a name that is there, not one of two, and not what nobody knows.
  for (const same of [{ words: 'ice', time: 2, size: 2 }, { words: 'ice', query: 'fire' }, { query: 'ice', text: 'fire', q: 'x' }, { colour: 'red' }, 'ice', undefined]) assert.deepEqual(heard(form, same), same)
})

test('what is missing, or of another form, is told with what it has to be', () => {
  assert.equal(said(Find, {}), '"words" is missing (text).')
  assert.equal(said(Find, { words: 3, page: '2' }), '"words" is 3: it has to be text. "page" is the text "2": it has to be a whole number.')
  assert.equal(said(Find, { words: 'x', list: 'things' }), '"list" is the text "things": it has to be items or effects.')
  assert.equal(said(Changes, { changes: { sound: 'a' } }), '"changes" is an object: it has to be a list.')
  assert.equal(said(Changes, { changes: [{ change: 'level', sound: 'a', level: '1' }] }), '"changes.0.level" is the text "1": it has to be a number or null.')
  assert.match(said(Changes, { changes: [{ change: 'volume' }] }), /"changes\.0\.change" is the text "volume": it has to be level or note\./)
  assert.match(said(Changes, 'x'), /^What was sent is the text "x": it has to be an object\.$/)
  assert.ok(said(Find, { words: 1, ['x'.repeat(5000)]: 1 }).length < 11000)
})

test('a list of a fixed length says how many it takes', () => {
  const said = (() => { try { read(z.strictObject({ colors: z.tuple([z.string(), z.string(), z.string()]).nullable() }), { colors: ['blue'] }) } catch (e) { return failureOf(e)?.message } })()
  assert.match(String(said), /"colors" has 1: it takes 3\./)
})

test('what a form leaves open stays open', () => {
  const open = z.object({ any: z.unknown(), by: z.record(z.string(), z.number()), more: z.looseObject({ id: z.string() }), none: z.string().nullable() })
  const value = { any: { a: [{ b: 1 }] }, by: { x: 1, y: 2 }, more: { id: 'a', z: 1 }, none: null }
  assert.deepEqual(read(open, value), value)
})

test('each address of the API takes its own example, and refuses a name it does not have', async () => {
  for (const name of NAMES) {
    const row = ROUTES[name], { example } = row
    const query = new URLSearchParams(Object.entries(example.query ?? {}).map(([k, v]) => [k, String(v)]))
    const params = Object.fromEntries(Object.entries(example.params ?? {}).map(([k, v]) => [k, String(v)]))
    givenTo(row, params, query)
    query.set('colour', 'red')
    assert.throws(() => givenTo(row, params, query), (e) => /There is no "colour"/.test(failureOf(e)!.message), name)
    if (!row.body || isBytes(row.body)) continue
    assert.equal(await withBody(row, example.body, () => 'done'), 'done', name)
    if (example.body && typeof example.body === 'object') await assert.rejects(withBody(row, { ...example.body, colour: 'red' }, () => assert.fail(name + ' was done')), (e) => /There is no "colour"/.test(failureOf(e)!.message), name)
  }
})
