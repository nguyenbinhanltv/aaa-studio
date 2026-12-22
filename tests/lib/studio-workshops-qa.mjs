// Studio v2 A5: part qa of tests/studio-workshops.mjs (the testing tools, apps/studio/qa.ts and apps/studio/perfhud.ts).
//
// Hit-stop and shake: since 2026-12-21 the fighter is the stand-in (projects/studio-demo/content/practice/stand-in.ts),
// which has no attack, so __studio.qa.probe() measures none: no stops, the 150 fixed steps run out with hit-stop on or
// off alike, and the camera's eye does not shake at shake 1 or 0 (under 1e-4 m); the hit-stop and shake switches still
// reach the probe. The test checks that, until a new fighter brings an attack to measure again.
// Perf HUD: open, 10 s of a looping move (the Tacet Construct's parry) make at most 40 mutation records under the strip
// (at least 5: it is live) and no childList record; the draw calls and triangles it shows are those of the frame it names. GPU memory
// (estimated): the same item chosen twice gives the same gpuBytes; tacet, hiyuki, tacet are logged. "P" writes one PNG
// of the drawing buffer's size, not one colour; a run of 60 fixed steps of the parry writes 60 files numbered 1 to 60;
// two pictures of the pure frame sample, held, match (their sha256 is recorded; the GPU is not bit-identical between
// draws, so the gate is the pixels).
// The QA bundle written on one page and read on a new one gives back the same state (L7's StudioState), hit-stop and
// shake; a version 2 file is refused and changes nothing. /__studio/qa answers 403 to another Origin, a cross-site fetch or a POST
// without X-Studio. The files go to STUDIO_QA_DIR (a temporary folder here), and `git status` is the same after.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** Width and height in a PNG's IHDR. */
const pngSize = (buf) => ({ w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) })
/** Where the server put a file it reports as "<anything>/<date>/<name>". */
const inDir = (dir, file) => path.join(dir, ...file.split('/').slice(-2))

export async function qaPart({ open, base, report, outDir }) {
  const r = (report.qa = {})
  // Every check runs and says what it saw; the part fails at the end if any did.
  const failed = []
  const check = async (name, fn) => {
    try {
      await fn()
    } catch (e) {
      failed.push(name + ': ' + e.message)
      console.log('qa FAILED', name + ':', e.message)
    }
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-qa-'))
  const was = process.env.STUDIO_QA_DIR
  process.env.STUDIO_QA_DIR = dir
  const status = () => execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' })
  const gitBefore = status()
  try {
    const page = await open(base + 'studio')
    const ev = (fn, arg) => page.evaluate(fn, arg)
    const wait = (ms) => page.waitForTimeout(ms)
    await ev(() => window.__studio.choose('tacet'))
    await page.waitForFunction(() => window.__studio.now().name === 'Idle', null, { timeout: 60000 })
    await wait(1200)

    // ---- Hit-stop and shake: the stand-in fighter has no attack to measure ----
    await check('hitstop and shake', async () => {
      const probe = () => ev(() => window.__studio.qa.probe())
      const on = await probe()
      await ev(() => window.__studio.commands.run('arena.hitstop', false))
      const off = await probe()
      await ev(() => window.__studio.commands.run('arena.hitstop', true))
      await ev(() => window.__studio.commands.run('arena.shake', 0))
      const still = await probe()
      await ev(() => window.__studio.commands.run('arena.shake', 1))
      fs.writeFileSync(path.join(outDir, 'studio-workshops-qa-probe.json'), JSON.stringify({ on, off, still }))
      r.hitstop = { move: on.name, on: on.steps, off: off.steps, stopSteps: on.stopSteps, stops: on.stops, firstHit: on.hitAt }
      r.shake = Object.fromEntries(['eyeSd', 'shakeSd', 'studioSd', 'samples'].map((k) => [k, { one: on[k], zero: still[k] }]))
      console.log('qa hitstop', JSON.stringify(r.hitstop), 'shake', JSON.stringify(r.shake))
      assert.deepEqual([on.stop, off.stop, still.shake, on.shake], [true, false, 0, 1], 'the hit-stop and shake switches do not reach the probe')
      assert.deepEqual([on.stops, on.stopSteps, off.stops], [[], 0, []], 'the stand-in reports hit-stops: ' + JSON.stringify(r.hitstop))
      assert.deepEqual([on.steps, off.steps], [150, 150], 'a move ended without an attack: ' + JSON.stringify(r.hitstop))
      assert(on.shakeSd < 1e-4 && still.shakeSd < 1e-4, 'the camera shook without an attack: ' + JSON.stringify(r.shake))
    })

    // ---- Perf HUD ----
    await check('perf hud', async () => {
    await ev(() => window.__studio.commands.run('perf.hud', true))
    await ev(() => window.__studio.commands.run('fx.loop', 'parry'))
    await wait(600)
    const hud = await ev(async () => {
      const root = document.querySelector('#studio [data-hook="perf-hud-row"]')
      let records = 0, childList = 0
      const o = new MutationObserver((l) => { records += l.length; childList += l.filter((m) => m.type === 'childList').length })
      o.observe(root, { subtree: true, childList: true, attributes: true, characterData: true })
      await new Promise((r) => setTimeout(r, 10000))
      o.disconnect()
      const s = window.__studio.perf.hud()
      return { records, childList, text: s.text, shown: s.shown, open: s.open, visible: root.querySelector('[data-hook="perf-hud"]').checkVisibility() }
    })
    await ev(() => window.__studio.commands.run('fx.loop', 'parry'))
    const nums = hud.text.replace(/\u202f/g, '').match(/(\d+) FPS · (\d+) lệnh vẽ · (\d+) tam giác · (\d+) shader · GPU ~([\d.]+) MB ước lượng/)
    r.hud = { records: hud.records, childList: hud.childList, text: hud.text, frame: hud.shown?.frame }
    console.log('qa hud', JSON.stringify(r.hud))
    assert(hud.open && hud.visible, 'the HUD is not shown')
    // At most four writes a second (rule R2). The strip writes only a changed string: the construct's parry changes its
    // draw calls less than Qingxiao's chain did, so the floor only says the strip is live.
    assert(hud.records <= 40 && hud.records >= 5, 'HUD mutation records in 10 s: ' + hud.records)
    assert.equal(hud.childList, 0, 'HUD childList records')
    assert(nums, 'HUD text: ' + hud.text)
    assert.deepEqual([+nums[2], +nums[3]], [hud.shown.calls, hud.shown.triangles], 'HUD numbers against its frame')
    assert(hud.shown.calls > 0 && hud.shown.triangles > 0, 'HUD frame ' + JSON.stringify(hud.shown))
    })

    // ---- GPU memory, estimated ----
    await check('gpu memory', async () => {
    const mem = async (id) => {
      await ev((id) => window.__studio.choose(id), id)
      await wait(1500)
      return ev(() => window.__studio.perf.memory())
    }
    const a = await mem('tacet'), b = await mem('tacet')
    const walk = [await mem('tacet'), await mem('hiyuki'), await mem('tacet')]
    r.memory = { twice: [a.gpuBytes, b.gpuBytes], walk: walk.map((m) => ({ gpuBytes: m.gpuBytes, geometries: m.geometries, textures: m.textures, programs: m.programs })), parts: a.parts }
    console.log('qa memory', JSON.stringify(r.memory))
    assert.equal(a.gpuBytes, b.gpuBytes, 'the same item twice gives two gpuBytes')
    assert(a.gpuBytes > 1e6, 'gpuBytes ' + a.gpuBytes)
    })

    // ---- P ----
    await check('P', async () => {
    await ev(() => document.activeElement?.blur())
    const n0 = await ev(() => window.__studio.qa.shots().length)
    await page.keyboard.press('p')
    await page.waitForFunction((n) => window.__studio.qa.shots().length > n, n0, { timeout: 15000 })
    const p = await ev(() => ({ shot: window.__studio.qa.shots().at(-1), size: window.__studio.qa.size() }))
    const png = fs.readFileSync(inDir(dir, p.shot.file))
    const colours = await ev(async (b64) => {
      const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob())
      const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d')
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, img.width, img.height).data, seen = new Set()
      for (let i = 0; i < d.length && seen.size < 64; i += 4 * 97) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2])
      return seen.size
    }, png.toString('base64'))
    r.shot = { file: p.shot.file, size: pngSize(png), buffer: p.size, colours, sha256: p.shot.sha256 }
    console.log('qa shot', JSON.stringify(r.shot))
    assert(p.shot.file.includes('/') && /^tacet-[a-z0-9_]+-f\d+\.png$/.test(path.basename(p.shot.file)), 'shot name ' + p.shot.file)
    assert.deepEqual(r.shot.size, { w: p.size.w, h: p.size.h }, 'the PNG is not the drawing buffer\'s size')
    assert(colours > 1, 'the PNG is one colour')
    })

    // ---- 60 fixed steps ----
    await check('sequence', async () => {
    await ev(() => window.__studio.fx('parry'))
    await wait(2500)
    const run = await ev(() => window.__studio.qa.sequence(60))
    const frames = run.map((s) => s.frame)
    const names = run.map((s) => path.basename(s.file))
    const onDisk = fs.readdirSync(path.dirname(inDir(dir, run[0].file)))
    r.sequence = { count: run.length, first: names[0], last: names.at(-1), distinctSha: new Set(run.map((s) => s.sha256)).size }
    console.log('qa sequence', JSON.stringify(r.sequence))
    assert.equal(run.length, 60, 'pictures in the run')
    assert.deepEqual(frames, Array.from({ length: 60 }, (_, i) => i + 1), 'frame numbers')
    for (const n of names) assert(onDisk.includes(n), n + ' not written')
    assert(r.sequence.distinctSha > 30, 'the run hardly moves: ' + r.sequence.distinctSha + ' different pictures')
    })

    // ---- A pure source, twice ----
    await check('pure', async () => {
    await ev(() => window.__studio.choose('tacet'))
    await wait(800)
    const src = await ev(async () => {
      const v = window.__studio.vfx
      const src = v.sources('spec')[0]
      await v.pick(src.id)
      await v.seek(40)
      window.__studio.tl.stop?.(true)
      await new Promise((r) => setTimeout(r, 800))
      return { id: src.id, scrub: src.scrub }
    })
    // Both pictures have one name (the same item, clip and frame): each file is read before the next shot.
    const take = async () => {
      const x = await ev(() => window.__studio.qa.shot())
      return { sha: x.sha256, file: x.file, b64: fs.readFileSync(inDir(dir, x.file)).toString('base64') }
    }
    const x = await take()
    await wait(300)
    const y = await take()
    const pure = { ...src, a: x.sha, b: y.sha, file: x.file }
    // The pixels of the two pictures: share changed by more than 8/255 in a channel (replay.ts's measure), largest step.
    const [pa, pb] = [x.b64, y.b64]
    Object.assign(pure, await ev(async ([a, b]) => {
      const read = async (b64) => {
        const img = await createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob())
        const c = new OffscreenCanvas(img.width, img.height), g = c.getContext('2d')
        g.drawImage(img, 0, 0)
        return g.getImageData(0, 0, img.width, img.height).data
      }
      const x = await read(a), y = await read(b)
      let changed = 0, most = 0, differ = 0
      for (let i = 0; i < x.length; i += 4) {
        const d = Math.max(Math.abs(x[i] - y[i]), Math.abs(x[i + 1] - y[i + 1]), Math.abs(x[i + 2] - y[i + 2]))
        if (d) differ++
        if (d > 8) changed++
        if (d > most) most = d
      }
      return { pixels: x.length / 4, differ, changed: changed / (x.length / 4), most }
    }, [pa, pb]))
    r.pure = { ...pure, sameSha: pure.a === pure.b }
    console.log('qa pure', JSON.stringify(r.pure))
    assert.equal(pure.scrub, 'pure')
    // This machine's GPU does not draw a frame bit for bit the same twice (docs/development/studio-agents.md): the sha256 is
    // compared and recorded, and the gate is the pixels, with the held-frame measure of tests/studio-lab.mjs made ten
    // times stricter: under 0.2 % of the pixels off by more than 8/255.
    assert(pure.changed < 0.002, 'two pictures of a held pure source differ beyond GPU noise: ' + JSON.stringify(r.pure))
    })

    // ---- The QA bundle, out and back in on a new page ----
    await check('bundle', async () => {
    await ev(async () => {
      const s = window.__studio
      s.choose('hiyuki')
      const until = performance.now() + 60000
      while (s.now().name !== 'idle' && performance.now() < until) await new Promise((r) => setTimeout(r, 100))
      await new Promise((r) => setTimeout(r, 1200))
      s.arena('neutral-grid:dark') // outside the Phong tap only the shared stage comes back from a state (N1); Toi differs from the default Sang
      s.shot('portrait') // N1's shots: full, portrait, back (close is gone)
      s.tl.pick('HYK_A2')
      s.tl.seek(0.5)
      await s.commands.run('arena.hitstop', false)
      await s.commands.run('arena.shake', 0.5)
    })
    await wait(500)
    const bundle = await ev(() => window.__studio.qa.bundle())
    r.bundle = { state: bundle.state, tuning: bundle.tuning, perf: bundle.perf, shots: bundle.shots.length }
    assert.equal(bundle.schema, 'vesper-studio-qa')
    assert.equal(bundle.version, 1)
    // The state is L7's StudioState (apps/studio/state.ts, __studio.snapshot()).
    assert(bundle.state.v === 2 && bundle.state.item === 'hiyuki' && bundle.state.arena === 'neutral-grid:dark' && bundle.state.shot === 'portrait', 'the state in the bundle: ' + JSON.stringify(bundle.state))
    assert(bundle.state.clip === 'HYK_A2' && Math.abs(bundle.state.t - 0.5) < 1e-3, 'the clip and time in the bundle: ' + JSON.stringify(bundle.state))
    assert(bundle.shots.every((s) => /^[0-9a-f]{64}$/.test(s.sha256)), 'bundle shots')
    await page.close()
    const fresh = await open(base + 'studio')
    await fresh.waitForTimeout(800)
    const bad = await fresh.evaluate(async (b) => {
      const before = JSON.stringify(window.__studio.qa.state())
      const res = await window.__studio.qa.load({ ...b, version: 2 })
      return { res, same: JSON.stringify(window.__studio.qa.state()) === before }
    }, bundle)
    assert(!bad.res.ok && bad.same, 'a version 2 bundle: ' + JSON.stringify(bad))
    const back = await fresh.evaluate(async (b) => {
      const res = await window.__studio.qa.load(b)
      await new Promise((r) => setTimeout(r, 800))
      // HIYUKI's clips are in once her model is (she is the first item, still loading on a new page).
      const until = performance.now() + 60000
      while (window.__studio.qa.state().clip !== b.state.clip && performance.now() < until) await new Promise((r) => setTimeout(r, 200))
      return { res, state: window.__studio.qa.state(), tuning: window.__studio.qa.tuning() }
    }, bundle)
    r.bundle.back = back
    console.log('qa bundle', JSON.stringify({ out: bundle.state, back: back.state }))
    assert(back.res.ok, 'import: ' + JSON.stringify(back.res))
    // Every field the same; the clip time within a millisecond, the camera's numbers within 1e-6.
    const near = (k, x, y) => typeof x === 'number' && typeof y === 'number' ? Math.abs(x - y) < (k === 't' ? 1e-3 : 1e-6)
      : Array.isArray(x) && Array.isArray(y) ? x.length === y.length && x.every((v, i) => near(k, v, y[i]))
      : JSON.stringify(x) === JSON.stringify(y)
    const keys = [...new Set([...Object.keys(bundle.state), ...Object.keys(back.state)])]
    const differ = keys.filter((k) => !near(k, bundle.state[k], back.state[k]))
    r.bundle.differ = differ
    assert.deepEqual(differ, [], 'the state after import differs in ' + differ.map((k) => `${k}: ${JSON.stringify(bundle.state[k])} / ${JSON.stringify(back.state[k])}`).join(', '))
    assert.deepEqual(back.tuning, { stop: false, shake: 0.5 }, 'hit-stop and shake after import')
    await fresh.close()
    })

    // ---- The route refuses other sites ----
    await check('guard', async () => {
    const url = base + '__studio/qa/file?name=2026-01-01/x.png'
    const body = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    const codes = {
      origin: (await fetch(url, { method: 'POST', headers: { 'X-Studio': '1', Origin: 'http://evil.example', 'Content-Type': 'image/png' }, body })).status,
      crossSite: (await fetch(base + '__studio/qa', { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status,
      noHeader: (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body })).status,
      badName: (await fetch(base + '__studio/qa/file?name=../x.png', { method: 'POST', headers: { 'X-Studio': '1', 'Content-Type': 'image/png' }, body })).status,
    }
    r.guard = codes
    console.log('qa guard', JSON.stringify(codes))
    assert.deepEqual(codes, { origin: 403, crossSite: 403, noHeader: 403, badName: 400 }, 'the route\'s answers')
    assert(!fs.existsSync(path.join(dir, '2026-01-01')), 'a refused request wrote a file')
    })
    if (!page.isClosed()) await page.close()
  } finally {
    if (was === undefined) delete process.env.STUDIO_QA_DIR
    else process.env.STUDIO_QA_DIR = was
    r.files = fs.readdirSync(dir, { recursive: true }).length
    fs.rmSync(dir, { recursive: true, force: true })
  }
  r.git = status() === gitBefore
  if (!r.git) failed.push('git status changed during the part')
  console.log('qa', JSON.stringify({ files: r.files, git: r.git }))
  assert.deepEqual(failed, [], 'part qa')
}
