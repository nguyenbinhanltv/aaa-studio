import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { flips, rotations } from '../tools/glb-quats.mjs'

const file = 'public/assets/qingxiao/qingxiao.glb'
const eventsFile = 'public/assets/qingxiao/qingxiao-events.json'
const buf = readFileSync(file)
const doc = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)))
const qEvents = JSON.parse(readFileSync(eventsFile, 'utf8'))

const triangles = doc.meshes.reduce(
  (s, m) => s + m.primitives.reduce((ps, p) => ps + doc.accessors[p.indices].count / 3, 0),
  0,
)
const rawBuf = readFileSync('tools/blender/out/qingxiao-anim.glb')
const rawDoc = JSON.parse(rawBuf.subarray(20, 20 + rawBuf.readUInt32LE(12)))
const bodyNode = rawDoc.nodes.find((n) => n.name === 'Qingxiao_Body')
const posAcc = rawDoc.accessors[rawDoc.meshes[bodyNode.mesh].primitives[0].attributes.POSITION]
const minY = posAcc.min[1]
const maxY = posAcc.max[1]

assert(triangles >= 20000 && triangles <= 35000, `Expected 20k-35k tris, got ${triangles}`)
assert(
  Math.abs(minY) < 0.02 && Math.abs(maxY - 1.72) < 0.03,
  `Expected 1.72m grounded height, got [${minY.toFixed(3)}, ${maxY.toFixed(3)}]`,
)
assert(!Object.values(flips(await rotations(file))).some(Boolean), 'Expected 0 quaternion hemisphere flips')

for (const name of [
  'scabbard_socket',
  'weapon_socket',
  'blade_hilt',
  'blade_tip',
  'flight_sword_anchor',
  'Hair_Back_C_1',
  'Hair_Back_C_4',
  'Hair_Front_L_1',
  'Hair_Front_R_1',
  'Sleeve_L_1',
  'Sleeve_L_3',
  'Sleeve_R_1',
  'Sleeve_R_3',
  'Sash_L_1',
  'Sash_R_1',
  'Sash_Back_1',
  'Hagoromo_L_1',
  'Hagoromo_L_4',
  'Hagoromo_R_1',
  'Hagoromo_R_4',
]) {
  assert(doc.nodes.some((n) => n.name === name), `Missing rig node ${name}`)
}

const REQUIRED_CLIPS = [
  'Idle_Graceful',
  'Idle_Drawn',
  'Walk',
  'Run_Start',
  'Run_Loop',
  'Sprint_Loop',
  'Run_Stop',
  'Turn_Pivot_180',
  'Jump',
  'Fall_Loop',
  'Land_Soft',
  'Dodge_Ground',
  'Dodge_Back',
  'Dodge_Left',
  'Dodge_Right',
  'Dodge_Counter',
  'Stringblade_1',
  'Stringblade_2',
  'Stringblade_3',
  'Stringblade_4',
  'MidAir_1',
  'MidAir_2',
  'MidAir_3',
  'Plunge',
  'Severing_Note_Judgement',
  'Severing_Note_Ascendant',
  'Heavy_Stringblade',
  'Ephemeral_1',
  'Ephemeral_2',
  'Ephemeral_3',
  'Ephemeral_4',
  'Ephemeral_Dodge_Counter',
  'Heavens_Reckoning',
  'Sword_Flight_Takeoff',
  'Sword_Flight_Loop',
  'Sword_Flight_Land',
  'Sword_Glide_Start',
  'Sword_Glide_Loop',
  'Sword_Glide_Stop',
  'Sword_Dodge',
  'Hit_React',
  'Air_Hit_React',
  'Parry_Deflect',
  'Outro_Depart',
  'Victory_Sheathe',
  'Intro_Tonality_Shift',
  'Billows_Beneath_Heaven',
]

const clipNames = new Set(doc.animations.map((a) => a.name))
assert.equal(qEvents.fps, 60)
assert.equal(doc.animations.length, REQUIRED_CLIPS.length)

let totalHits = 0
let totalSmears = 0
for (const c of REQUIRED_CLIPS) {
  assert(clipNames.has(c), `Missing GLB clip ${c}`)
  const m = qEvents.clips[c]
  assert(m, `Missing event metadata for ${c}`)
  assert(m.duration > 0 && m.fps === 60, `Invalid duration/fps on ${c}`)
  assert(['Sheathed', 'Drawn', 'Transcendence'].includes(m.stanceTag), `Invalid stanceTag on ${c}: ${m.stanceTag}`)
  assert(
    ['ground', 'enter', 'active', 'glide', 'maintain', 'exit'].includes(m.swordFlightState),
    `Invalid swordFlightState on ${c}: ${m.swordFlightState}`,
  )
  assert(Array.isArray(m.lungeVelocity) && m.lungeVelocity.length >= 2, `Invalid lungeVelocity on ${c}`)
  assert(Array.isArray(m.smearWindow), `Missing smearWindow on ${c}`)
  assert(Array.isArray(m.hitboxWindow), `Missing hitboxWindow on ${c}`)
  assert(Array.isArray(m.vfxTrigger), `Missing vfxTrigger on ${c}`)
  for (const [s0, s1] of m.smearWindow) {
    assert(Number.isFinite(s0) && Number.isFinite(s1) && s0 >= 0 && s1 <= 1 && s0 < s1, `Bad smearWindow on ${c}`)
    totalSmears++
  }
  for (const hb of m.hitboxWindow) {
    assert(hb.start >= 0 && hb.end <= 1 && hb.start < hb.end && hb.hitstopMs > 0, `Bad hitboxWindow on ${c}`)
    totalHits++
  }
}

console.log({
  triangles,
  minY: +minY.toFixed(4),
  height: +maxY.toFixed(4),
  clips: doc.animations.length,
  totalHits,
  totalSmears,
})

const server = await preview({ build: { outDir: process.env.DIST || 'dist' }, preview: { host: '127.0.0.1', port: 4189 } })
const browser = await chromium.launch({ channel: 'chrome' })
const errors = []
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
})
page.on('pageerror', (e) => errors.push(e.message))
page.on('request', (r) => {
  const url = r.url()
  // Sound effects are synthesized: the only audio files the game may fetch are the BGM tracks.
  if (/\/audio\//i.test(url)) errors.push(url)
  else if (/\.(ogg|mp3|wav)(\?|$)/i.test(url) && !/\/assets\/bgm\//i.test(url)) errors.push(url)
})
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.url())
})

const data = () => page.evaluate(() => JSON.parse(document.querySelector('canvas').dataset.team))
const key = (k) => page.keyboard.press(k)
const attack = () => page.mouse.click(910, 493)
const wait = (ms) => page.waitForTimeout(ms)
const shot = async (n) => {
  if (process.env.SHOTS) await page.screenshot({ path: 'work/team-' + n + '.jpg', quality: 93 })
}
const until = async (name, value, timeout = 5000) =>
  page.waitForFunction(
    ([name, v]) => JSON.parse(document.querySelector('canvas').dataset.team)[name] === v,
    [name, value],
    { timeout },
  )
const idle = async () => {
  await wait(70)
  await until('move', '')
}

try {
  await page.goto(server.resolvedUrls.local[0] + '?story=0&teamQA')
  await page.waitForSelector('canvas[data-ready]', { timeout: 60000 })
  await page.click('#qingKit summary')
  await wait(610)
  await page.evaluate(() => {
    window.ms = []
    let last = 0
    function count(t) {
      if (last) window.ms.push(t - last)
      last = t
      requestAnimationFrame(count)
    }
    requestAnimationFrame(count)
  })

  // 1. Full Qingxiao combat & Quick-Swap rotation at 1.0x
  await key('2')
  await until('active', 1)
  await idle()

  // Ground Shift triggers nimble Dodge_Ground
  await key('Shift')
  await until('clip', 'Dodge_Ground')
  await wait(120)
  await shot('dodge')
  await idle()

  await attack()
  await idle()
  assert.equal((await data()).heart, 29)

  await attack()
  await until('ascendant', true)
  await wait(196)
  await key('e')
  await until('flight', true)
  await idle()
  await shot('flight')

  await attack()
  await idle()
  assert.equal((await data()).air, 1)

  await attack()
  await idle()
  assert.equal((await data()).air, 2)

  await attack()
  await idle()
  assert.equal((await data()).ground, 2)
  assert(!(await data()).flight)

  await attack()
  await idle()
  assert.equal((await data()).ground, 3)

  await key('e')
  await idle()
  assert((await data()).cd.E > 18)
  assert.equal((await data()).heart, 74)

  await attack()
  await idle()
  assert.equal((await data()).heart, 100)

  await page.click('#fillForte')
  await until('cadence', 100)
  await key('f')
  await until('trans', true)
  await wait(240)
  await shot('forte')
  await idle()

  for (let i = 1; i <= 4; i++) {
    await attack()
    await until('steps', i)
    await idle()
  }
  assert.equal((await data()).heart + (await data()).cadence, 0)

  await key('f')
  await until('trans', false)
  await shot('reckoning')
  await idle()

  // Airborne Shift chains Sword_Glide_Start -> Sword_Glide_Loop -> Sword_Glide_Stop consuming 20 STA
  await key('Shift')
  await until('clip', 'Sword_Glide_Start')
  await until('clip', 'Sword_Glide_Loop')
  await wait(80)
  assert((await data()).sta < 88)
  await until('clip', 'Sword_Glide_Stop')
  await idle()

  await key('Space')
  await idle()
  assert(!(await data()).flight)

  await page.click('#fillEnergy')
  await key('r')
  await until('move', 'liberation')
  await wait(440)
  await shot('billows')
  await until('hits', 10)
  await shot('strings')
  await wait(210)
  await shot('beam')
  await idle()
  assert.equal((await data()).energy, 0)
  assert((await data()).cd.R > 21)

  // Quick-Swap 1 <-> 2 at 1.0x
  await page.click('#fillIntro')
  await key('1')
  await until('active', 0)
  await wait(135)
  assert((await data()).manifest > 0 && (await data()).erosion > 0)

  await wait(870)
  await page.click('#fillIntro')
  await attack()
  await key('2')
  await until('active', 1)
  assert((await data()).flight && (await data()).aura > 13)
  await shot('intro')
  await idle()

  await key('e')
  await idle()
  assert(!(await data()).flight)

  await page.click('#fly')
  await until('clip', 'Sword_Flight_Takeoff')
  await until('flight', true)
  await wait(180)
  await shot('takeoff')
  await idle()
  await key('1')
  await until('active', 0)
  assert(!(await data()).flight)
  assert((await data()).manifest > 0)

  console.log(
    'Rotation passed',
    await page.evaluate(() => {
      const times = window.ms.sort((a, b) => a - b)
      return {
        frames: times.length,
        meanFps: Math.round((times.length * 1000) / times.reduce((a, b) => a + b, 0)),
        p99: +times[Math.floor(times.length * 0.99)].toFixed(1),
        worst: +times.at(-1).toFixed(1),
        over17: times.filter((n) => n > 17).length,
      }
    }),
  )

  // Held heavy LMB check
  await key('x')
  await page.click('#toQing')
  await until('active', 1)
  await idle()

  // Live gameplay check of new clips: Ground Jump -> Fall_Loop -> Land_Soft, 4-way dodges, Qi Flight Land, Parry, Hurt, Victory
  await key('Space')
  await until('clip', 'Jump')
  await wait(240)
  await shot('jump')
  await until('clip', 'Fall_Loop')
  assert(!(await data()).flight && (await data()).alt > 0.2, 'Expected airborne free-fall without flight deck')
  await until('clip', 'Land_Soft')
  await idle()
  assert.equal((await data()).clip, 'Idle_Drawn', 'Expected Drawn stance idle right after grounded Jump/Land_Soft')

  // 4-way locked-on dodges (Back / Left / Right)
  for (const [holdKey, expectedClip] of [
    ['KeyS', 'Dodge_Back'],
    ['KeyA', 'Dodge_Left'],
    ['KeyD', 'Dodge_Right'],
  ]) {
    await wait(560)
    await page.keyboard.down(holdKey)
    await wait(45)
    await key('Shift')
    await until('clip', expectedClip)
    await page.keyboard.up(holdKey)
    await idle()
  }

  // Walk cycle (V toggle + W)
  await key('KeyV')
  await page.keyboard.down('KeyW')
  await until('clip', 'Walk')
  await wait(220)
  await page.keyboard.up('KeyW')
  await key('KeyV')
  await idle()

  // Perfect Sword_Dodge launching directly into Sword Flight, then Air_Hit_React & Qi depletion -> Sword_Flight_Land
  await page.evaluate(() => {
    const qa = window.__qingQA
    qa.party.members[1].cd.Shift = 0
    qa.party.input('Shift', false, { x: 0, y: 0, z: 0, lengthSq: () => 0 }, true, true)
  })
  await until('clip', 'Sword_Dodge')
  await until('flight', true)
  await idle()
  await page.evaluate(() => {
    window.__qingQA.party.hurt(false)
  })
  await until('clip', 'Air_Hit_React')
  await idle()
  await page.evaluate(() => {
    window.__qingQA.party.s.qi = 0
  })
  await until('clip', 'Sword_Flight_Land')
  await idle()
  assert(!(await data()).flight, 'Expected Sword_Flight_Land to exit flight cleanly')

  await page.evaluate(() => {
    window.__qingQA.party.parry()
  })
  await until('clip', 'Parry_Deflect')
  await wait(110)
  await shot('parry')
  await idle()

  await page.evaluate(() => {
    window.__qingQA.party.hurt(false)
  })
  await until('clip', 'Hit_React')
  await idle()

  await page.evaluate(() => {
    window.__qingQA.party.victory()
  })
  await until('clip', 'Victory_Sheathe')
  await wait(700)
  await shot('victory')
  await idle()

  // Held heavy LMB check
  await key('x')
  await page.click('#toQing')
  await until('active', 1)
  await idle()
  await page.click('#fillForte')
  await wait(45)
  await page.mouse.move(910, 493)
  await page.mouse.down()
  await wait(408)
  await page.mouse.up()
  await until('trans', true)
  await idle()

  // 2. Verify ALL 47 clips + 1 <-> 2 Quick-Swaps at BOTH 1.0x and 0.5x speed with 0 NaNs
  for (const rate of [1.0, 0.5]) {
    const report = await page.evaluate(
      async ({ clips, rate }) => {
        const qa = window.__qingQA
        qa.setRate(rate)
        if (qa.party.s.active !== 1) {
          qa.party.s.swap = 0
          qa.swap(1)
        }
        const results = []
        for (const name of clips) {
          qa.party.previewClip(name)
          // Step across 4 animation frames so mixer blends, foot locks, banking & SpringBones all execute
          for (let f = 0; f < 4; f++) {
            await new Promise((r) => requestAnimationFrame(r))
          }
          const a = qa.party.auditPose()
          results.push({ name, ...a })
        }
        // Test 1 <-> 2 Quick-Swap cleanly at this playback rate
        qa.party.s.swap = 0
        qa.swap(0)
        for (let f = 0; f < 4; f++) await new Promise((r) => requestAnimationFrame(r))
        const toRin = qa.party.s.active
        qa.party.s.swap = 0
        qa.swap(1)
        for (let f = 0; f < 4; f++) await new Promise((r) => requestAnimationFrame(r))
        const toQing = qa.party.s.active
        const swapAudit = qa.party.auditPose()

        // Explicit targeted checks for all 3 fixed transitions at this rate (1.0x & 0.5x):
        // 1) Sword_Flight_Loop: sandal soles cleanly above flying Jian blade (deckClearance > 0)
        qa.party.previewClip('Sword_Flight_Loop')
        for (let f = 0; f < 6; f++) await new Promise((r) => requestAnimationFrame(r))
        const flightAudit = qa.party.auditPose()

        // 2) Stringblade_1 -> Stringblade_2 (Sheathed -> Drawn cross-fade at cancel)
        qa.party.previewClip('Stringblade_1')
        for (let f = 0; f < 10; f++) await new Promise((r) => requestAnimationFrame(r))
        qa.party.previewClip('Stringblade_2')
        for (let f = 0; f < 8; f++) await new Promise((r) => requestAnimationFrame(r))
        const s12Audit = qa.party.auditPose()

        // 3) MidAir_3 / Plunge -> Run_Loop & Stringblade_3 landing transitions
        qa.party.previewClip('MidAir_3')
        for (let f = 0; f < 12; f++) await new Promise((r) => requestAnimationFrame(r))
        qa.party.previewClip('Run_Loop')
        for (let f = 0; f < 8; f++) await new Promise((r) => requestAnimationFrame(r))
        const midRunAudit = qa.party.auditPose()

        qa.party.previewClip('Plunge')
        for (let f = 0; f < 12; f++) await new Promise((r) => requestAnimationFrame(r))
        qa.party.previewClip('Stringblade_3')
        for (let f = 0; f < 8; f++) await new Promise((r) => requestAnimationFrame(r))
        const plungeS3Audit = qa.party.auditPose()

        return {
          rate,
          tested: results.length,
          badNan: results.filter((r) => r.nanBones > 0),
          toRin,
          toQing,
          swapAudit,
          flightAudit,
          s12Audit,
          midRunAudit,
          plungeS3Audit,
        }
      },
      { clips: REQUIRED_CLIPS, rate },
    )
    assert.equal(report.tested, REQUIRED_CLIPS.length)
    assert.deepEqual(report.badNan, [], `NaN bones detected at ${rate}x`)
    assert.equal(report.toRin, 0)
    assert.equal(report.toQing, 1)
    assert.equal(report.swapAudit.nanBones, 0)
    assert(report.flightAudit.deckClearance >= 0.01, `Expected sole above blade at ${rate}x, got ${report.flightAudit.deckClearance}`)
    assert.equal(report.s12Audit.nanBones, 0)
    assert.equal(report.midRunAudit.nanBones, 0)
    assert.equal(report.plungeS3Audit.nanBones, 0)
    console.log(
      `All ${report.tested} clips + 1<->2 Quick-Swap + 3 targeted transitions verified at ${rate}x (0 NaNs, soleClearance=${report.flightAudit.deckClearance}m)`,
    )
  }

  // 3. Verify the 41-slot combat audio system (procedural SFX, file BGM) + HUD Audio Mix + Fox Boss (Phase 1 / Chase / Colossal / Victory) + Rin Dual-Form
  await page.click('#audioMix summary')
  await page.evaluate(() => {
    window.__qingQA.setRate(1)
    window.__qingQA.audio.unlock()
  })
  await page.waitForFunction(() => window.__qingQA.audio.getStatus().localFileCount >= 4, { timeout: 10000 })
  const audioReport = await page.evaluate(async () => {
    const qa = window.__qingQA
    const slots = qa.audioSlots
    const bgmSlots = slots.filter((id) => id.startsWith('bgm_'))
    const sfxSlots = slots.filter((id) => !id.startsWith('bgm_'))

    // Exercise all 4 BGM cross-fades
    const bgmVisited = []
    for (const b of bgmSlots) {
      qa.audio.setBgm(b, 0.12)
      bgmVisited.push(qa.audio.getStatus().activeBgm)
    }

    // Exercise all 37 SFX slots including rapid voice-cap / cooldown stress test
    let played = 0
    for (const s of sfxSlots) {
      qa.audio.play(s, 1, 0.6, { ignoreCooldown: true })
      played++
    }
    for (let i = 0; i < 12; i++) {
      qa.audio.play('sfx_env_tile_shift', 1, 0.5)
      qa.audio.play('sfx_rin_slash_light', 1, 0.5)
    }
    qa.audio.setFlightWind(true, 1.0)
    await new Promise((r) => requestAnimationFrame(r))
    qa.audio.setFlightWind(false, 0)

    // Test volume persistence & mute toggle via Audio Mix HUD controls
    const volMaster = document.getElementById('volMaster')
    const volBgm = document.getElementById('volBgm')
    const volSfx = document.getElementById('volSfx')
    const muteBtn = document.getElementById('audioMuteBtn')
    volMaster.value = '65'
    volMaster.dispatchEvent(new Event('input'))
    volBgm.value = '55'
    volBgm.dispatchEvent(new Event('input'))
    volSfx.value = '80'
    volSfx.dispatchEvent(new Event('input'))
    muteBtn.click()
    const mutedState = qa.audio.getMixState()
    muteBtn.click()
    const unmutedState = qa.audio.getMixState()
    const persisted = JSON.parse(localStorage.getItem('vesper_audio_mix_v1') || '{}')

    // Restore defaults
    qa.audio.setVolume('master', 0.85)
    qa.audio.setVolume('bgm', 0.72)
    qa.audio.setVolume('sfx', 0.92)
    qa.audio.setBgm('bgm_phase1_duel', 0.12)

    // Every SFX slot must be a synthesized stereo 48 kHz buffer with signal in it.
    const badSfx = sfxSlots.filter((id) => {
      const buf = qa.audio.getRenderBuffer(id)
      if (!buf || buf.numberOfChannels !== 2 || buf.sampleRate !== 48000) return true
      const d = buf.getChannelData(0)
      let peak = 0
      for (let i = 0; i < d.length; i += 7) peak = Math.max(peak, Math.abs(d[i]))
      return !(peak > 0.05 && peak <= 1)
    })

    return {
      totalSlots: slots.length,
      badSfx,
      bgmVisited,
      sfxPlayed: played,
      status: qa.audio.getStatus(),
      mutedState,
      unmutedState,
      persisted,
      metaText: document.getElementById('audioMeta')?.textContent || '',
    }
  })

  assert.equal(audioReport.totalSlots, 41, `Expected 41 combat audio slots, got ${audioReport.totalSlots}`)
  assert.equal(audioReport.sfxPlayed, 37)
  assert.deepEqual(audioReport.bgmVisited, [
    'bgm_phase1_duel',
    'bgm_chase_intermission',
    'bgm_phase2_colossal',
    'bgm_victory_ambient',
  ])
  assert.equal(audioReport.status.warmed, true)
  assert.equal(audioReport.status.mode, 'Procedural + BGM')
  assert.equal(audioReport.status.localFileCount, 4)
  assert.deepEqual(audioReport.badSfx, [], `SFX slots without a valid synthesized buffer: ${audioReport.badSfx}`)
  assert.equal(audioReport.mutedState.muted, true)
  assert.equal(audioReport.unmutedState.muted, false)
  assert.equal(Math.round(audioReport.persisted.master * 100), 65)
  assert.equal(Math.round(audioReport.persisted.bgm * 100), 55)
  assert.equal(Math.round(audioReport.persisted.sfx * 100), 80)

  // Live check: Fox Boss Chase -> Colossal -> Crimson Duel & Rin Dual-Form Sovereign transform
  await page.click('[data-fox="chase"]')
  await wait(240)
  const chaseBgm = await page.evaluate(() => window.__qingQA.audio.getStatus().activeBgm)
  assert.equal(chaseBgm, 'bgm_chase_intermission', `Expected Chase BGM, got ${chaseBgm}`)

  await page.click('[data-fox="colossal"]')
  await wait(240)
  const colossalBgm = await page.evaluate(() => window.__qingQA.audio.getStatus().activeBgm)
  assert.equal(colossalBgm, 'bgm_phase2_colossal', `Expected Colossal BGM, got ${colossalBgm}`)

  await page.click('[data-fox="duel"]')
  await wait(200)
  await page.click('[data-boss="tacet"]')
  await wait(200)
  await key('1')
  await page.click('#rinKit summary')
  await page.click('#kitEnergy')
  await wait(80)
  await key('r')
  await wait(260)
  const rinSov = await page.evaluate(() => window.__qingQA.form.s.form)
  assert.equal(rinSov, 1, `Expected Rin sovereign dual-form (1), got ${rinSov}`)

  await shot('audiomix')
  console.log('41-slot combat audio (procedural SFX, file BGM) + Fox (Chase/Colossal/Duel) + Rin Dual-Form verified:', {
    slots: audioReport.totalSlots,
    mode: audioReport.status.mode,
    metaText: audioReport.metaText,
    chaseBgm,
    colossalBgm,
    rinSov,
  })

  assert.deepEqual(errors, [])
  console.log('Held heavy, new 18 clips live states, all 47 clips (1.0x & 0.5x), 41 audio slots, and both swap directions passed with zero browser errors.')
} catch (e) {
  console.log(errors, await data().catch(() => null))
  throw e
} finally {
  await browser.close()
  server.httpServer.close()
}
