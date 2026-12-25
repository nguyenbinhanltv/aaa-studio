// The project session and the workspace gate (docs/architecture/overview.md#project-api), in Node with no browser:
//   - the lifecycle runs registered -> active -> mounted -> suspended -> mounted -> disposed, and refuses steps out of order
//   - a "practice" or "audio" contribution that project.json does not declare is dropped at mount; characters, effects and
//     environment need no declaration
//   - suspend, resume and dispose reach the stage; every cleanup the session took runs once, last first, and a listener
//     it added is taken off
//   - a project with no capability offers Nhân vật and Hoạt ảnh only; each capability opens its own workspace
//   node tests/project-session.mjs
import assert from 'node:assert/strict'
import './lib/studio-modules.mjs'
const { projectSession } = await import('../apps/studio/project/lifecycle.ts')
const { workspaceAccess } = await import('../apps/studio/project/capabilities.ts')

const project = (capabilities = []) => ({ id: 'p', name: 'P', entry: '/projects/p/index.html', capabilities })
const calls = []
const stage = (more = {}) => ({
  scene: {}, canvas: {}, lights: {}, view() {}, rate: () => 1,
  suspend: () => calls.push('suspend'), resume: () => calls.push('resume'), dispose: () => calls.push('dispose'),
  ...more,
})
const practice = { host: {}, fight: {}, fighters: [], opponents: [], standIn: { name: '', sub: '' }, capture() {} }
const audio = { sounds: async () => ({}) }

// ---- lifecycle and its order
{
  const s = projectSession(project())
  assert.equal(s.phase, 'registered')
  assert.throws(() => s.mount(stage()), /phase registered/, 'mount before activate is refused')
  s.activate()
  assert.equal(s.phase, 'active')
  assert.throws(() => s.activate(), /phase active/, 'activate twice is refused')
  const warn = console.warn
  const warned = []
  console.warn = (m) => warned.push(String(m))
  try {
    s.mount(stage({ practice, audio, characters: { items: [], book: [] }, effects: { moves: {} }, environment: { arenas: () => ({}), objects: [], names: {} } }))
  } finally {
    console.warn = warn
  }
  assert.equal(s.phase, 'mounted')
  assert.deepEqual(Object.keys(s.caps).sort(), ['characters', 'effects', 'environment'], 'undeclared practice and audio are dropped')
  assert.equal(warned.length, 2, 'one warning for each dropped contribution: ' + warned.join(' | '))

  const order = []
  s.own(() => order.push('first'))
  s.own(() => order.push('second'))
  const target = new EventTarget()
  let heard = 0
  s.listen(target, 'ping', () => heard++)
  target.dispatchEvent(new Event('ping'))
  s.suspend()
  assert.equal(s.phase, 'suspended')
  s.resume()
  assert.equal(s.phase, 'mounted')
  s.dispose()
  s.dispose()
  target.dispatchEvent(new Event('ping'))
  assert.equal(heard, 1, 'the listener is off after dispose')
  assert.deepEqual(order, ['second', 'first'], 'cleanups run once, last first')
  assert.deepEqual(calls, ['suspend', 'resume', 'dispose'], 'the stage hears suspend, resume and dispose once')
  assert.equal(s.phase, 'disposed')
  let late = 0
  s.own(() => late++)
  assert.equal(late, 1, 'a cleanup given after dispose runs at once')
}

// ---- declared capabilities are kept
{
  const s = projectSession(project(['practice', 'audio']))
  s.activate()
  s.mount(stage({ practice, audio }))
  assert.ok(s.caps.practice && s.caps.audio, 'declared practice and audio are kept')
  assert.ok(s.declares('practice') && !s.declares('avatar'))
}

// ---- the workspace gate
const offered = (caps, declared = []) => {
  const s = projectSession(project(declared))
  s.activate()
  s.mount(stage(caps))
  const a = workspaceAccess(s)
  return ['character', 'charakuru', 'animation', 'vfx', 'sfx', 'library', 'arena'].filter((id) => a.has(id))
}
assert.deepEqual(offered({}), ['character', 'animation'], 'a project with no capability: Nhân vật and Hoạt ảnh only')
assert.deepEqual(offered({ effects: { moves: { a: [] } } }), ['character', 'animation'], 'an empty move list opens no Kỹ năng VFX')
assert.deepEqual(offered({ effects: { moves: { a: [{}] } } }), ['character', 'animation', 'vfx'])
assert.deepEqual(offered({ effects: { moves: {}, rooms: [{}] } }), ['character', 'animation', 'library'])
assert.deepEqual(offered({}, ['vfx-library']), ['character', 'animation', 'library'])
assert.deepEqual(offered({}, ['avatar']), ['character', 'charakuru', 'animation'])
assert.deepEqual(offered({ practice, audio }, ['practice', 'audio']), ['character', 'animation', 'sfx', 'arena'])
assert.deepEqual(offered({ practice, audio }), ['character', 'animation'], 'undeclared practice and audio open nothing')
{
  const s = projectSession(project())
  s.activate()
  s.mount(stage())
  assert.match(workspaceAccess(s).why('arena') ?? '', /Phòng tập/, 'a closed workspace says why')
  assert.equal(workspaceAccess(s).why('animation'), undefined)
}
// The library of effects: a project made in the Studio lacks it only where the build does. For somebody who only looks it is
// closed, whatever is declared for the effects placed there.
{
  const of = (p) => {
    const s = projectSession(p)
    s.activate()
    s.mount(stage())
    const a = workspaceAccess(s)
    return [a.has('library'), a.reference, a.why('library')]
  }
  const made = { ...project(), entry: '/editor.html' }, { markShared } = await import('../apps/studio/project/shared.ts')
  assert.deepEqual(of(project()), [false, false, 'Dự án chưa có thư viện hiệu ứng'])
  assert.deepEqual(of(made), [false, false, 'Bản Studio này không có thư viện hiệu ứng'])
  assert.deepEqual(of({ ...made, capabilities: ['vfx-library'] }), [true, true, undefined])
  markShared({ of: 'An', may: 'look' })
  assert.deepEqual(of({ ...made, capabilities: ['vfx-library'] }), [false, false, 'An chia sẻ dự án này chỉ để xem'])
}
console.log('project-session: lifecycle, declared capabilities and the workspace gate pass')
