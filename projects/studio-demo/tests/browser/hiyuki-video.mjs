// "Record video" (docs/planning/studio-next.md, VD1, VD3) where Studio Demo has something no other project has. The window,
// the file, Stop, long films and the sound of a clip are proven on harbour in tests/studio-video.mjs.
//   offer  off with the reason in the Training room, and while a frame of a move the fight plays is held
//   film   frames 10 to 69 of a chain with its effects are the pictures that fixed steps from its start give, and the joint
//          points of the project's own panel are not in the film
//   round  a move with its own floor and sky, once round on black: nothing of either is behind her
//   long   the size said before the 18 s of Water, upright for a phone, is within a third of the real one
//   sound  a move that sounds from one recorded track, which an element plays on the stage: in its place in the film, with
//          nothing from the speakers of a muted project; unmuted, they have it again
//   node projects/studio-demo/tests/browser/hiyuki-video.mjs <buildDir> [offer|film|round|long|sound]
// Port 14378, a temporary AAA_HOME, headless Chrome with --mute-audio.
import '../../../../tests/lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { temporary } from '../../../../tests/lib/tmp.mjs'
import { compare, ears, film, films, pick, places, reset, run, same, silent, state } from '../../../../tests/lib/films.mjs'
import { buildDir, launch } from '../../../../tests/lib/studio-page.mjs'

const outDir = buildDir('node projects/studio-demo/tests/browser/hiyuki-video.mjs <buildDir> [offer|film|round|long|sound]', true)
const parts = process.argv.slice(3), wants = (part) => !parts.length || parts.includes(part)
const say = (...a) => console.log('[hiyuki-video]', ...a)
const tmp = temporary('hiyuki-video-').path
process.env.STUDIO_NOTES_DIR = join(tmp, 'notes')
process.env.STUDIO_QA_DIR = join(tmp, 'qa')
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14378, strictPort: true }, logLevel: 'error' })
const browser = await launch()
const { open, whole, right } = films({ browser, base: server.resolvedUrls.local[0], say })
const HER = 'ws=animation&item=hiyuki'
try {
  if (wants('offer')) {
    const { page, errors, close } = await open(HER)
    const off = (why) => page.waitForFunction((why) => {
      const c = window.__studio.commands.list().find((c) => c.id === 'video.open'), b = document.querySelector('#studio [data-ui="camera"] [data-cmd="video.open"]')
      return !c.enabled && b.disabled && b.title.includes(why)
    }, why, { timeout: 10000 })
    await pick(page, 'greet')
    await run(page, 'ws.show', 'arena')
    await off('A fight cannot be recorded yet')
    await run(page, 'ws.show', 'animation')
    await page.waitForFunction(() => window.__studio.commands.list().find((c) => c.id === 'video.open').enabled)
    // A move the fight plays, held on a frame, would go on with the film.
    await run(page, 'item.choose', 'tacet')
    // It is on stage once the page has loaded the fight, and only then has this move: asked for earlier, nothing plays.
    await page.waitForFunction(() => window.__studio.snapshot().item === 'tacet')
    await run(page, 'ws.show', 'vfx')
    await run(page, 'fx.play', 'parry')
    // It plays once the fight is loaded.
    await page.waitForFunction(() => document.documentElement.dataset.studioFx === 'parry')
    await page.evaluate(() => window.__studio.vfx.seek(20))
    await off('A frame of the move is held')
    assert.deepEqual(errors, [])
    await close()
    say('offer: off with its reason in the fight and while a move is held')
  }

  if (wants('film')) {
    const { page, errors, close } = await open(HER), FROM = 10, N = 60, size = [1280, 720]
    await pick(page, 'HYK_CHAIN_2', 0.5)
    const plain = await film(page, { range: [FROM, FROM + N - 1], size: '1280x720', quality: 'full' }), v = whole(plain.bytes, N, size)
    await page.keyboard.press('Escape')
    const shots = await page.evaluate((n) => window.__studio.qa.sequence(n), FROM + N)
    const png = (step) => readFileSync(join(tmp, 'qa', shots[step - 1].file.split('/qa/').at(-1))).toString('base64')
    const at = [0, N / 2, N - 1], { found } = await compare(page, plain.bytes, v, at.flatMap((k) => [0, -1, 1].map((off) => ({ at: k, png: png(FROM + k + off) }))))
    say('film: frames against their step and the ones beside it', JSON.stringify(found))
    for (const i of [0, 3, 6]) assert(found[i] < 3 && found[i] < found[i + 1] && found[i] < found[i + 2], `frame ${at[i / 3]} is not the stage's picture: ${found.slice(i, i + 3)}`)
    const joints = page.getByLabel('Joint points')
    await joints.check()
    const marked = await film(page, { range: [FROM, FROM + 19], size: '1280x720', quality: 'full' })
    const apart = async (bytes, n) => (await compare(page, bytes, whole(bytes, n, size), [{ at: 10, png: png(FROM + 10) }])).apart[0], [on, off] = [await apart(marked.bytes, 20), await apart(plain.bytes, N)]
    say(`film: pixels of another colour than the stage: ${on} with the joint points on, ${off} without`)
    assert(on < off + 150, `joint points in the film: ${on} pixels, ${off} without them`)
    assert.deepEqual(errors, [])
    await close()
  }

  if (wants('round')) {
    const { page, errors, close } = await open(HER)
    await pick(page, 'HYK_A1', 0.2)
    const before = await state(page), n = 4 * 60
    const { bytes } = await film(page, { range: [0, 1], camera: '4', ground: 'black', size: '1280x720', quality: 'phone' })
    const { found: [step, seam, half], corners } = await compare(page, bytes, whole(bytes, n, [1280, 720]), [{ at: 0, to: 1 }, { at: n - 1, to: 0 }, { at: 0, to: n / 2 }])
    say(`round: a step ${step}, from the last frame to the first ${seam}, half way ${half}`)
    assert(seam < step * 2 + 0.3 && half > step * 3, `the turn is not closed, or none: ${[step, seam, half]}`)
    assert(corners.every((c) => c.slice(1).every((x) => x < 6)), 'something behind her on black: ' + JSON.stringify(corners))
    await same(page, before, 'after a turn')
    assert.deepEqual(errors, [])
    await close()
  }

  if (wants('long')) {
    const { page, errors, close } = await open(HER)
    await pick(page, 'Hiyuki_Water', 1)
    const { bytes, said } = await film(page, { size: '1080x1920', quality: 'phone' }), mb = bytes.length / 1e6
    whole(bytes, 18 * 60 + 1, [1080, 1920])
    say(`long: ${mb.toFixed(1)} MB, said ${said.mb}`)
    assert(Math.abs(said.mb - mb) <= mb / 3, `said ${said.mb} MB, it is ${mb}`)
    assert.deepEqual(errors, [])
    await close()
  }

  if (wants('sound')) {
    const { page, errors, close } = await open(HER, ears)
    await pick(page, 'Hiyuki_Moon', 0.5)
    const before = await state(page)
    await reset(page)
    const own = await film(page, { range: [0, 89], size: '1280x720', heard: true })
    whole(own.bytes, 90, [1280, 720], true)
    right(await places(page, own.bytes, [{ clip: 'Hiyuki_Moon', at: 0 }]), 1, 'a move with its own track')
    await silent(page, 'after a film with sound')
    await same(page, before, 'after a film with sound')
    await page.keyboard.press('Escape')
    // The stage has its sounds back: unmuted (the browser itself stays silent), the speakers get the track again.
    await page.locator('#mute').click()
    await page.evaluate(() => window.__studio.tl.pick('Hiyuki_Moon'))
    await page.waitForFunction(() => window.__heard.loudest > 0.01, null, { timeout: 15000 })
    assert.deepEqual(errors, [])
    await close()
  }
  say('all good')
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
