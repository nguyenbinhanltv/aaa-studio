import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { REVISION } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
// The backend's store operations come in as an argument from its one documented surface for connectors
// (tools/connector-host.ts), so this connector imports nothing of apps/: `node tools/connector-host.ts tutien3d`.
import type { PilotBackend } from '../../tools/connector-host.ts'

const game = resolve(process.env.AAA_GAME || fileURLToPath(new URL('../../../tutien3d/', import.meta.url)))
export function gameTask(name: string, ...args: string[]) {
  execFileSync(process.execPath, ['tools/assets/' + name + '.ts', ...args], {
    cwd: game,
    windowsHide: true,
    stdio: 'inherit',
  })
}
export async function demo(api: PilotBackend) {
  const { Store, home, hash, init, loadRevision, decide, prepare, publish, snapshot, restore, verifyStore, submit, claim, attempt } = api
  const parent = join(home(), '..', 'pilot')
  mkdirSync(parent, { recursive: true })
  const dir = mkdtempSync(join(parent, 'run-'))
  console.log('Pilot', dir)
  const p = 'tutien3d'
  const file = join(dir, 'fixture.json')
  gameTask('fixture-runner', file)
  const { body, clips, maxTip, maxBoot } = JSON.parse(readFileSync(file, 'utf8'))
  assert.equal(REVISION, '180')
  const bytes = Buffer.from(body, 'base64')
  const model = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  assert.equal(model.animations.length, 6)
  for (const socket of clips.sockets) assert.ok(model.scene.getObjectByName(socket))
  const sources = [
    'contracts/tt-motion-v1.json',
    'src/game/animation.ts',
    'src/game/rules.ts',
    'src/game/combat/system.ts',
    'src/render/actors/procedural.ts',
    'src/render/actors/studio.ts',
    'src/render/animation/pose.ts',
    'tools/assets/guardian-fixture.ts',
    'tools/assets/local.ts',
  ]
  const hashes = Object.fromEntries(sources.map((name) => [name, hash(readFileSync(join(game, name)))]))
  const s = new Store(join(dir, 'studio'))
  const pins = []
  const name = 'guardian'
  const json = (name: string, value: unknown) => ({
    name,
    base64: Buffer.from(JSON.stringify(value)).toString('base64'),
  })
  try {
    const contract = init(s, p)
    for (const version of [1, 2]) {
      const v = loadRevision(s, p, name, contract, {
        source: 'co-thanh/procedural',
        proof: 'Local technical fixture from the game workspace',
        base: version - 1,
        scope: 'local-test',
        metadata: { hashes, maxTip, maxBoot },
        files: [
          { name: 'body.glb', base64: body },
          json('clips.json', clips),
          json('effects.json', { effect: 'guardian.sweep.v1', color: version === 1 ? 0xff2b0f : 0xff501e }),
          json('cues.json', { event: 'sweep', hz: version === 1 ? 361 : 342 }),
        ],
      })
      const input = { asset: name, rev: v.rev }
      const job = submit(s, p, 'verify-' + version, input)
      const task = claim(s, p, 'fixture')!
      const grant = { worker: task.worker, attempt: task.attempt, token: task.token }
      const files = attempt(s, p, job.id, 'input', grant).files!
      const report = files.map((f: { name: string; base64: string }) => {
        const data = Buffer.from(f.base64, 'base64')
        return { name: f.name, hash: hash(data), bytes: data.length }
      })
      assert.equal(attempt(s, p, job.id, 'complete', { ...grant, report }).status, 'succeeded')
      const { bundle, preview } = prepare(s, p, input)
      s.run(
        'insert into qa_runs(project,bundle,result,created) values(?,?,?,?)',
        p,
        bundle,
        JSON.stringify({ preview, maxBoot, maxTip, three: [180, 187], job: job.id }),
        Date.now(),
      )
      for (const step of ['content', 'publish'])
        decide(s, p, bundle, { step, decision: 'approved', preview }, 'fixture-test')
      const { hash: h } = publish(s, p, bundle, version)
      pins.push({ name, version, hash: h })
    }
    writeFileSync(join(dir, 'pins.json'), JSON.stringify(pins, null, 2), { flag: 'wx' })
    const state = await snapshot(s, join(dir, 'backup'))
    assert.deepEqual(state, verifyStore(s))
    console.log({ maxTip, maxBoot, state })
  } finally {
    s.close()
  }
  restore(join(dir, 'backup'), join(dir, 'restore'))
  return dir
}
if (import.meta.main) {
  console.error('The pilot runs through the backend: node tools/connector-host.ts tutien3d')
  process.exit(2)
}
