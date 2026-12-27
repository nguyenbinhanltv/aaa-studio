// "Record video" (docs/planning/studio-next.md, VD1): a clip of the timeline as an MP4, on a build served by vite preview
// (headless, muted, port 14299, a temporary AAA_HOME). Runs on harbour; what only Studio Demo has (its Training room, a move
// held on a frame, a move's own floor and sky, one with a recorded track) is in projects/studio-demo/tests/browser/
// hiyuki-video.mjs. The file is read here box by box and decoded in the page, so the test
// needs no other program; ffprobe, when it is there, reads it too.
//   offer  the button on the camera's bar and its command: on with a clip on the stage, off with the reason in an effect's
//          room, without a clip and in a browser without an H.264 encoder; the recorder's chunk is not asked for before the
//          window opens
//   film   frames 10 to 69 of a clip at 1280x720: 60 frames at an even 60 a second, H.264 yuv420p in the limited range of
//          BT.709, the index before the frames; the first, the middle and the last one are the pictures that fixed steps
//          from the clip's start give (qa.sequence), nearer to them than to the step before and after; the size said before
//          is within a third of the real one; Save gives <character>-<clip>.mp4; a press beside the window does not drop the
//          film; a clip of 30 frames a second keeps its length; the skeleton and the bone paths on the stage are not
//          in the film; clip, frame, speed, camera and size are as before, of a clip that was held and of one
//          that played with the camera turning; axe has nothing to say
//   steps  what moves by the frame is as on the stage from the middle of a clip too: an effect placed on it, hair on springs
//   stop   the window closed at once, Stop and Esc in the middle, and an encoder that fails: no film, the choices again, all
//          as before; no other job while the size is told, and none told while another job has the stage; a press beside the
//          window stops nothing
//   long   the 18 s of a move, upright, for a phone: every frame, drawn upright from the first one on, at most one picture
//          and a few in the encoder at a time, and the page gives the film back when the window closes
//   agent  a film beside an agent (docs/planning/humanoit.md, HU6): what would move the stage is refused while the film is taken
//          and says which job runs, the state answers, and every frame is as without the agent; Record pressed in the middle of
//          an agent's picture from four sides ends that picture, and film, clip, speed and camera are the user's again; the
//          window opened while an agent has the model in clay names the user's own mode, or none
//   round  once round the character on black: as long as was asked, its end goes on into its first picture, seen from behind
//          half way, and nothing of the stage behind it; several clips on green, a group by
//          one box: each clip whole, one after another, the bar back on the clip it was on; without a clip Record is off
//   sound  with the project muted: the film has AAC beside the picture, as long as it; every sound lies within a frame of its
//          place on the clip, of one clip, of two one after another and in a turn; the speakers get nothing, and the mute
//          button and what is stored stay; Stop and a covered page leave all as before; a clip that is silent
//          gives a film without the track and says so; with a sound laid on it, it has that one, as another clip does; unmuted, the stage sounds again; off with its reason in a browser
//          without the encoder
//   node tests/studio-video.mjs <buildDir> [offer|film|steps|stop|agent|round|long|sound]
import './lib/harbour.mjs'
import './lib/demo-url.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { temporary } from './lib/tmp.mjs'
import { box, button, compare, ears, STILL, film, films, pick, places, reset, run, same, silent, start, state, taken } from './lib/films.mjs'
import { buildDir, launch, still } from './lib/studio-page.mjs'

const outDir = buildDir('node tests/studio-video.mjs <buildDir> [offer|film|steps|stop|agent|round|long|sound]', true)
const parts = process.argv.slice(3)
const wants = (part) => !parts.length || parts.includes(part)
const say = (...a) => console.log('[studio-video]', ...a)
const tmp = temporary('studio-video-').path
process.env.STUDIO_NOTES_DIR = join(tmp, 'notes')
process.env.STUDIO_QA_DIR = join(tmp, 'qa')
const { preview } = await import('vite')
const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 14299, strictPort: true }, logLevel: 'error' })
const base = server.resolvedUrls.local[0]
const browser = await launch()
const { open, whole, right } = films({ browser, base, say })
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js')

/** The window as it shows now: nothing for axe to say, and the keyboard goes on from the button that comes next. */
async function usable(page, next) {
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), next, 'the focus')
  await still(page)
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ path: AXE })
  const found = await page.evaluate(async () => (await window.axe.run('[data-dialog="film"]', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => v.id + ': ' + v.nodes[0].html))
  assert.deepEqual(found, [], `axe, with ${next} next`)
}
/** The size said before the film. Over a stage where next to nothing moves it is told too large, as harbour's is; that it is
 *  within a third of the real one for 18 s of a skill is for the demo's own test to say. */
const roughly = (said, mb) => assert(said > mb / 2 && said < mb * 2, `said ${said} MB, it is ${mb}`)
/** The first, the middle and the last frame of a film from step `from` of a clip are the pictures that fixed steps from the
 *  clip's start give (qa.sequence, at 1280x720), not those of the step before or after; gives those pictures. */
async function stage(page, file, v, from, of) {
  const n = v.frames.length, shots = await page.evaluate((n) => window.__studio.qa.sequence(n), from + n)
  const png = (step) => readFileSync(join(tmp, 'qa', shots[step - 1].file.split('/qa/').at(-1))).toString('base64')
  const tests = [0, Math.floor(n / 2), n - 1].flatMap((k) => [0, -1, 1].map((off) => [k, from + k + off]))
  const { decoded, found } = await compare(page, file, v, tests.map(([at, step]) => ({ at, png: png(step) })))
  say(of + ': frame, step, difference', JSON.stringify(tests.map((t, i) => [...t, found[i]])))
  assert.equal(decoded, n, 'frames decoded')
  for (const i of [0, 3, 6]) {
    assert(found[i] < 3, `${of}: frame ${tests[i][0]} is not the stage's picture: ${found[i]}`)
    assert(found[i] < found[i + 1] && found[i] < found[i + 2], `${of}: frame ${tests[i][0]} is nearer to another step: ${found.slice(i, i + 3)}`)
  }
  return png
}

try {
  if (wants('offer')) {
    const { page, asked, errors, close } = await open('ws=animation&item=keeper')
    const film = page.locator('#studio [data-ui="camera"] [data-cmd="video.open"]')
    const chunk = () => asked.some((p) => /\/film-[^/]+\.js$/.test(p))
    /** The command and the button say the same. */
    const off = async (why, shown = true) => {
      await page.waitForFunction(([why, shown]) => {
        const c = window.__studio.commands.list().find((c) => c.id === 'video.open'), b = document.querySelector('#studio [data-ui="camera"] [data-cmd="video.open"]')
        return !c.enabled && (!shown || (b.disabled && b.title.includes(why)))
      }, [why, shown], { timeout: 10000 })
    }
    await pick(page, 'HBR_NET')
    await page.waitForFunction(() => !document.querySelector('[data-ui="camera"] [data-cmd="video.open"]').disabled)
    assert.equal(await film.getAttribute('aria-label'), 'Record video')
    // One that has moves and no clip, and a weapon.
    await run(page, 'item.choose', 'crane')
    await page.waitForFunction(() => window.__studio.snapshot().item === 'crane')
    await off('Choose a clip')
    await run(page, 'item.choose', 'w:boathook')
    await off('Choose a clip')
    await run(page, 'ws.show', 'library')
    await off('', false)
    await page.evaluate(() => window.__studio.vfx.open('eclipse'))
    await page.waitForFunction(() => window.__studio.snapshot().room?.id === 'eclipse' && window.__studio.tl.clip === 'lib:eclipse')
    await off('', false)
    // Ctrl+K has the command locked, with the reason beside it.
    await page.keyboard.press('Control+k')
    await page.locator('[data-hook="command-input"]').fill('Record video')
    await page.locator('[data-ui="palette"]').getByText("An effect's room cannot be recorded yet", { exact: false }).waitFor({ timeout: 10000 })
    assert.equal(chunk(), false, 'the recorder was loaded before anybody asked for a film')
    assert.deepEqual(errors, [])
    await close()

    const bare = await open('ws=animation&item=keeper', () => { delete window.VideoEncoder })
    await pick(bare.page, 'HBR_NET')
    await bare.page.waitForFunction(() => { const b = document.querySelector('[data-ui="camera"] [data-cmd="video.open"]'); return b.disabled && b.title.startsWith('This browser cannot make an H.264 film') }, null, { timeout: 10000 })
    await run(bare.page, 'video.open')
    assert.equal(await box(bare.page).count(), 0)
    assert.deepEqual(bare.errors, [])
    await bare.close()
    say('offer: on with a clip, off with its reason in a room, without a clip, without an encoder')
  }

  if (wants('film')) {
    const FROM = 10, N = 60
    const { page, errors, asked, close } = await open('ws=animation&item=keeper')
    await pick(page, 'HBR_H2', 0.5)
    const before = await state(page)
    // The film first: what fixed steps give is asked for after it, so nothing of it can help.
    const { bytes, said, facts } = await film(page, { range: [FROM, FROM + N - 1], size: '1280x720', quality: 'full' })
    assert(asked.some((p) => /\/film-[^/]+\.js$/.test(p)))
    const v = whole(bytes, N, [1280, 720]), mb = bytes.length / 1e6
    assert.equal(said.seconds, 1)
    assert(Math.abs(said.mb - mb) <= mb / 3, `said ${said.mb} MB, it is ${mb}`)
    assert.equal(facts, `1 s, ${+mb.toFixed(1)} MB, 1280 × 720`)
    await same(page, before, 'after a film of a held clip')
    await usable(page, 'Save')
    await page.mouse.click(20, 400)
    assert(await button(page, 'Save').isVisible(), 'a press beside the window dropped the film')
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'Save', 'the focus after a press beside the window')
    const down = page.waitForEvent('download')
    await button(page, 'Save').click()
    const file = await down
    assert.equal(file.suggestedFilename(), 'harbour-keeper-hbr_h2.mp4')
    assert.deepEqual(readFileSync(await file.path()), bytes)
    // Record again: the choices, as they were.
    await button(page, 'Record again').click()
    await button(page, 'Record').waitFor()
    await usable(page, 'Record')
    assert.equal(await box(page).getByLabel('From frame').inputValue(), String(FROM))
    assert.equal(await page.evaluate(() => window.__film.urls.size), 0, 'the film before is still held')
    await button(page, 'Cancel').click()

    const png = await stage(page, bytes, v, FROM, 'a move')

    // The Studio's own marks on the stage: none is in the film.
    await run(page, 'rig.skeleton')
    await run(page, 'anim.markers.bones', true)
    const lined = await film(page, { range: [FROM, FROM + 19], size: '1280x720', quality: 'full' })
    const w = whole(lined.bytes, 20, [1280, 720]), pair = [{ at: 10, png: png(FROM + 10) }]
    const [marked, plain] = [(await compare(page, lined.bytes, w, pair)).apart[0], (await compare(page, bytes, v, pair)).apart[0]]
    say(`pixels of another colour than the stage: ${marked} with every mark on, ${plain} without`)
    assert(marked < plain + 150, `marks of the Studio in the film: ${marked} pixels, ${plain} without them`)
    await page.keyboard.press('Escape')
    await run(page, 'rig.skeleton')
    await run(page, 'anim.markers.bones', false)

    // HU5: clay is how the stage shows the model, so the film has it, frame for frame.
    await run(page, 'rig.mode', 'clay')
    await page.evaluate(() => window.__studio.rig.ready())
    const clay = await film(page, { range: [FROM, FROM + 19], size: '1280x720', quality: 'full' })
    await page.keyboard.press('Escape')
    const c = whole(clay.bytes, 20, [1280, 720]), own = (await compare(page, clay.bytes, c, pair)).found[0]
    say('a film in clay against the model in its own materials: ' + own)
    await stage(page, clay.bytes, c, FROM, 'a move in clay')
    assert(own > 3, 'the film does not show the clay')
    await run(page, 'rig.mode', 'base')

    // 30 frames a second of its own: 10 frames are a third of a second, and the film still has 60.
    await pick(page, 'HBR_WAVE')
    await page.evaluate(() => { window.__studio.tl.setSpeed(0.5); return window.__studio.commands.run('camera.spin') })
    const playing = await state(page)
    const slow = await film(page, { range: [10, 20], size: '1280x720', quality: 'phone' })
    whole(slow.bytes, 21, [1280, 720])
    await same(page, playing, 'after a film of a clip that plays, at half speed, with the camera turning')
    await page.keyboard.press('Escape')
    const t = () => page.evaluate(() => window.__studio.now().t)
    const at = await t()
    await page.waitForFunction((at) => window.__studio.now().t !== at, at)
    assert.deepEqual(errors, [])
    await close()
  }

  if (wants('steps')) {
    // Hair on springs: the sample VRM, saved in the project, on the workshop's walk of 30 frames a second.
    const { localEditor } = await import('../apps/api/editor.ts')
    const { sampleVRM } = await import('../packages/avatar/sample-vrm.mjs')
    const { state: doc, revision } = await localEditor()
    const saved = await localEditor({ action: 'save', base: revision, state: doc, upload: { label: 'Sample.vrm', base64: Buffer.from(sampleVRM({ name: 'Sample' })).toString('base64') } })
    const { page, errors, close } = await open('ws=animation&item=keeper')
    await pick(page, 'HBR_NET', 0)
    // An effect of the library on the clip, begun before the film does.
    await run(page, 'ws.show', 'library')
    await page.waitForFunction(() => window.__studio.commands.has('lib.place'))
    await run(page, 'lib.pick', 'fireball')
    await run(page, 'lib.place')
    await run(page, 'lib.start', { clip: 'HBR_NET', frame: 20 })
    await run(page, 'ws.show', 'animation')
    const [effect] = await page.evaluate(() => window.__studio.vfx.settled())
    assert.deepEqual([effect?.effect, effect?.here], ['fireball', true])
    const lit = await film(page, { range: [50, 70], size: '1280x720', quality: 'full' })
    await page.keyboard.press('Escape')
    await stage(page, lit.bytes, whole(lit.bytes, 21, [1280, 720]), 50, 'a placed effect')

    await page.evaluate((id) => window.__studio.choose(id), 'model:' + saved.state.models[0].id)
    await run(page, 'ws.show', 'animation')
    // On the stage once it has played a moment: the clips of the item before, which has a walk too, go as the model comes.
    await page.waitForFunction(() => { const s = window.__studio, own = !s.tl.list().some((c) => c.name === 'HBR_NET') && s.tl.list().some((c) => c.name === 'walk'); if (own && s.tl.clip !== 'walk') s.tl.pick('walk'); return own && s.now().name === 'walk' && s.now().t > 0.5 })
    await page.evaluate(() => window.__studio.tl.seek(0))
    const swung = await film(page, { range: [20, 30], size: '1280x720', quality: 'full' })
    await page.keyboard.press('Escape')
    await stage(page, swung.bytes, whole(swung.bytes, 21, [1280, 720]), 40, 'hair on springs')
    assert.deepEqual(errors, [])
    await close()
  }

  if (wants('stop')) {
    const { page, errors, close } = await open('ws=animation&item=keeper')
    await pick(page, 'HBR_ROUND', 3)
    const before = await state(page)
    const going = () => page.waitForFunction(() => (window.__studio.tasks.list()[0]?.done ?? 0) > 20, null, { timeout: 30000 })
    const chosen = async (when) => {
      await button(page, 'Record').waitFor()
      assert.equal(await box(page).locator('video').isVisible(), false, when + ': there is a film')
      assert.deepEqual(await page.evaluate(() => [window.__studio.tasks.list().length, window.__film.open]), [0, 0], when + ': a task or a picture is left')
      await same(page, before, when)
    }
    // Closed again while the stage still tells the size: a job like any other, but the film may be asked for.
    await run(page, 'video.open')
    const on = await page.waitForFunction(() => window.__film.made > 3 && Object.fromEntries(window.__studio.commands.list().filter((c) => ['video.record', 'qa.sequence'].includes(c.id)).map((c) => [c.id, c.enabled])))
    assert.deepEqual(await on.jsonValue(), { 'video.record': true, 'qa.sequence': false }, 'while the size is told')
    await page.keyboard.press('Escape')
    assert.equal(await box(page).count(), 0)
    await same(page, before, 'after closing at once')

    await start(page, {})
    await going()
    // Nothing else may take the stage meanwhile, and the film says how far it is.
    assert.equal(await page.evaluate(() => window.__studio.commands.list().find((c) => c.id === 'qa.sequence').enabled), false)
    assert.equal(await box(page).getByRole('progressbar').getAttribute('aria-valuemax'), String(18 * 60 + 1))
    await usable(page, 'Stop')
    await page.mouse.click(20, 400)
    await going()
    assert(await button(page, 'Stop').isVisible(), 'a press beside the window stopped the film')
    await button(page, 'Stop').click()
    await chosen('after Stop')
    await button(page, 'Record').click()
    await going()
    await page.keyboard.press('Escape')
    await chosen('after Esc')
    await page.evaluate(() => (window.__film.failAt = window.__film.made + 10))
    await button(page, 'Record').click()
    await page.getByText('The film could not be made', { exact: false }).first().waitFor({ timeout: 30000 })
    await page.evaluate(() => (window.__film.open = 0)) // the picture that failed was never given out
    await chosen('after a failure')
    // A job begun elsewhere, by an agent, with the window open: the stage is its own to its end, and tells the size then.
    const [shots, locked] = await page.evaluate(async () => {
      const job = window.__studio.qa.sequence(20), size = document.querySelector('[data-dialog="film"] select:has([value="1080x1920"])')
      size.value = '1080x1920'
      size.dispatchEvent(new Event('change', { bubbles: true }))
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const why = [...document.querySelectorAll('[data-dialog="film"] [data-cmd="video.record"]')].map((b) => b.getAttribute('aria-disabled') && b.title)[0]
      return [(await job).map((x) => `${x.w}x${x.h}`), why]
    })
    assert.deepEqual([...new Set(shots)], ['1280x720'], 'the size was told on top of another job')
    assert.match(String(locked), /^Frame sequence is running/, 'Record, while another job has the stage')
    await box(page).locator('[data-hook="film-estimate"]').filter({ hasText: / MB$/ }).waitFor({ timeout: 20000 })
    await page.keyboard.press('Escape')
    assert.equal(await box(page).count(), 0, 'Esc closes the window when no film is being taken')
    assert.equal(errors.filter((e) => !/could not be made/.test(e)).length, 0, errors.join('\n'))
    await close()
    say('stop: Stop, Esc and a failure leave the stage as it was')
  }

  if (wants('agent')) {
    const { page, errors, close } = await open('ws=animation&item=keeper')
    /** Each frame of a film, small, as light and dark. */
    const small = (file, v) => page.evaluate(async ({ file, frames, avcC, width, height }) => {
      const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), film = bytes(file), out = [], g = new OffscreenCanvas(160, 90).getContext('2d', { willReadFrequently: true })
      const d = new VideoDecoder({ output(f) { g.drawImage(f, 0, 0, 160, 90); f.close(); const p = g.getImageData(0, 0, 160, 90).data; out.push(Array.from({ length: 14400 }, (_, i) => (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3)) }, error(e) { throw e } })
      d.configure({ codec: 'avc1.64002A', description: bytes(avcC), codedWidth: width, codedHeight: height })
      frames.forEach((f, i) => d.decode(new EncodedVideoChunk({ type: f.key ? 'key' : 'delta', timestamp: Math.round((i * 1e6) / 60), data: film.subarray(f.at, f.at + f.size) })))
      await d.flush()
      return out
    }, { file: file.toString('base64'), frames: v.frames, avcC: v.avcC.toString('base64'), width: v.width, height: v.height })
    /** The frame of `a` that is furthest from the same one of `b`: the mean difference of a point. */
    const furthest = (a, b) => Math.max(...a.map((x, i) => x.reduce((sum, v, k) => sum + Math.abs(v - b[i][k]), 0) / x.length))
    await pick(page, 'walk')
    await page.evaluate(() => window.__studio.tl.setSpeed(0.5))
    const before = await state(page), CHOICES = { size: '1280x720', quality: 'full' }, N = 73
    const plain = async () => { const { bytes } = await film(page, CHOICES); await page.keyboard.press('Escape'); return small(bytes, whole(bytes, N, [1280, 720])) }
    const clean = await plain(), noise = furthest(await plain(), clean)
    // All an agent can ask of the window, again and again while the film is taken.
    const asked = page.evaluate(async () => {
      const S = window.__studio, films = () => S.tasks.list().find((x) => x.label === 'Record video')
      const ask = (does, args = {}) => S.agent({ does, args }).then((r) => r.answer.running ?? 'done', (e) => e.message), told = []
      while (!((films()?.done ?? 0) > 5)) await new Promise(requestAnimationFrame)
      for (const [does, args] of [['picture'], ['picture', { round: [0, 90] }], ['state'], ['picture', { item: 'crane' }], ['open', { item: 'crane' }], ['cost'], ['run', { command: 'camera.shot', args: 'back' }]]) told.push([does, await ask(does, args), !!films()])
      return told
    })
    const [{ bytes }, told] = await Promise.all([film(page, CHOICES), asked])
    await page.keyboard.press('Escape')
    for (const [does, said, during] of told) {
      assert(during, `the film was over before the agent asked: ${does}`)
      if (does === 'state') assert.deepEqual([said.length, said[0]?.name, said[0]?.of], [1, 'Record video', N], 'the state during a film')
      else assert.match(String(said), /^"Record video" is running in this window and has the stage until it is done\. Only the window's state answers meanwhile/, does + ' during a film')
    }
    const beside = furthest(await small(bytes, whole(bytes, N, [1280, 720])), clean)
    say(`agent: two films without one are ${noise.toFixed(2)} apart, one beside an agent ${beside.toFixed(2)}`)
    assert(beside < noise + 0.1, `a film beside an agent: a frame is ${beside.toFixed(2)} beside the one without`)
    await same(page, before, 'after a film beside an agent')
    // The window, opened while an agent has the model in clay: it gives that back, so the film is in the mode the user has.
    for (const [mode, says] of [['wire', ['The film shows the model as it stands now: Wireframe. For its own materials, turn that button on the picture off first.']], ['base', []]]) {
      await run(page, 'rig.mode', mode)
      await page.evaluate(() => window.__studio.rig.ready())
      const ended = await page.evaluate(async () => {
        const S = window.__studio
        let over = false
        const call = S.agent({ does: 'picture', args: { show: 'clay', round: [90, 180, 270, 0] } }).then(() => 'taken', (e) => e.message).finally(() => (over = true))
        while (!over && S.rig.mode() !== 'clay') await new Promise(requestAnimationFrame)
        void S.commands.run('video.open')
        return call
      })
      assert.match(ended, /^"Measure the film's size" is running in this window/)
      assert.deepEqual([await box(page).locator('[data-hook="film-mode"]').allTextContents(), await page.evaluate(() => window.__studio.rig.mode())], [says, mode], `the window opened while an agent had clay, for a user in ${mode}`)
      await page.keyboard.press('Escape')
      // The window opens again once the size is no longer being told.
      await page.waitForFunction(() => !window.__studio.tasks.list().length, null, { timeout: 5000 })
    }
    // Record, pressed while an agent looks from another side and the clip is held for it.
    await run(page, 'video.open')
    await box(page).locator('[data-hook="film-estimate"]').filter({ hasText: / MB$/ }).waitFor({ timeout: 20000 })
    const refused = await page.evaluate(async () => {
      const S = window.__studio, was = S.view().eye
      let over = false
      const call = S.agent({ does: 'picture', args: { round: [90, 180, 270, 0] } }).then(() => 'taken', (e) => e.message).finally(() => (over = true))
      while (!over && Math.hypot(...S.view().eye.map((x, i) => x - was[i])) < 0.3) await new Promise(requestAnimationFrame)
      void S.commands.run('video.record')
      return call
    })
    assert.match(refused, /^"Record video" is running in this window/)
    const late = await taken(page), after = furthest(await small(late.bytes, whole(late.bytes, N, [1280, 720])), clean)
    say(`agent: a film begun during a picture is ${after.toFixed(2)} apart`)
    assert(after < noise + 0.1, `a film begun during an agent's picture: a frame is ${after.toFixed(2)} beside the one without`)
    await page.keyboard.press('Escape')
    await same(page, before, 'after a film begun during an agent\'s picture')
    const at = await page.evaluate(() => window.__studio.now().t)
    await page.waitForFunction((at) => window.__studio.now().t !== at, at, { timeout: 5000 }).catch(() => assert.fail('the clip stands still after a film begun during an agent\'s picture'))
    assert.deepEqual(errors, [])
    await close()
  }

  if (wants('round')) {
    const { page, errors, close } = await open('ws=animation&item=keeper')
    // A turn takes a short clip again and again.
    await pick(page, 'HBR_HALT_2', 0.2)
    const before = await state(page), n = 4 * 60
    const { bytes, said } = await film(page, { range: [0, 1], camera: '4', ground: 'black', size: '1280x720', quality: 'phone' })
    assert.equal(said.seconds, 4)
    const v = whole(bytes, n, [1280, 720])
    const { found: [step, seam, half], corners } = await compare(page, bytes, v, [{ at: 0, to: 1 }, { at: n - 1, to: 0 }, { at: 0, to: n / 2 }])
    say(`round: a step ${step}, from the last frame to the first ${seam}, half way ${half}`)
    assert(seam < step * 2 + 0.3 && half > step * 3, `the turn is not closed, or none: ${[step, seam, half]}`)
    assert(corners.every((c) => c.slice(1).every((x) => x < 6)), 'something behind him on black: ' + JSON.stringify(corners))
    await same(page, before, 'after a turn')
    await page.keyboard.press('Escape')
    // Two groups by one box each, on green, from a clip of none of them.
    const list = await page.evaluate(() => window.__studio.tl.list().map(({ name, dur, fps = 30, group }) => ({ name, dur, fps, group })))
    const group = list.find((c) => c.name === 'HBR_A1').group, own = list.filter((c) => c.group === group), net = list.find((c) => c.name === 'HBR_NET')
    await pick(page, 'HBR_NET', 1)
    const held = await state(page), length = (c) => Math.round((Math.round(c.dur * c.fps) * 60) / c.fps) + 1
    const clips = await film(page, { clips: [group], camera: '', ground: 'green', size: '1280x720', quality: 'phone' })
    const w = whole(clips.bytes, [net, ...own].reduce((sum, c) => sum + length(c), 0), [1280, 720])
    const { corners: green } = await compare(page, clips.bytes, w, [{ at: 10, to: length(net) + 20 }])
    assert(green.every((c) => [1, 4, 7, 10].every((i) => c[i + 1] > c[i] * 2 + 20 && c[i + 1] > c[i + 2] * 1.5)), 'not green behind him: ' + JSON.stringify(green))
    await same(page, held, 'after a film of several clips')
    const down = page.waitForEvent('download')
    await button(page, 'Save').click()
    assert.equal((await down).suggestedFilename(), 'harbour-keeper-clips.mp4')
    await page.keyboard.press('Escape')
    // Nothing chosen: no film, and the window says what is missing.
    await page.locator('#studio [data-ui="camera"] [data-cmd="video.open"]').click()
    await box(page).getByLabel('Range').selectOption('several')
    await box(page).locator('[data-hook="film-clips"] [aria-checked="true"]').click()
    await box(page).locator('[data-hook="film-estimate"]').filter({ hasText: 'Choose at least one clip' }).waitFor()
    assert(await button(page, 'Record').isDisabled(), 'Record without a clip')
    assert.deepEqual(errors, [])
    await close()
  }

  if (wants('long')) {
    const { page, errors, close } = await open('ws=animation&item=keeper')
    await pick(page, 'HBR_ROUND', 1)
    const before = await state(page), n = 18 * 60 + 1
    const { bytes, said } = await film(page, { size: '1080x1920', quality: 'phone' })
    const v = whole(bytes, n, [1080, 1920])
    // The lens of an upright picture from the first frame on, in a page whose stage is wide.
    const { found: [step] } = await compare(page, bytes, { ...v, frames: v.frames.slice(0, 2) }, [{ at: 0, to: 1 }])
    assert(step < 1, 'the first frame is seen in another way than the second: ' + step)
    const mb = bytes.length / 1e6, w = await page.evaluate(() => ({ ...window.__film, urls: window.__film.urls.size }))
    say(`long: ${n} frames, ${mb.toFixed(1)} MB (said ${said.mb}), at most ${w.most} picture and ${w.waiting} in the encoder`)
    roughly(said.mb, mb)
    assert.deepEqual([w.made, w.open, w.most, w.urls], [n, 0, 1, 1])
    assert.equal(w.shape, '1080x1920', 'the stage is drawn in another shape than the film')
    assert(w.waiting <= 8, 'the encoder held ' + w.waiting)
    await same(page, before, 'after a long film')
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(() => window.__film.urls.size), 0, 'the film is held after the window closed')
    assert.deepEqual(errors, [])
    await close()
  }
  if (wants('sound')) {
    const { page, errors, close } = await open('ws=animation&item=keeper', ears)
    await pick(page, 'HBR_BELL', 0.5)
    const list = await page.evaluate(() => window.__studio.tl.list().map(({ name, dur, fps = 30 }) => ({ name, n: Math.round((Math.round(dur * fps) * 60) / fps) + 1 })))
    const length = (name) => list.find((c) => c.name === name).n
    const before = await state(page)
    await reset(page)
    const one = await film(page, { size: '1280x720', heard: true })
    whole(one.bytes, length('HBR_BELL'), [1280, 720], true)
    assert.match(one.facts, /1280 × 720$/)
    roughly(one.said.mb, one.bytes.length / 1e6)
    right(await places(page, one.bytes, [{ clip: 'HBR_BELL', at: 0 }]), 2, 'one clip')
    await silent(page, 'after a film with sound')
    await same(page, before, 'after a film with sound')
    await page.keyboard.press('Escape')

    // Stop while the sound is taken; then a page that is covered meanwhile.
    const hearing = () => page.waitForFunction(() => { const t = window.__studio.tasks.list()[0]; return t?.done > 5 && !window.__film.made })
    await start(page, { size: '1280x720', heard: true })
    await hearing()
    await button(page, 'Stop').click()
    await button(page, 'Record').waitFor()
    await same(page, before, 'after Stop in the sound')
    await button(page, 'Record').click()
    await hearing()
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')) })
    await page.getByText('The page was covered while the sound was taken', { exact: false }).first().waitFor()
    await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')) })
    await button(page, 'Record').waitFor()
    await same(page, before, 'after a covered page')
    await silent(page, 'after Stop and a covered page')
    await page.keyboard.press('Escape')

    // Two clips, and a turn that has one again and again.
    await reset(page)
    const name = (clip) => page.evaluate((c) => document.querySelector(`#studio [data-clip="${c}"]`).textContent.replace(/[\d.]+ s.*$/, '').trim(), clip)
    const two = await film(page, { clips: [await name('HBR_ROPE_2')], size: '1280x720', heard: true })
    whole(two.bytes, length('HBR_BELL') + length('HBR_ROPE_2'), [1280, 720], true)
    right(await places(page, two.bytes, [{ clip: 'HBR_BELL', at: 0 }, { clip: 'HBR_ROPE_2', at: length('HBR_BELL') / 60 }]), 3, 'two clips')
    await page.keyboard.press('Escape')
    await pick(page, 'HBR_BELL', 0.5)
    await reset(page)
    const n = length('HBR_BELL') / 60, round = await film(page, { camera: '4', size: '1280x720', heard: true })
    whole(round.bytes, 240, [1280, 720], true)
    right(await places(page, round.bytes, [0, 1, 2].map((k) => ({ clip: 'HBR_BELL', at: k * n }))), 4, 'a turn')
    await page.keyboard.press('Escape')

    // A clip that says nothing.
    await pick(page, 'HBR_HALT_1', 0.2)
    const still = await film(page, { camera: '', size: '1280x720', heard: true })
    whole(still.bytes, length('HBR_HALT_1'), [1280, 720])
    assert.match(still.facts, /Nothing sounds in it\.$/)
    await page.keyboard.press('Escape')
    // The same clip and another, each with a sound laid on a frame (TL3): both are in the film, on their frames.
    await run(page, 'ws.show', 'sfx')
    await page.waitForFunction(() => window.__studio.commands.has?.('sfx.place') ?? document.querySelector('#studio [data-sfx]'))
    const slot = await page.locator('#studio [data-sfx^="slot:"]').nth(2).getAttribute('data-sfx')
    for (const [clip, frame] of [['HBR_HALT_1', 12], ['HBR_BELL', 0]]) {
      await pick(page, clip, frame / 60)
      await run(page, 'sfx.pick', slot)
      await run(page, 'sfx.place')
    }
    assert.deepEqual((await page.evaluate(() => window.__studio.sounds.settled())).map((p) => [p.clip, p.frame]), [['HBR_HALT_1', 12], ['HBR_BELL', 0]])
    await run(page, 'ws.show', 'animation')
    await pick(page, 'HBR_HALT_1', 0.2)
    await reset(page)
    const laid = await film(page, { clips: [await name('HBR_BELL')], size: '1280x720', heard: true })
    whole(laid.bytes, length('HBR_HALT_1') + length('HBR_BELL'), [1280, 720], true)
    const found = await places(page, laid.bytes, [{ clip: 'HBR_BELL', at: 0 }, { clip: 'HBR_HALT_1', at: length('HBR_BELL') / 60 }])
    right(found, 4, 'with sounds laid on two clips')
    // The clip is played for its sounds: one laid on a frame is heard on the next one drawn, and a busy machine leaves one out.
    for (const [clip, t] of [['HBR_HALT_1', 0.2], ['HBR_BELL', 0]]) assert(found.some((x) => x.clip === clip && Math.abs(x.t - t) * 1000 <= 2 * STILL && x.like > 0.7), `the sound laid on ${clip} is not in the film`)
    await silent(page, 'after all of them')
    await page.keyboard.press('Escape')
    // The stage has its sounds back: unmuted (the browser itself stays silent), the speakers get the track again.
    await page.locator('#mute').click()
    await page.evaluate(() => window.__studio.tl.pick('HBR_BELL'))
    await page.waitForFunction(() => window.__heard.loudest > 0.01, null, { timeout: 15000 })
    assert.deepEqual(errors.filter((e) => !/was covered/.test(e)), [])
    await close()

    // A browser without the encoder says why, and films without the sound.
    const none = await open('ws=animation&item=keeper&clip=HBR_HALT_1', () => delete window.AudioEncoder)
    await none.page.locator('#studio [data-ui="camera"] [data-cmd="video.open"]').click()
    const off = box(none.page).getByRole('checkbox', { name: "With the clip's sound" })
    await none.page.waitForFunction(() => document.querySelector('[data-hook="film-sound"]')?.getAttribute('aria-checked') === 'false')
    assert.match(String(await off.getAttribute('title')), /cannot make the sound of a film/)
    await off.click({ force: true })
    assert.equal(await off.getAttribute('aria-checked'), 'false', 'the sound can be asked for without an encoder')
    await none.page.keyboard.press('Escape')
    assert.deepEqual(none.errors, [])
    await none.close()
    say('sound: in its place, for the film alone')
  }
  say('all good')
} finally {
  await browser.close()
  await server.close()
}
process.exit(0)
