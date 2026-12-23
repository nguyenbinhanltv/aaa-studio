import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NAMES, ROUTES, STORE, STUDIO, WORKSHOP, addressOf, errorsOf, find, isWorkshop, matcher, opens } from '../routes/index.ts'
import { KIND, STEP } from '../routes/workshop.ts'

const engine = (file: string) => import(new URL('../avatar/' + file, import.meta.url).href)

test('no two tables use one name', () => {
  assert.equal(NAMES.length, [STORE, WORKSHOP, STUDIO].reduce((n, t) => n + Object.keys(t).length, 0))
})

test('a call finds its row: the address with fewer named parts goes first, and only commands of the document share one', () => {
  const row = (server: 'api' | 'studio', method: string, path: string) => find(server, method, path).map((h) => h.name)
  const p = '/studio-api/v1/projects/my-game/'
  assert.deepEqual(row('api', 'GET', p + 'avatars/versions'), ['finished.list'])
  assert.deepEqual(row('api', 'HEAD', p + 'avatars/c_4k2m9x1a/versions/3.vrm'), ['finished.vrm'])
  assert.deepEqual(find('api', 'GET', p + 'avatars/c_4k2m9x1a/files/a/b.png')[0].params, { project: 'my-game', character: 'c_4k2m9x1a', path: 'a/b.png' })
  assert.deepEqual(row('studio', 'GET', '/__studio/vfx/effects'), ['effects.list'])
  assert.deepEqual(row('api', 'DELETE', p + 'assets'), [])
  assert.deepEqual(row('api', 'GET', p + 'assets/sword'), [])
  for (const name of NAMES)
    for (const [server, at] of [['api', ROUTES[name].api], ['studio', ROUTES[name].studio]] as const) {
      if (!at) continue
      const { example, params = {}, method } = ROUTES[name]
      const address = addressOf(at, { project: 'my-game', ...example.params })
      const found = find(server, method, address)
      assert.ok(found.some((h) => h.name === name), `${name}: ${address} is not found`)
      assert.ok(found.length === 1 || address.endsWith('/editor'), `${name}: ${found.map((h) => h.name)} share ${address}`)
      assert.deepEqual(Object.keys(matcher(at)(address)!).sort(), [...Object.keys(params), ...(at.includes('{project}') ? ['project'] : [])].sort(), `${name}: the parts of its path`)
    }
})

test('who may call: an agent that looks needs no more than the read key, one that changes has its own, and nothing shared, deleted or worked is an agent\'s', () => {
  for (const name of NAMES) {
    const r = ROUTES[name]
    assert.match(r.does, /^[A-Z].*\.$/, name)
    if (r.api) assert.ok(r.who.length, `${name}: no key opens it`)
    if (r.agent === 'look') assert.ok(!r.api || r.who.includes('read') || r.who.includes('anyone'), `${name}: an agent that looks has the read key only`)
    if (r.api) assert.equal(opens(r, 'agent'), r.agent !== 'never' && !r.who.includes('anyone'), `${name}: the agent key opens what an agent may, and no more`)
    if (r.agent === 'edit' || r.agent === 'asked') assert.ok(!r.api || (r.who.includes('agent') && !(r.agent === 'edit' && r.who.includes('read'))), `${name}: changing needs the agent key`)
    if (r.who.every((w) => w === 'worker' || w === 'create') && r.who.length) assert.equal(r.agent, 'never', name)
    if (isWorkshop(r)) assert.equal(r.api, r.studio, name)
    assert.ok(errorsOf(r).every((e) => e.status >= 400), name)
  }
  for (const name of ['releases.publish', 'releases.revoke', 'reviews.decide', 'models.purge', 'characters.delete', 'document.reset', 'projects.create', 'document.read', 'document.save', 'document.restore', 'models.file', 'agents.may', 'agents.undo'] as const) assert.equal(ROUTES[name].agent, 'never', name)
})

test('the lists the table copies are the engine\'s', async () => {
  assert.deepEqual([...STEP], [...(await engine('requests/kind.mjs')).STEP_ORDER])
  assert.deepEqual([...KIND].sort(), Object.keys((await engine('requests/registry.mjs')).KINDS).sort())
})
