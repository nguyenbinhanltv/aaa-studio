// What a project shipped with the Studio contains, by id: its items with their clips and moves, the effects, the
// sounds, the arenas. Characters, clips and effects are code and model files, so only an open page knows them all: this
// opens one, hidden and silent, on an empty store, and keeps what it lists in projects/<id>/catalog/contents.json, which
// the local API serves (GET /studio-api/v1/projects/<id>/contents, apps/api/contents.ts).
//   node tools/studio/contents.mjs <buildDir>           compare: exit 1 and name what differs
//   node tools/studio/contents.mjs <buildDir> --write   write the file
// A label is the English one, with the Vietnamese beside it where it differs: the user may call a thing by either.
// A character whose model is not in the repository has no clips here, and is `private`.
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import '../../tests/lib/tmp.mjs'
import { repoPackages } from '../../apps/api/registry.ts'

const dir = process.argv[2], WRITE = process.argv.includes('--write')
if (!dir || !fs.existsSync(dir + '/index.html')) {
  console.error('usage: node tools/studio/contents.mjs <buildDir> [--write]')
  process.exit(2)
}

/** In the page: everything the Studio lists for this project, in the page's language. */
async function read() {
  const studio = window.__studio
  const until = async (what, find) => {
    for (const end = Date.now() + 20000; Date.now() < end; await new Promise((r) => setTimeout(r, 50))) {
      const found = find()
      if (found) return found
    }
    throw Error('the page never showed ' + what)
  }
  const text = (el) => el?.textContent.trim() ?? ''
  const files = new Map(studio.characters.list().map((c) => [c.item, c.files]))
  /** How high the item on the stage is, for its size beside an effect's. */
  const tall = () => (({ low, high }) => +(high - low).toFixed(1))(studio.view().box)
  const items = []
  for (const { id, kind, name, about } of [...document.querySelectorAll('[data-item][data-kind]')].map((e) => ({ id: e.dataset.item, kind: e.dataset.kind, name: text(e.querySelector('[data-hook="item-picture"] + span > span')), about: text(e.querySelector('em')) }))) {
    await studio.choose(id)
    const hidden = kind === 'character' && !files.get(id)?.length
    items.push({
      id, name, kind,
      about: hidden ? undefined : about,
      private: hidden,
      files: files.get(id),
      tall: hidden ? undefined : tall(),
      clips: studio.timeline.list().map(({ name, label, group, dur, fps = 30, hits, phases }) => ({
        name, label, group, fps,
        frames: Math.round(dur * fps),
        seconds: +dur.toFixed(3),
        hits: hits?.map((s) => Math.round(s * fps)),
        phases: phases?.map(([s, label]) => ({ frame: Math.round(s * fps), label })),
      })),
      moves: studio.vfx.sources().filter((s) => s.origin === 'game').map((s) => ({ id: s.id.split(':').pop(), name: s.name, fps: s.fps, frames: s.frames })),
    })
  }
  const arenas = [...document.querySelectorAll('[data-arena]')].map((e) => ({ id: e.dataset.arena, name: e.firstChild.textContent.trim() }))
  const effects = await studio.vfx.catalog()
  const rooms = (await studio.vfx.rooms()).map(({ id, title, topics }) => ({ id: 'room:' + id, name: title, about: topics }))
  await studio.ui.show('ws:library')
  const library = await until('the effects', () => studio.vfx.library())
  const placeable = new Set(library.sceneOk())
  await studio.ui.show('ws:sfx')
  await until('the sounds', () => document.querySelector('[data-sfx]'))
  const heard = [...document.querySelectorAll('[data-group] [data-sfx]')].map((e) => ({ id: e.dataset.sfx, name: text(e.querySelector('span')), group: text(e.closest('[data-group]').querySelector('[data-hook="sfx-group"] span')).replaceAll('\u00a0', ' ') }))
  void studio.commands.run('project.edit')
  const levels = await until('the sound levels', () => document.querySelector('[data-dialog="project"] select[data-slot]'))
  // A sound's name in the code comes after its source; the levels a project saves go by that name.
  const settable = new Set([...levels.options].map((o) => o.value))
  const sounds = heard.map((s) => ({ ...s, level: ((key) => (settable.has(key) ? key : undefined))(s.id.slice(s.id.indexOf(':') + 1)) }))
  return {
    items, arenas, rooms, sounds,
    effects: effects.map((e) => ({ id: e.id, name: e.label, group: e.group, from: e.from, seconds: e.seconds, placeable: placeable.has(e.id), follows: e.follows, colors: e.colors, fixed: e.fixed })),
  }
}

/** How large an effect is (vfx-size.mjs), beside what the page says of it. */
const { sizes } = JSON.parse(fs.readFileSync('tools/studio/vfx-size.json', 'utf8'))
const withSize = ({ effects, ...lists }) => ({ ...lists, effects: effects.map((e) => ({ ...e, ...sizes[e.id] })) })

/** The English page's list, with `vi` after a label the Vietnamese page words otherwise. */
function both(en, vi) {
  if (Array.isArray(en)) return en.map((v, i) => both(v, vi[i]))
  if (!en || typeof en !== 'object') return en
  const out = {}
  for (const [k, v] of Object.entries(en)) {
    if (v === undefined || v === '' || v === false || k === 'files') continue
    out[k] = both(v, vi[k])
    if (typeof v === 'string' && v !== vi[k]) out[k + 'Vi'] = vi[k]
  }
  return out
}
/** One thing a line: a change of the project is a change of a few lines. */
const print = ({ items, ...lists }) => {
  const rows = (list, at) => (list.length ? `[\n${list.map((v) => at + '  ' + JSON.stringify(v)).join(',\n')}\n${at}]` : '[]')
  const item = ({ clips, moves, ...head }) => `    { ${JSON.stringify(head).slice(1, -1)},\n      "clips": ${rows(clips, '      ')},\n      "moves": ${rows(moves, '      ')} }`
  return `{\n  "items": [\n${items.map(item).join(',\n')}\n  ],\n${Object.entries(lists).map(([k, v]) => `  ${JSON.stringify(k)}: ${rows(v, '  ')}`).join(',\n')}\n}\n`
}

process.env.AAA_HOME = fs.mkdtempSync(tmpdir() + '/studio-contents-')
const { chromium } = await import('playwright-core')
const { preview } = await import('vite')
const server = await preview({ build: { outDir: dir }, preview: { host: '127.0.0.1', port: 14267 } })
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome', args: ['--mute-audio'] })
let code = 0
async function check(project) {
  const file = `projects/${project}/catalog/contents.json`
  const list = async (studioLang) => {
    const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, studioLang })
    await page.goto(`${server.resolvedUrls.local[0]}?project=${project}`)
    await page.waitForFunction(() => window.__studio && document.querySelector('canvas[data-ready]'), null, { timeout: 90000 })
    await page.evaluate(() => window.__studio.ready)
    const found = await page.evaluate(read)
    await page.close()
    return found
  }
  const [en, vi] = [await list('en'), await list('vi')]
  const missing = en.items.flatMap((i) => i.files ?? []).filter((f) => !fs.existsSync(f))
  if (missing.length) throw Error(`${missing.join(', ')} not here, so its clips cannot be listed: build it first (docs/production/assets.md)`)
  const want = print(withSize(both(en, vi)))
  const count = Object.entries(JSON.parse(want)).map(([k, v]) => `${v.length} ${k}`).join(', ')
  const have = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n') : ''
  if (WRITE) {
    fs.writeFileSync(file, want)
    console.log(`contents: ${count} written to ${file}`)
  } else if (have === want) console.log(`contents: ${file} is what the Studio shows (${count})`)
  else {
    code = 1
    const [a, b] = [have, want].map((s) => s.split('\n'))
    const show = (sign, lines, other) => lines.filter((l) => !other.has(l)).slice(0, 10).map((l) => sign + l.trim().slice(0, 200))
    console.log([`contents: ${file} is not what the Studio shows; run with --write`, ...show('- ', a, new Set(b)), ...show('+ ', b, new Set(a))].join('\n'))
  }
}
try {
  for (const { id } of repoPackages().packages) await check(id)
} finally {
  await browser.close()
  await server.close()
  fs.rmSync(process.env.AAA_HOME, { recursive: true, force: true })
}
process.exit(code)
