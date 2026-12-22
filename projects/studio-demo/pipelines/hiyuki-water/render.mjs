import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
const dir = 'work/hiyuki-water/r2/',
  src = 'projects/studio-demo/pipelines/hiyuki-water/'
const license = readFileSync('node_modules/three/LICENSE', 'utf8')
const [mode = 'test', view = 'cinema', width = '1280'] = process.argv.slice(2)
const review = mode === 'review'
const file = dir + (review ? 'So-sanh.html' : 'Hiyuki.html')
const compare = review
  ? `<style>
body{--panel:min(49.7vw,min(74vh,27.8vw));display:flex;gap:2px;justify-content:center;padding-top:7vh}
canvas,#original{width:calc(var(--panel)*16/9);height:var(--panel);object-fit:cover}
aside{display:none}header{position:absolute;top:2vh;display:flex;justify-content:space-between;width:calc(3.55 * var(--panel));color:#a0e4ff;letter-spacing:.1em;font-weight:600}
nav{bottom:3%;justify-content:center}
@media(max-height:640px){body{--panel:min(27.8vw,62vh)}nav{gap:5px;font-size:12px}}
</style><header><span>VIDEO GỐC</span><span>← &nbsp; Từng khung &nbsp; →</span><span>HIYUKI / WATER R2</span></header><img id="original" alt="Video gốc"><script>window.pairs=${readFileSync(dir + 'review.json', 'utf8')}</script>`
  : ''
const js = (
  await build({ entryPoints: [src + 'viewer.mjs'], bundle: true, minify: true, format: 'iife', write: false })
).outputFiles[0].text
function url(name, type) {
  return 'data:' + type + ';base64,' + readFileSync(name).toString('base64')
}
const mix = 'work/hiyuki-water/r2/audio/'
writeFileSync(
  file,
  `<!DOCTYPE html><!-- Three.js\n${license} --><html lang="vi"><meta charset="utf-8"><title>Hiyuki · Thủy Trảm R2</title>
<style>
body{margin:0;background:#101626;color:white;font:15px system-ui}canvas{height:100vh;width:100vw;display:block}aside{position:fixed;top:6%;left:4%;letter-spacing:.24em;font:500 17px system-ui}strong{display:block;font:italic 32px Georgia;letter-spacing:.02em}
nav{position:fixed;left:4%;width:92%;bottom:4%;display:flex;gap:14px;align-items:center;flex-wrap:wrap}button,select{border:1px solid #8092b655;color:white;border-radius:7px;background:#0c1326ce;font:inherit;padding:9px 13px;cursor:pointer}#play{background:#a0e4ff;color:#081732;min-width:105px}input{accent-color:#9ae1ff;cursor:pointer}input[type=range]{flex-basis:100%;margin:0}#counter{font:16px monospace;color:#a0e4ff}
</style>${compare}<canvas></canvas><aside>H I Y U K I<strong>Thủy Trảm</strong><span id="loading">Đang tải…</span></aside>
<nav><input type="range" max="1079" value="0"><button id="play" disabled>Phát</button><span id="counter"></span>
<select id="clip"><option>Toàn bộ</option><option>WS01</option><option>WS02</option><option>WS03</option><option>WS04</option><option>WS05</option></select><select id="view"><option value="cinema">Điện ảnh</option><option value="side">Cận cảnh</option><option value="front">Chính diện</option><option value="high">Từ trên</option><option value="profile">Góc gốc</option></select>
<select id="speed"><option value="1">1×</option><option value=".5">0,5×</option><option value=".25">0,25×</option></select>
<label><input type="checkbox" id="fx" checked>VFX</label><label><input type="checkbox" id="target" checked>Địch</label><label><input type="checkbox" id="voice" checked>Kohaku</label><button id="sound">Bật tiếng</button></nav>
<audio muted preload="auto"></audio><script>window.modelUrl='${url(dir + 'Hiyuki-Water.glb', 'model/gltf-binary')}';window.mixUrl='${url(mix + 'mix.wav', 'audio/wav')}';window.airUrl='${url(mix + 'sfx.wav', 'audio/wav')}';document.querySelector('audio').src=window.mixUrl</script><script>${js.replaceAll('</script', '<\\/script')}</script></html>`,
)
if (mode === 'pack') process.exit(0)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--mute-audio', '--allow-file-access-from-files', '--enable-gpu'],
})
try {
  const page = await browser.newPage({ viewport: { width: +width, height: (+width * 9) / 16 } })
  page.on('pageerror', (e) => console.error(e.message.slice(0, 300)))
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 900))
  })
  await page.goto(pathToFileURL(file).href + (mode === 'ui' || review ? '' : '?capture'))
  if (review) {
    await page.waitForSelector('#play:enabled')
    await page.selectOption('#view', 'profile')
    await page.evaluate(() => {
      const input = document.querySelector('input')
      input.value = '148'
      input.dispatchEvent(new Event('input'))
    })
    await page.keyboard.press('ArrowRight')
    await page.evaluate(async () => {
      const img = document.querySelector('#original')
      await img.decode()
      if (!img.src.endsWith(window.pairs[149]) || document.querySelector('#counter').textContent !== 'F149')
        throw Error('review clock')
    })
    await page.screenshot({ path: dir + 'review.jpg' })
    await page.check('#fx')
    await page.keyboard.press('ArrowLeft')
    await page.evaluate(async () => {
      const img = document.querySelector('#original')
      await img.decode()
      if (!img.src.endsWith(window.pairs[148])) throw Error('angle clock')
    })
  } else if (mode === 'ui') {
    await page.waitForSelector('#play:enabled')
    await page.click('#play')
    await page.waitForTimeout(410)
    await page.click('#play')
    await page.uncheck('#fx')
    await page.uncheck('#target')
    await page.uncheck('#voice')
    await page.selectOption('#view', 'high')
    await page.selectOption('#clip', 'WS04')
    await page.selectOption('#speed', '.5')
    await page.click('#sound')
    await page.click('#play')
    await page.waitForTimeout(1250)
    console.log(
      await page.evaluate(() => {
        const a = document.querySelector('audio')
        return [
          a.currentTime,
          a.readyState,
          a.paused,
          a.muted,
          a.playbackRate,
          document.querySelector('#counter').innerText,
        ]
      }),
    )
    await page.click('#play')
    await page.click('#sound')
    console.log('audio', await page.evaluate(() => document.querySelector('audio').currentTime))
    await page.screenshot({ path: dir + 'ui.jpg' })
    console.log(await page.locator('#counter').innerText())
  } else {
    await page.waitForFunction(() => !!window.seek)
    if (mode === 'perf') {
      const perf = await page.evaluate(async () => {
        const g = document.querySelector('canvas').getContext('webgl2'),
          px = new Uint8Array(4)
        const run = (on) => {
          const times = []
          let calls = 0
          for (let i = -24; i < 164; i++) {
            const start = performance.now()
            window.seek(i < 0 ? 672 : 520 + i, 'cinema', on)
            g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px)
            if (i >= 0) {
              times.push(performance.now() - start)
              calls = Math.max(calls, window.stats().calls)
            }
          }
          times.sort((a, b) => a - b)
          return { median: times[82], p95: times[155], max: times.at(-1), calls }
        }
        return { clean: run(false), core: run('core'), full: run(true) }
      })
      console.log(perf)
      writeFileSync(dir + 'perf.json', JSON.stringify(perf))
    }
    console.log(
      await page.evaluate(() => {
        const g = document.querySelector('canvas').getContext('webgl2')
        return [
          g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
          window.stats(),
        ]
      }),
    )
    const frames =
      mode === 'movie'
        ? Array.from({ length: 1080 }, (_, i) => i)
        : [
            0, 90, 138, 217, 280, 310, 333, 342, 351, 372, 397, 430, 447, 481, 510, 529, 541, 555, 565, 579,
            598, 612, 631, 642, 647, 654, 658, 669, 682, 697, 730, 799, 872, 915, 965,
          ]
    const clean = ['side', 'front'].includes(view)
    const capture = (f) =>
      page.evaluate(
        ([f, v, on]) => {
          window.seek(f, v, on, v === 'side')
          return document.querySelector('canvas').toDataURL('image/jpeg', 0.964).split(',')[1]
        },
        [f, view, !clean],
      )
    const movie =
      mode === 'movie'
        ? spawn(
            'ffmpeg',
            [
              '-v',
              'error',
              '-y',
              '-f',
              'image2pipe',
              '-framerate',
              '60',
              '-vcodec',
              'mjpeg',
              '-i',
              '-',
              '-i',
              mix + (clean ? 'sfx.wav' : 'mix.wav'),
              '-pix_fmt',
              'yuv420p',
              '-c:v',
              'h264_nvenc',
              '-cq',
              '16',
              '-preset',
              'p4',
              '-threads',
              '6',
              '-c:a',
              'aac',
              '-b:a',
              '256k',
              '-movflags',
              '+faststart',
              dir + view + '.mp4',
            ],
            { stdio: ['pipe', 'inherit', 'inherit'] },
          )
        : null
    const start = Date.now()
    for (const f of frames) {
      const b = Buffer.from(await capture(f), 'base64')
      if (movie) {
        if (!movie.stdin.write(b)) await new Promise((r) => movie.stdin.once('drain', r))
      } else writeFileSync(dir + view + f + '.jpg', b)
    }
    if (movie) {
      movie.stdin.end()
      await new Promise((resolve, reject) =>
        movie.once('close', (n) => (n ? reject(Error('ffmpeg ' + n)) : resolve())),
      )
    }
    console.log(view, 'ms', Date.now() - start)
    if (!movie) {
      const check = await page.evaluate(() => {
        const gl = document.querySelector('canvas').getContext('webgl2')
        const pixels = (f) => {
          window.seek(f)
          const b = new Uint8Array(innerWidth * innerHeight * 4)
          gl.readPixels(0, 0, innerWidth, innerHeight, gl.RGBA, gl.UNSIGNED_BYTE, b)
          return b
        }
        const results = []
        for (const f of [137, 349, 425, 529, 558, 614, 653, 679, 845]) {
          const a = pixels(f)
          window.seek(319)
          window.seek(6)
          const b = pixels(f)
          let max = 0,
            total = 0
          for (let j = 0; j < a.length; j++) {
            const delta = Math.abs(a[j] - b[j])
            max = Math.max(max, delta)
            total += delta
          }
          results.push({ f, max, mean: total / a.length })
        }
        return results
      })
      console.log('seek pixel deltas', check)
      if (check.some((r) => r.mean > 0.1)) throw Error('seek regression')
      writeFileSync(dir + 'baked-trace.json', JSON.stringify(await page.evaluate(() => window.trace)))
    }
  }
} finally {
  await browser.close()
}
