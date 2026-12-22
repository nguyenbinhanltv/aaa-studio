// Who compiles shaders mid-fight, who uploads textures and who searches the scene graph every frame.
//   node tools/test/probe-frame.mjs [url=http://localhost:5173/] [seconds=12]
// Dev server (unminified), headless, muted. Hooks are installed before the page's own scripts run.
import { demoURL } from '../../tests/lib/demo-url.mjs'
import '../../tests/lib/vietnamese.mjs'
import { chromium } from 'playwright-core'
const url = process.argv[2] || 'http://localhost:5173/'
const secs = +(process.argv[3] || 12)
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
try {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await ctx.addInitScript(() => {
    const P = (window.__probe = { phase: 'load', links: [], tex: {}, search: {}, frames: 0 })
    const where = () => (new Error().stack || '').split('\n').slice(3, 9).map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '').replace(/\?[^:)]*/, '')).join(' < ')
    const hook = (proto) => {
      const src = proto.shaderSource
      proto.shaderSource = function (sh, code) { if (P.phase === 'fight') { const name = (code.match(/#define SHADER_NAME (.*)/) || [])[1] || '?'; const flags = ['USE_SKINNING', 'USE_INSTANCING', 'USE_MORPHTARGETS', 'USE_MAP', 'USE_SHADOWMAP', 'DOUBLE_SIDED', 'FLIP_SIDED', 'USE_FOG', 'USE_COLOR'].filter((f) => code.includes('#define ' + f)); const body = code.slice(code.lastIndexOf('#define ') ); const uni = [...code.matchAll(/uniform\s+\w+\s+(\w+)\s*;/g)].map((m) => m[1]).filter((u) => !/^(modelMatrix|modelViewMatrix|projectionMatrix|viewMatrix|normalMatrix|cameraPosition|isOrthographic|boneTexture|bindMatrix|bindMatrixInverse|logDepthBufFC|toneMappingExposure|diffuse|opacity|map|mapTransform|emissive|roughness|metalness|ambientLightColor|lightProbe|directionalLights|directionalShadowMap|directionalShadowMatrix|pointLights|hemisphereLights|spotLights|receiveShadow|fogColor|fogNear|fogFar|fogDensity)$/.test(u)).slice(0, 8); P.src = P.src || []; if (code.includes('gl_FragColor') || code.includes('pc_fragColor') || code.includes('void main')) P.src.push(name + ' <' + ((code.match(/#define SHADER_TYPE (.*)/) || [])[1] || '') + '> [' + flags.join(',') + '] ' + uni.join(',') + ' :: ' + code.slice(code.lastIndexOf('void main')).replace(/\s+/g, ' ').slice(0, 220)) } return src.call(this, sh, code) }
      const link = proto.linkProgram
      proto.linkProgram = function (p) { if (P.phase === 'fight') P.links.push(where()); return link.call(this, p) }
      const sub = proto.texSubImage2D
      proto.texSubImage2D = function (...a) { if (P.phase === 'fight') { const k = where(); P.tex[k] = (P.tex[k] || 0) + 1 } return sub.apply(this, a) }
    }
    hook(WebGL2RenderingContext.prototype)
    const raf = window.requestAnimationFrame
    window.requestAnimationFrame = (f) => raf((t) => { if (P.phase === 'fight') P.frames++; f(t) })
  })
  const page = await ctx.newPage()
  await page.goto(demoURL(url + '?practice'), { timeout: 180000 })
  await page.waitForSelector('canvas[data-ready]', { timeout: 180000 })
  await page.waitForTimeout(1500)
  await page.evaluate(() => { window.__probe.phase = 'fight' })
  for (const who of ['1', '2', '3']) {
    await page.keyboard.press(who)
    const end = Date.now() + (secs * 1000) / 3
    while (Date.now() < end) {
      await page.mouse.click(683, 384)
      await page.waitForTimeout(140)
      if (Math.random() < 0.2) await page.keyboard.press('e')
      if (Math.random() < 0.1) await page.keyboard.press('Shift')
      if (Math.random() < 0.05) await page.keyboard.press('q')
      if (Math.random() < 0.05) await page.keyboard.press('r')
    }
  }
  const P = await page.evaluate(() => { window.__probe.phase = 'done'; return window.__probe })
  console.log('frames', P.frames)
  console.log('--- programs linked mid-fight:', P.links.length)
  const lc = {}; for (const l of P.links) lc[l] = (lc[l] || 0) + 1
  Object.entries(lc).sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([k, v]) => console.log(v, k))
  console.log('--- shaders compiled mid-fight (name [flags] custom uniforms)')
  const sc = {}; for (const l of P.src || []) sc[l] = (sc[l] || 0) + 1
  Object.entries(sc).forEach(([k, v]) => console.log(v, k))
  console.log('--- texSubImage2D per frame by caller')
  Object.entries(P.tex).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([k, v]) => console.log((v / P.frames).toFixed(2), k))
} finally {
  await browser.close()
}
