import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { spawn } from 'node:child_process'
import {dir,kit,take} from './take.mjs'
const src='projects/studio-demo/pipelines/hiyuki-twin/',{length,source,title,clips}=take
writeFileSync(dir+'clock.json',JSON.stringify(take))
const rose=kit==='unity'
const color=take.color || (rose?'#ffaee4':'#a4f6b2')
const license = readFileSync('node_modules/three/LICENSE', 'utf8')
const [mode = 'test', view = 'cinema', width = '1280'] = process.argv.slice(3)
const review = mode === 'review'
const file = dir + (review ? 'So-sanh.html' : 'Hiyuki.html')
const compare = review
  ? `<style>
body{--panel:min(49.7vw,min(74vh,27.8vw));display:flex;gap:2px;justify-content:center;padding-top:7vh}
canvas,#original{width:calc(var(--panel)*16/9);height:var(--panel);object-fit:cover}
aside{display:none}header{position:absolute;top:2vh;display:flex;justify-content:space-between;width:calc(3.55 * var(--panel));color:${color};letter-spacing:.1em;font-weight:600}
nav{bottom:3%;justify-content:center}
@media(max-height:640px){body{--panel:min(27.8vw,62vh)}nav{gap:5px;font-size:12px}}
</style><header><span>VIDEO GỐC</span><span>← &nbsp; Từng khung &nbsp; →</span><span>HIYUKI / ${title}</span></header><img id="original" alt="Video gốc"><script>window.pairs=${readFileSync(dir + 'review.json', 'utf8')}</script>`
  : ''
const js = (
  await build({ entryPoints: [src + 'viewer.mjs'],alias:{'score-kit':'./'+src+kit+'.mjs','effect-kit':'./'+src+(take.effect || (rose?'rose':'rift'))+'.mjs'}, bundle: true, minify: true, format: 'iife', write: false })
).outputFiles[0].text
function url(name, type) {
  return 'data:' + type + ';base64,' + readFileSync(name).toString('base64')
}
const mix=dir+'audio/'
writeFileSync(
  file,
  `<!DOCTYPE html><!-- Three.js\n${license} --><html lang="vi"><meta charset="utf-8"><title>Hiyuki · ${title}</title>
<style>
body{margin:0;background:#101626;color:white;font:15px system-ui}canvas{height:100vh;width:100vw;display:block}aside{position:fixed;top:6%;left:4%;letter-spacing:.24em;font:500 17px system-ui}strong{display:block;font:italic 32px Georgia;letter-spacing:.02em}
nav{position:fixed;left:4%;width:92%;bottom:4%;display:flex;gap:14px;align-items:center;flex-wrap:wrap}button,select{border:1px solid #8092b655;color:white;border-radius:7px;background:#0c1326ce;font:inherit;padding:9px 13px;cursor:pointer}#play{background:${color};color:#081732;min-width:105px}input{accent-color:#9ae1ff;cursor:pointer}input[type=range]{flex-basis:100%;margin:0}#counter{font:16px monospace;color:${color}}
</style>${compare}<canvas></canvas><aside>H I Y U K I<strong>${title}</strong><span id="loading">Đang tải…</span></aside>
<nav><input type="range" max="${length-1}" value="0"><button id="play" disabled>Phát</button><span id="counter"></span>
<select id="clip"><option>Toàn bộ</option>${clips.slice(1).map(([name])=>'<option>'+name+'</option>').join('')}</select><select id="view"><option value="profile">Góc gốc</option><option value="cinema">Điện ảnh</option><option value="side">Cận cảnh</option><option value="front">Chính diện</option><option value="high">Từ trên</option></select>
<select id="speed"><option value="1">1×</option><option value=".5">0,5×</option><option value=".25">0,25×</option></select>
<label><input type="checkbox" id="fx" checked>VFX</label><label><input type="checkbox" id="voice" checked>${take.newSkill?'VOICEVOX:九州そら':'Kohaku'}</label><button id="sound">Bật tiếng</button></nav>
<audio muted preload="auto"></audio><script>window.modelUrl='${url(dir + 'Hiyuki.glb', 'model/gltf-binary')}';window.mixUrl='${url(mix + 'mix.wav', 'audio/wav')}';window.airUrl='${url(mix + 'sfx.wav', 'audio/wav')}';document.querySelector('audio').src=window.mixUrl</script><script>${js.replaceAll('</script', '<\\/script')}</script></html>`,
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
  if(review||mode==='ui'){
    await page.waitForSelector('#play:enabled')
    await page.selectOption('#clip',clips[3][0])
    await page.selectOption('#speed','.5')
    await page.keyboard.press('ArrowRight')
    const at=clips[3][1]+1
    const out=await page.evaluate(async ([review,at])=>{
      if(review){
        const img=document.querySelector('#original')
        await img.decode()
        if(!img.src.endsWith(window.pairs[at]))throw Error('compare sync')
      }
      return document.querySelector('#counter').textContent
    },[review,at])
    if(out!=='F'+String(at+source).padStart(3,'0'))throw Error(out)
    await page.uncheck('#fx')
    await page.uncheck('#voice')
    await page.click('#sound')
    await page.click('#play')
    await page.waitForTimeout(260)
    if(!await page.evaluate(()=>!document.querySelector('audio').paused))throw Error('audio')
    await page.click('#play')
    console.log('controls OK',out)
  } else {
    await page.waitForFunction(() => !!window.seek)
    if (mode === 'perf') {
      const perf = await page.evaluate(async (max) => {
        const g = document.querySelector('canvas').getContext('webgl2'),
          px = new Uint8Array(4)
        const run = (on) => {
          const times = []
          let calls = 0
          for (let i = -24; i < 164; i++) {
            const start = performance.now()
            window.seek(i<0 ? Math.round(max*.5) : Math.floor(i*(max-1)/164), 'profile', on)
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
      },length)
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
    const frames=mode==='movie'?Array.from({length},(_,i)=>i):take.frames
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
      const check = await page.evaluate((test) => {
        const gl = document.querySelector('canvas').getContext('webgl2')
        const pixels = (f) => {
          window.seek(f)
          const b = new Uint8Array(innerWidth * innerHeight * 4)
          gl.readPixels(0, 0, innerWidth, innerHeight, gl.RGBA, gl.UNSIGNED_BYTE, b)
          return b
        }
        const results = []
        for (const f of test) {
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
      },take.frames.filter((v,i)=>i%3===0))
      console.log('seek pixel deltas', check)
      if (check.some((r) => r.mean > 0.1)) throw Error('seek regression')
      writeFileSync(dir + 'baked-trace.json', JSON.stringify(await page.evaluate(() => window.trace)))
    }
  }
} finally {
  await browser.close()
}
