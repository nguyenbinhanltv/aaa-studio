// A temporary Studio project with one generated character. This fixture never needs an installed project's data.
import './harbour.mjs'
import { demoURL } from './demo-url.mjs'
import { buildDir, launch } from './studio-page.mjs'
import { temporary } from './tmp.mjs'
import { sampleVRM } from '../../packages/avatar/sample-vrm.mjs'
import assert from 'node:assert/strict'

export async function animationPage(test, query = '', model = sampleVRM({ name: 'Sample' })) {
  const outDir = buildDir('node ' + process.argv[1] + ' <harbour build>', true)
  process.env.STUDIO_NOTES_DIR = temporary('animation-notes-').path
  process.env.STUDIO_QA_DIR = temporary('animation-qa-').path
  delete process.env.CHARAKURU_DATA_DIR
  const { localEditor } = await import('../../apps/api/editor.ts')
  const { state, revision } = await localEditor()
  const upload = { label: 'Sample.vrm', base64: Buffer.from(model).toString('base64') }
  const saved = await localEditor({ action: 'save', base: revision, state, upload })
  const item = 'model:' + saved.state.models.at(-1).id
  const { preview } = await import('vite')
  const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 15662, strictPort: false }, logLevel: 'error' })
  let browser
  try {
    browser = await launch()
    const errors = []
    const ready = async (p) => {
      await p.waitForFunction(() => window.__studio?.ready && document.querySelector('canvas[data-ready]'), null, { timeout: 60000 })
      await p.evaluate(() => window.__studio.ready)
      await p.waitForFunction((id) => window.__studio.state().item === id && window.__studio.tl.list().some((c) => c.name === 'stand-1'), item, { timeout: 30000 })
    }
    const open = async (params = query, options = {}) => {
      const p = await browser.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, ...options })
      p.on('pageerror', (e) => errors.push(e.message))
      p.setDefaultTimeout(15000)
      await p.goto(demoURL(server.resolvedUrls.local[0] + '?ws=animation&item=' + item + params))
      await ready(p)
      return p
    }
    const start = performance.now()
    const page = await open()
    await test({ page, open, ready, outDir, item, browser, localEditor, startup: performance.now() - start })
    assert.deepEqual(errors, [])
  } finally {
    await browser?.close()
    await new Promise((done) => server.httpServer.close(done))
  }
}

export const pick = (p, id, frame = 0, still = false) => p.evaluate(([id, frame, still]) => {
  const { tl } = window.__studio
  tl.setStill(still)
  tl.pick(id)
  tl.stop(true)
  tl.seek(frame / 60)
}, [id, frame, still])
export const frames = (p, n = 3) => p.evaluate(async (n) => { while (n--) await new Promise(requestAnimationFrame) }, n)
export const command = (p, id, args) => p.evaluate(([id, args]) => window.__studio.commands.run(id, args), [id, args])
